from fastapi import APIRouter, Depends, HTTPException, status, UploadFile, File, BackgroundTasks
from sqlmodel import select
from sqlmodel.ext.asyncio.session import AsyncSession
from typing import List, Optional
import uuid

from app.database import get_session, async_session_maker
from app.models import Assignment, Question, Submission, SocraticChatState, User, Workspace, Tier
from app.schemas import (
    AssignmentCreate,
    AssignmentGenerateRequest,
    AssignmentOut,
    AssignmentDetailOut,
    SubmissionCreate,
    SubmissionOut,
    ScratchpadRecognizeRequest,
    StalledStudentAlertOut,
    MisconceptionClusterOut,
)
from app.core.dependencies import get_current_user, require_role, get_current_workspace
from app.services.parser import (
    extract_text_from_pdf,
    parse_questions_from_text,
    generate_assignment_from_prompt,
    recognize_handwritten_math,
    synthesize_classwide_misconceptions,
)

router = APIRouter(prefix="/api/v1/assignments", tags=["Assignments"])

# Background task for parsing PDF
async def process_pdf_background(assignment_id: uuid.UUID, file_bytes: bytes, engine, question_type: str = "AUTO"):
    try:
        text = extract_text_from_pdf(file_bytes)
        parsed_data = await parse_questions_from_text(text, question_type=question_type)
        
        async with AsyncSession(engine) as session:

            for q in parsed_data.questions:
                db_question = Question(
                    assignment_id=assignment_id,
                    question_text=q.question_text,
                    correct_answer=q.correct_answer,
                    step_by_step_solution=q.steps
                )
                session.add(db_question)
            await session.commit()
    except Exception as e:
        print(f"Error in process_pdf_background: {e}")

async def ensure_user_workspace(user: User, session: AsyncSession) -> uuid.UUID:
    """
    Ensure the user has a workspace. If not (e.g. IndividualStudent),
    automatically create a personal workspace for them.
    """
    if user.workspace_id is not None:
        return user.workspace_id

    # Create a personal workspace for individual user
    # Fetch/create an 'Individual' subscription tier if not exists
    stmt = select(Tier).where(Tier.name == "Individual")
    res = await session.execute(stmt)
    tier = res.scalar_one_or_none()
    if not tier:
        tier = Tier(name="Individual", max_students=1, monthly_price=0.0)
        session.add(tier)
        await session.commit()
        await session.refresh(tier)

    workspace = Workspace(
        name=f"{user.email}'s Personal Workspace",
        creator_id=user.id,
        tier_id=tier.id,
        status="Active"
    )
    session.add(workspace)
    await session.commit()
    await session.refresh(workspace)

    user.workspace_id = workspace.id
    session.add(user)
    await session.commit()
    await session.refresh(user)
    return workspace.id

@router.post("", response_model=AssignmentOut, status_code=status.HTTP_201_CREATED)
async def create_assignment(
    assignment_in: AssignmentCreate,
    current_user: User = Depends(require_role(["Teacher", "IndividualStudent"])),
    workspace: Optional[Workspace] = Depends(get_current_workspace),
    session: AsyncSession = Depends(get_session)
):
    # Ensure workspace exists for IndividualStudent if none exists yet
    workspace_id = await ensure_user_workspace(current_user, session)
    
    db_assignment = Assignment(
        title=assignment_in.title,
        workspace_id=workspace_id,
        creator_id=current_user.id,
        feedback_mode=assignment_in.feedback_mode,
        ai_rigor=assignment_in.ai_rigor,
        is_published=assignment_in.is_published
    )
    session.add(db_assignment)
    await session.commit()
    await session.refresh(db_assignment)

    if assignment_in.questions:
        for q in assignment_in.questions:
            db_question = Question(
                assignment_id=db_assignment.id,
                question_text=q.question_text,
                correct_answer=q.correct_answer,
                step_by_step_solution=q.step_by_step_solution
            )
            session.add(db_question)
        await session.commit()
        await session.refresh(db_assignment)

    return db_assignment

