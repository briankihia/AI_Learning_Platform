from fastapi import APIRouter, Depends, HTTPException, status, UploadFile, File, BackgroundTasks
from sqlmodel import select
from sqlmodel.ext.asyncio.session import AsyncSession
from typing import List, Optional
import uuid

from app.database import get_session, async_session_maker
from app.models import Assignment, Question, Submission, SocraticChatState, User, Workspace, Tier
from app.schemas import (
    AssignmentCreate,
    AssignmentOut,
    AssignmentDetailOut,
    SubmissionCreate,
    SubmissionOut,
)
from app.core.dependencies import get_current_user, require_role, get_current_workspace
from app.services.parser import extract_text_from_pdf, parse_questions_from_text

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
    
    # Construct response explicitly to avoid async lazy loading greenlet errors
    from app.schemas.schemas import QuestionOut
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

    # String-matching check for correctness
    student_ans = submission_in.submitted_answer.strip()
    correct_ans = question.correct_answer.strip()
    is_correct = student_ans.lower() == correct_ans.lower()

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

    # If feedback mode is INSTANT_SOCRATIC and attempt is incorrect, scaffold the SocraticChatState
    if assignment.feedback_mode == "INSTANT_SOCRATIC" and not is_correct:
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
