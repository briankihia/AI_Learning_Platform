from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.responses import StreamingResponse
from sqlmodel import select
from sqlmodel.ext.asyncio.session import AsyncSession
from typing import Optional
import uuid
import json

from app.database import get_session, async_session_maker
from app.models import SocraticChatState, Submission, Question, Assignment, User, Workspace
from app.schemas import SocraticChatRequest, SocraticChatStateOut
from app.core.dependencies import get_current_user, require_role, get_current_workspace
from app.services.ai_engine import stream_socratic_response, strip_thought_blocks

router = APIRouter(prefix="/api/v1/socratic", tags=["Socratic AI Tutor"])

@router.post("/chat-stream")
async def chat_stream(
    request_in: SocraticChatRequest,
    current_user: User = Depends(require_role(["WorkspaceStudent", "IndividualStudent"])),
    workspace: Optional[Workspace] = Depends(get_current_workspace),
    session: AsyncSession = Depends(get_session)
):
    # Retrieve submission
    submission = await session.get(Submission, request_in.submission_id)
    if not submission:
        raise HTTPException(status_code=404, detail="Submission not found")
        
    # Check ownership
    if submission.student_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not authorized to access this submission")

    # Fetch question and assignment details
    question = await session.get(Question, submission.question_id)
    if not question:
        raise HTTPException(status_code=404, detail="Question not found")
        
    assignment = await session.get(Assignment, question.assignment_id)
    if not assignment:
        raise HTTPException(status_code=404, detail="Assignment not found")

    # Fetch current chat state
    stmt = select(SocraticChatState).where(SocraticChatState.submission_id == submission.id)
    res = await session.execute(stmt)
    chat_state = res.scalar_one_or_none()
    
    # Check if student has remaining API Dollar Credit
    if current_user.credit_limit_usd is not None and current_user.credit_used_usd >= current_user.credit_limit_usd:
        raise HTTPException(
            status_code=status.HTTP_402_PAYMENT_REQUIRED,
            detail=f"Your AI credit balance of ${float(current_user.credit_limit_usd):.2f} has been fully utilized (${float(current_user.credit_used_usd):.2f} spent). Please contact your teacher to top up your account balance."
        )

    # Update chat state with student's current message
    updated_history = list(chat_state.chat_history)
    updated_history.append({"role": "user", "content": request_in.message})
    
    # Save the user's message immediately to the DB
    chat_state.chat_history = updated_history
    session.add(chat_state)
    await session.commit()
    
    chat_state_id = chat_state.id
    user_id = current_user.id
    user_message = request_in.message
    question_text = question.question_text
    correct_answer = question.correct_answer
    step_by_step_solution = question.step_by_step_solution
    rigor = assignment.ai_rigor

    async def sse_generator():
        accumulated_response = ""
        # Stream from AI service
        async for chunk in stream_socratic_response(
            question_text=question_text,
            correct_answer=correct_answer,
            step_by_step_solution=step_by_step_solution,
            chat_history=updated_history,
            rigor=rigor
        ):
            accumulated_response += chunk
            yield f"data: {chunk}\n\n"
            
        # Stream completed! Save assistant response and update token/credit usage to DB
        async with AsyncSession(session.bind) as background_session:
            state = await background_session.get(SocraticChatState, chat_state_id)
            if state:
                clean_response = strip_thought_blocks(accumulated_response)
                updated_history_bg = list(state.chat_history)
                updated_history_bg.append({"role": "assistant", "content": clean_response})
                state.chat_history = updated_history_bg
                background_session.add(state)

            # Record token and dollar cost usage
            from app.services.ai_engine import estimate_and_calculate_cost
            from decimal import Decimal
            cost_usd, tokens_count = estimate_and_calculate_cost(user_message, accumulated_response)
            
            db_user = await background_session.get(User, user_id)
            if db_user:
                db_user.credit_used_usd = (db_user.credit_used_usd or Decimal("0")) + Decimal(str(cost_usd))
                db_user.tokens_used = (db_user.tokens_used or 0) + tokens_count
                background_session.add(db_user)

            await background_session.commit()
                
    return StreamingResponse(sse_generator(), media_type="text/event-stream")

@router.get("/chat-state/{submission_id}", response_model=SocraticChatStateOut)
async def get_chat_state(
    submission_id: uuid.UUID,
    current_user: User = Depends(require_role(["WorkspaceStudent", "IndividualStudent", "Teacher", "SuperAdmin"])),
    workspace: Optional[Workspace] = Depends(get_current_workspace),
    session: AsyncSession = Depends(get_session)
):
    stmt = select(SocraticChatState).where(SocraticChatState.submission_id == submission_id)
    res = await session.execute(stmt)
    chat_state = res.scalar_one_or_none()
    
    if not chat_state:
        raise HTTPException(status_code=404, detail="Socratic chat state not found")
        
    return chat_state