@router.post("/generate", response_model=AssignmentDetailOut, status_code=status.HTTP_201_CREATED)
async def generate_assignment(
    gen_in: AssignmentGenerateRequest,
    current_user: User = Depends(require_role(["Teacher", "IndividualStudent"])),
    session: AsyncSession = Depends(get_session)
):

    """
    Generates a new assignment automatically based on a prompt topic, grade level, and difficulty.
    """
    workspace_id = await ensure_user_workspace(current_user, session)
    
    generated_data = await generate_assignment_from_prompt(
        topic=gen_in.topic,
        grade_level=gen_in.grade_level,
        difficulty=gen_in.difficulty,
        num_questions=gen_in.num_questions,
        question_type=gen_in.question_type
    )

    assignment_title = gen_in.title or f"{gen_in.topic} ({gen_in.grade_level})"
    
    db_assignment = Assignment(
        title=assignment_title,
        workspace_id=workspace_id,
        creator_id=current_user.id,
        feedback_mode=gen_in.feedback_mode,
        ai_rigor=gen_in.ai_rigor,
        is_published=True
    )
    session.add(db_assignment)
    await session.commit()
    await session.refresh(db_assignment)

    db_questions = []
    for q in generated_data.questions:
        db_q = Question(
            assignment_id=db_assignment.id,
            question_text=q.question_text,
            correct_answer=q.correct_answer,
            step_by_step_solution=q.steps
        )
        session.add(db_q)
        db_questions.append(db_q)

    await session.commit()
    await session.refresh(db_assignment)

    # Return full assignment detail output
    return AssignmentDetailOut(
        id=db_assignment.id,
        title=db_assignment.title,
        workspace_id=db_assignment.workspace_id,
        creator_id=db_assignment.creator_id,
        feedback_mode=db_assignment.feedback_mode,
        ai_rigor=db_assignment.ai_rigor,
        is_published=db_assignment.is_published,
        questions=db_questions,
        submissions=[]
    )


@router.get("", response_model=List[AssignmentOut])
async def list_assignments(
    current_user: User = Depends(get_current_user),
    workspace: Optional[Workspace] = Depends(get_current_workspace), # Triggers ContextVar filtration
    session: AsyncSession = Depends(get_session)
):
    stmt = select(Assignment)
    # If SuperAdmin, they can view everything (and workspace is None, so ContextVar filters are not applied)
    # For others, get_current_workspace dependency automatically sets the workspace_id ContextVar,
    # which appends workspace_id filtration to all SELECT queries
    res = await session.execute(stmt)
    return res.scalars().all()

@router.get("/teacher/dashboard-analytics")
async def get_teacher_dashboard_analytics(
    assignment_id: Optional[uuid.UUID] = None,
    current_user: User = Depends(require_role(["Teacher", "SuperAdmin"])),
    workspace: Optional[Workspace] = Depends(get_current_workspace),
    session: AsyncSession = Depends(get_session)
):
    from app.database import current_workspace_id
    workspace_id = current_workspace_id.get()
    if not workspace_id:
        raise HTTPException(status_code=400, detail="Workspace context is required")
        
    stmt = select(User).where(
        User.workspace_id == workspace_id,
        User.role.in_(["WorkspaceStudent", "IndividualStudent"])
    )
    res = await session.execute(stmt)
    students = res.scalars().all()
    
    if assignment_id:
        stmt = select(Assignment).where(Assignment.workspace_id == workspace_id, Assignment.id == assignment_id)
    else:
        stmt = select(Assignment).where(Assignment.workspace_id == workspace_id)
    res = await session.execute(stmt)
    assignments = res.scalars().all()
    
    assignment_ids = [a.id for a in assignments]
    questions = []
    if assignment_ids:
        stmt = select(Question).where(Question.assignment_id.in_(assignment_ids))
        res = await session.execute(stmt)
        questions = res.scalars().all()
        
    question_ids = [q.id for q in questions]
    question_map = {q.id: q for q in questions}
    total_questions_count = len(question_ids)
    
    submissions = []
    if question_ids:
        from app.models import Submission
        stmt = select(Submission).where(Submission.question_id.in_(question_ids))
        res = await session.execute(stmt)
        submissions = res.scalars().all()
        
    chat_states = []
    submission_ids = [s.id for s in submissions]
    if submission_ids:
        from app.models import SocraticChatState
        stmt = select(SocraticChatState).where(SocraticChatState.submission_id.in_(submission_ids))
        res = await session.execute(stmt)
        chat_states = res.scalars().all()
        
    chat_state_map = {cs.submission_id: cs for cs in chat_states}
    
    student_progress = []
    for student in students:
        student_subs = [s for s in submissions if s.student_id == student.id]
        submitted_count = len(student_subs)
        unique_questions_attempted = len(set(s.question_id for s in student_subs))
        correct_count = sum(1 for s in student_subs if s.is_correct)
        
        progress_pct = (unique_questions_attempted / total_questions_count * 100) if total_questions_count > 0 else 0.0
        accuracy_pct = (correct_count / submitted_count * 100) if submitted_count > 0 else 0.0
        
        ai_chats_count = 0
        for s in student_subs:
            cs = chat_state_map.get(s.id)
            if cs and len(cs.chat_history) > 1:
                ai_chats_count += 1
                
        student_progress.append({
            "student_id": student.id,
            "student_email": student.email,
            "total_questions": total_questions_count,
            "submitted_questions": unique_questions_attempted,
            "correct_questions": correct_count,
            "progress_percentage": min(100.0, round(progress_pct, 1)),
            "accuracy_percentage": round(accuracy_pct, 1),
            "ai_chats_count": ai_chats_count
        })
        
    failed_counts = {}
    for s in submissions:
        if not s.is_correct:
            failed_counts[s.question_id] = failed_counts.get(s.question_id, 0) + 1
            
    most_failed = []
    for q_id, count in sorted(failed_counts.items(), key=lambda x: x[1], reverse=True):
        q = question_map.get(q_id)
        if q:
            most_failed.append({
                "question_id": q.id,
                "question_text": q.question_text,
                "fail_count": count,
                "correct_answer": q.correct_answer
            })
            
    ai_help_activity = []
    stalled_students = []

    for s in submissions:
        cs = chat_state_map.get(s.id)
        q = question_map.get(s.question_id)
        student_user = next((st for st in students if st.id == s.student_id), None)
        student_email = student_user.email if student_user else "Unknown Student"
        assign_obj = next((a for a in assignments if a.id == q.assignment_id), None) if q else None
        assign_title = assign_obj.title if assign_obj else "Class Assignment"

        msg_count = len(cs.chat_history) if cs else 0

        if cs and msg_count > 1:
            ai_help_activity.append({
                "student_email": student_email,
                "question_text": q.question_text if q else "Unknown Question",
                "message_count": msg_count,
                "submission_id": s.id,
                "chat_history": cs.chat_history
            })

        # Check if student is STALLED:
        # Not yet correct AND (has had 3+ chat messages OR multiple retry attempts)
        if not s.is_correct and (msg_count >= 3 or failed_counts.get(s.question_id, 0) >= 2):
            severity = "HIGH" if msg_count >= 6 else ("MEDIUM" if msg_count >= 4 else "LOW")
            
            # Find the last message sent by user in this chat
            last_msg = ""
            if cs and cs.chat_history:
                user_msgs = [m["content"] for m in cs.chat_history if m.get("role") == "user"]
                if user_msgs:
                    last_msg = user_msgs[-1]
            if not last_msg:
                last_msg = s.submitted_answer or "Initial incorrect attempt"

            stalled_students.append({
                "student_id": s.student_id,
                "student_email": student_email,
                "question_id": s.question_id,
                "question_text": q.question_text if q else "Question",
                "assignment_id": q.assignment_id if q else uuid.uuid4(),
                "assignment_title": assign_title,
                "submission_id": s.id,
                "exchange_count": msg_count,
                "severity": severity,
                "last_student_message": last_msg
            })

    # Sort stalled students by severity (HIGH first)
    severity_order = {"HIGH": 0, "MEDIUM": 1, "LOW": 2}
    stalled_students.sort(key=lambda item: severity_order.get(item["severity"], 3))

    return {
        "student_progress": student_progress,
        "most_failed_questions": most_failed,
        "ai_help_activity": ai_help_activity,
        "stalled_students": stalled_students
    }

@router.get("/teacher/misconceptions", response_model=List[MisconceptionClusterOut])
async def get_classwide_misconceptions(
    assignment_id: Optional[uuid.UUID] = None,
    current_user: User = Depends(require_role(["Teacher", "SuperAdmin"])),
    workspace: Optional[Workspace] = Depends(get_current_workspace),
    session: AsyncSession = Depends(get_session)
):
    """
    Synthesizes classwide misconception clusters by analyzing student failure patterns,
    incorrect attempts, and Socratic confusion notes across the workspace.
    """
    from app.database import current_workspace_id
    workspace_id = current_workspace_id.get()
    if not workspace_id:
        raise HTTPException(status_code=400, detail="Workspace context is required")

    stmt = select(User).where(
        User.workspace_id == workspace_id,
        User.role.in_(["WorkspaceStudent", "IndividualStudent"])
    )
    res = await session.execute(stmt)
    students = res.scalars().all()
    student_map = {s.id: s.email for s in students}

    if assignment_id:
        stmt = select(Assignment).where(Assignment.workspace_id == workspace_id, Assignment.id == assignment_id)
    else:
        stmt = select(Assignment).where(Assignment.workspace_id == workspace_id)
    res = await session.execute(stmt)
    assignments = res.scalars().all()
    assignment_ids = [a.id for a in assignments]

    if not assignment_ids:
        return []

    stmt = select(Question).where(Question.assignment_id.in_(assignment_ids))
    res = await session.execute(stmt)
    questions = res.scalars().all()
    question_map = {q.id: q for q in questions}

    if not questions:
        return []

    stmt = select(Submission).where(
        Submission.question_id.in_([q.id for q in questions]),
        Submission.is_correct == False
    )
    res = await session.execute(stmt)
    failed_submissions = res.scalars().all()

    if not failed_submissions:
        return []

    # Group failed attempts by question
    question_failures = {}
    for s in failed_submissions:
        q_id = s.question_id
        if q_id not in question_failures:
            question_failures[q_id] = {
                "question_text": question_map[q_id].question_text if q_id in question_map else "Math Question",
                "correct_answer": question_map[q_id].correct_answer if q_id in question_map else "",
                "students": [],
                "submitted_answers": []
            }
        student_email = student_map.get(s.student_id, "student@school.org")
        if student_email not in question_failures[q_id]["students"]:
            question_failures[q_id]["students"].append(student_email)
        if s.submitted_answer:
            question_failures[q_id]["submitted_answers"].append(s.submitted_answer)

    failed_data = list(question_failures.values())
    clusters = await synthesize_classwide_misconceptions(failed_data)
    return clusters


@router.get("/student/progress-summary")
async def get_student_progress_summary(
    current_user: User = Depends(get_current_user),
    workspace: Optional[Workspace] = Depends(get_current_workspace),
    session: AsyncSession = Depends(get_session)
):
    from app.database import current_workspace_id
    workspace_id = current_workspace_id.get()
    
    if workspace_id:
        stmt = select(Assignment).where(Assignment.workspace_id == workspace_id)
    else:
        stmt = select(Assignment)
    res = await session.execute(stmt)
    assignments = res.scalars().all()
    
    assignment_summaries = []
    total_questions_all = 0
    total_submitted_all = 0
    total_correct_all = 0
    completed_count = 0
    
    for a in assignments:
        stmt_q = select(Question).where(Question.assignment_id == a.id)
        res_q = await session.execute(stmt_q)
        questions = res_q.scalars().all()
        q_ids = [q.id for q in questions]
        
        subs = []
        if q_ids:
            from app.models import Submission
            stmt_s = select(Submission).where(
                Submission.question_id.in_(q_ids),
                Submission.student_id == current_user.id
            )
            res_s = await session.execute(stmt_s)
            subs = res_s.scalars().all()
            
        q_count = len(questions)
        sub_count = len(set(s.question_id for s in subs))
        correct_count = sum(1 for s in subs if s.is_correct)
        
        progress_pct = (sub_count / q_count * 100) if q_count > 0 else 0.0
        accuracy_pct = (correct_count / len(subs) * 100) if subs else 0.0
        
        status_str = "Not Started"
        if q_count > 0 and sub_count >= q_count:
            status_str = "Completed"
            completed_count += 1
        elif sub_count > 0:
            status_str = "In Progress"
            
        total_questions_all += q_count
        total_submitted_all += sub_count
        total_correct_all += correct_count
        
        assignment_summaries.append({
            "assignment_id": a.id,
            "title": a.title,
            "feedback_mode": a.feedback_mode,
            "ai_rigor": a.ai_rigor,
            "total_questions": q_count,
            "submitted_questions": sub_count,
            "correct_questions": correct_count,
            "progress_percentage": min(100.0, round(progress_pct, 1)),
            "accuracy_percentage": round(accuracy_pct, 1),
            "status": status_str
        })
        
    overall_accuracy = (total_correct_all / total_submitted_all * 100) if total_submitted_all > 0 else 0.0
    overall_progress = (total_submitted_all / total_questions_all * 100) if total_questions_all > 0 else 0.0
    
    return {
        "total_assignments": len(assignments),
        "completed_assignments": completed_count,
        "total_questions": total_questions_all,
        "submitted_questions": total_submitted_all,
        "correct_questions": total_correct_all,
        "overall_progress": min(100.0, round(overall_progress, 1)),
        "overall_accuracy": round(overall_accuracy, 1),
        "assignment_summaries": assignment_summaries
    }

@router.get("/{assignment_id}", response_model=AssignmentDetailOut)
async def get_assignment(
    assignment_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    workspace: Optional[Workspace] = Depends(get_current_workspace),
    session: AsyncSession = Depends(get_session)
):
    # Enforced tenant filter applies here
    assignment = await session.get(Assignment, assignment_id)
    if not assignment:
        raise HTTPException(status_code=404, detail="Assignment not found")
    
    # Load questions
    stmt = select(Question).where(Question.assignment_id == assignment_id)
    res = await session.execute(stmt)
    questions = res.scalars().all()
    
    # Load student's submissions for these questions
    student_submissions = []
    if current_user.role in ["WorkspaceStudent", "IndividualStudent"]:
        question_ids = [q.id for q in questions]
        if question_ids:
            from app.models import Submission
            sub_stmt = select(Submission).where(
                Submission.question_id.in_(question_ids),
                Submission.student_id == current_user.id
            )
            sub_res = await session.execute(sub_stmt)
            student_submissions = sub_res.scalars().all()
            
    # Construct response explicitly to avoid async lazy loading greenlet errors
    from app.schemas.schemas import QuestionOut, SubmissionOut
    return AssignmentDetailOut(
        id=assignment.id,
        title=assignment.title,
        workspace_id=assignment.workspace_id,
        creator_id=assignment.creator_id,
        feedback_mode=assignment.feedback_mode,
        ai_rigor=assignment.ai_rigor,
        is_published=assignment.is_published,
        questions=[
            QuestionOut(
                id=q.id,
                assignment_id=q.assignment_id,
                question_text=q.question_text,
                correct_answer=q.correct_answer,
                step_by_step_solution=q.step_by_step_solution
            )
            for q in questions
        ],
        submissions=[
            SubmissionOut(
                id=s.id,
                question_id=s.question_id,
                student_id=s.student_id,
                submitted_answer=s.submitted_answer,
                is_correct=s.is_correct,
                status=s.status,
                workspace_id=s.workspace_id
            )
            for s in student_submissions
        ]
    )


@router.post("/upload-pdf", response_model=AssignmentOut)
async def upload_pdf(
    background_tasks: BackgroundTasks,
    title: str,
    feedback_mode: str = "INSTANT_SOCRATIC",
    ai_rigor: str = "COACHING",
    question_type: str = "AUTO",
    file: UploadFile = File(...),
    current_user: User = Depends(require_role(["Teacher", "IndividualStudent"])),
    session: AsyncSession = Depends(get_session)
):
    # Ensure file is PDF
    if not file.filename.endswith(".pdf"):
        raise HTTPException(status_code=400, detail="Only PDF files are supported")
        
    workspace_id = await ensure_user_workspace(current_user, session)
    
    db_assignment = Assignment(
        title=title,
        workspace_id=workspace_id,
        creator_id=current_user.id,
        feedback_mode=feedback_mode,
        ai_rigor=ai_rigor,
        is_published=False
    )
    session.add(db_assignment)
    await session.commit()
    await session.refresh(db_assignment)

    # Read bytes and enqueue background parsing
    file_bytes = await file.read()
    background_tasks.add_task(process_pdf_background, db_assignment.id, file_bytes, session.bind, question_type)


    return db_assignment

@router.post("/{assignment_id}/submit/{question_id}", response_model=SubmissionOut)
async def submit_answer(
    assignment_id: uuid.UUID,
    question_id: uuid.UUID,
    submission_in: SubmissionCreate,
    current_user: User = Depends(require_role(["WorkspaceStudent", "IndividualStudent"])),
    workspace: Optional[Workspace] = Depends(get_current_workspace),
    session: AsyncSession = Depends(get_session)
):
    # Ensure assignment exists
    assignment = await session.get(Assignment, assignment_id)
    if not assignment:
        raise HTTPException(status_code=404, detail="Assignment not found")

    # Ensure question exists
    question = await session.get(Question, question_id)
    if not question or question.assignment_id != assignment_id:
        raise HTTPException(status_code=404, detail="Question not found in this assignment")

    # Check if student has already submitted an answer for this question
    stmt = select(Submission).where(
        Submission.question_id == question_id,
        Submission.student_id == current_user.id
    )
    res = await session.execute(stmt)
    existing_submission = res.scalar_one_or_none()
    if existing_submission:
        raise HTTPException(
            status_code=400,
            detail="You have already submitted an answer for this question."
        )

    # String-matching check for correctness with AI fallback
    student_ans = submission_in.submitted_answer.strip()
    correct_ans = (question.correct_answer or "").strip()
    
    is_correct = False
    if correct_ans:
        is_correct = student_ans.lower() == correct_ans.lower()
        
    if not is_correct:
        from app.services.ai_engine import evaluate_answer_with_ai
        is_correct = await evaluate_answer_with_ai(question.question_text, correct_ans, student_ans)

    db_submission = Submission(
        question_id=question_id,
        student_id=current_user.id,
        submitted_answer=submission_in.submitted_answer,
        is_correct=is_correct,
        status="Completed" if is_correct or assignment.feedback_mode == "EXAM_MODE" else "Pending",
        workspace_id=current_user.workspace_id
    )
    session.add(db_submission)
    await session.commit()
    await session.refresh(db_submission)

    # If feedback mode is INSTANT_SOCRATIC, scaffold the SocraticChatState
    if assignment.feedback_mode == "INSTANT_SOCRATIC":
        # Check if chat state already exists
        stmt = select(SocraticChatState).where(SocraticChatState.submission_id == db_submission.id)
        res = await session.execute(stmt)
        chat_state = res.scalar_one_or_none()
        
        if not chat_state:
            # We seed the chat history with the student's initial incorrect attempt
            initial_history = [
                {"role": "user", "content": f"My initial attempt to answer the question: '{db_submission.submitted_answer}'"}
            ]
            chat_state = SocraticChatState(
                submission_id=db_submission.id,
                chat_history=initial_history,
                active_step_index=0,
                workspace_id=current_user.workspace_id
            )
            session.add(chat_state)
            await session.commit()

    return db_submission

@router.post("/scratchpad/recognize-math")
async def recognize_scratchpad_math(
    req: ScratchpadRecognizeRequest,
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session)
):
    """
    Takes base64 image data from the digital scratchpad canvas and converts
    handwritten mathematical doodles/steps into clean LaTeX/math text.
    """
    if not req.image_base64:
        raise HTTPException(status_code=400, detail="Image data cannot be empty.")
    
    result = await recognize_handwritten_math(req.image_base64)
    return result

