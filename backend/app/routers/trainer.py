from fastapi import APIRouter, Depends, HTTPException, status
from sqlmodel import select
from sqlmodel.ext.asyncio.session import AsyncSession
from typing import List, Optional
from datetime import datetime, timezone
import uuid

from app.database import get_session
from app.models import (
    User,
    LearnerProfile,
    ConceptMastery,
    LearnerMemoryLog,
    DailyWorkout,
    TeachAiSession,
)
from app.schemas import (
    LearnerProfileOut,
    LearnerProfileUpdate,
    ConceptMasteryOut,
    LearnerMemoryLogOut,
    LearnerMemoryToggleRequest,
    DailyWorkoutOut,
    DailyWorkoutStepRequest,
    TeachAiStartRequest,
    TeachAiChatRequest,
    TeachAiSessionOut,
    ReadinessForecastOut,
)
from app.core.dependencies import get_current_user, require_role
from app.services.trainer_service import (
    get_or_create_learner_profile,
    generate_daily_cognitive_workout,
    complete_workout_step,
    start_teach_ai_session,
    chat_teach_ai_session,
    calculate_exam_readiness_forecast,
)

router = APIRouter(prefix="/api/v1/trainer", tags=["AI Personal Academic Trainer"])


@router.get("/profile", response_model=LearnerProfileOut)
async def get_profile(
    current_user: User = Depends(require_role(["WorkspaceStudent", "IndividualStudent", "Teacher", "SuperAdmin"])),
    session: AsyncSession = Depends(get_session)
):
    """
    Fetches or initializes the student's personal trainer profile, coaching persona, and streak stats.
    """
    profile = await get_or_create_learner_profile(current_user, session)
    return profile


@router.put("/profile", response_model=LearnerProfileOut)
async def update_profile(
    update_in: LearnerProfileUpdate,
    current_user: User = Depends(require_role(["WorkspaceStudent", "IndividualStudent", "Teacher", "SuperAdmin"])),
    session: AsyncSession = Depends(get_session)
):
    """
    Updates the learner's coaching persona (Mentor, Coach, Storyteller, Patient Guide), interests, target goal, and pacing.
    """
    profile = await get_or_create_learner_profile(current_user, session)

    if update_in.coaching_persona is not None:
        profile.coaching_persona = update_in.coaching_persona
    if update_in.learning_interests is not None:
        profile.learning_interests = update_in.learning_interests
    if update_in.target_goal is not None:
        profile.target_goal = update_in.target_goal
    if update_in.target_exam_date is not None:
        profile.target_exam_date = update_in.target_exam_date
    if update_in.preferred_pacing is not None:
        profile.preferred_pacing = update_in.preferred_pacing

    profile.updated_at = datetime.now(timezone.utc)
    session.add(profile)
    await session.commit()
    await session.refresh(profile)
    return profile


@router.get("/mastery-matrix", response_model=List[ConceptMasteryOut])
async def get_mastery_matrix(
    current_user: User = Depends(require_role(["WorkspaceStudent", "IndividualStudent", "Teacher", "SuperAdmin"])),
    session: AsyncSession = Depends(get_session)
):
    """
    Fetches the learner's full concept mastery breakdown and spaced repetition schedule.
    """
    await get_or_create_learner_profile(current_user, session)
    stmt = select(ConceptMastery).where(ConceptMastery.user_id == current_user.id).order_by(ConceptMastery.mastery_score.asc())
    res = await session.execute(stmt)
    concepts = res.scalars().all()

    now = datetime.now(timezone.utc)
    out = []
    for c in concepts:
        c_dict = c.model_dump()
        review_due = c.next_review_due
        if review_due and review_due.tzinfo is None:
            review_due = review_due.replace(tzinfo=timezone.utc)
        c_dict["is_due_for_review"] = bool(review_due and review_due <= now)
        out.append(ConceptMasteryOut(**c_dict))
    return out



@router.get("/memories", response_model=List[LearnerMemoryLogOut])
async def get_memories(
    current_user: User = Depends(require_role(["WorkspaceStudent", "IndividualStudent", "Teacher", "SuperAdmin"])),
    session: AsyncSession = Depends(get_session)
):
    """
    Fetches the learner's cognitive blindspots, strengths, and milestones.
    """
    await get_or_create_learner_profile(current_user, session)
    stmt = select(LearnerMemoryLog).where(LearnerMemoryLog.user_id == current_user.id).order_by(LearnerMemoryLog.created_at.desc())
    res = await session.execute(stmt)
    logs = res.scalars().all()
    return logs


@router.post("/memories/{log_id}/toggle", response_model=LearnerMemoryLogOut)
async def toggle_memory(
    log_id: uuid.UUID,
    req_in: LearnerMemoryToggleRequest,
    current_user: User = Depends(require_role(["WorkspaceStudent", "IndividualStudent", "Teacher", "SuperAdmin"])),
    session: AsyncSession = Depends(get_session)
):
    """
    Toggles whether a cognitive blindspot/memory is actively considered during coaching.
    """
    mem = await session.get(LearnerMemoryLog, log_id)
    if not mem or mem.user_id != current_user.id:
        raise HTTPException(status_code=404, detail="Memory log not found")
    mem.is_active = req_in.is_active
    session.add(mem)
    await session.commit()
    await session.refresh(mem)
    return mem


@router.get("/daily-workout", response_model=DailyWorkoutOut)
async def get_daily_workout(
    current_user: User = Depends(require_role(["WorkspaceStudent", "IndividualStudent", "Teacher", "SuperAdmin"])),
    session: AsyncSession = Depends(get_session)
):
    """
    Fetches or generates today's personalized 3-stage cognitive workout.
    """
    await get_or_create_learner_profile(current_user, session)
    workout = await generate_daily_cognitive_workout(current_user, session)
    return workout


@router.post("/daily-workout/generate", response_model=DailyWorkoutOut)
async def force_generate_daily_workout(
    current_user: User = Depends(require_role(["WorkspaceStudent", "IndividualStudent", "Teacher", "SuperAdmin"])),
    session: AsyncSession = Depends(get_session)
):
    """
    Forces generation of a fresh daily workout for today.
    """
    workout = await generate_daily_cognitive_workout(current_user, session)
    return workout


@router.post("/daily-workout/step")
async def record_workout_step(
    req_in: DailyWorkoutStepRequest,
    current_user: User = Depends(require_role(["WorkspaceStudent", "IndividualStudent", "Teacher", "SuperAdmin"])),
    session: AsyncSession = Depends(get_session)
):
    """
    Marks a stage ('warmup', 'core', 'boss') of today's workout as completed and awards XP.
    """
    workout = await generate_daily_cognitive_workout(current_user, session)
    result = await complete_workout_step(
        workout=workout,
        step_type=req_in.step_type,
        user=current_user,
        session=session,
        is_correct=req_in.is_correct
    )
    return {
        "status": "success",
        "step_type": req_in.step_type,
        "step_xp": result["step_xp"],
        "all_completed": result["all_completed"],
        "total_xp": result["total_xp"],
        "workout": result["workout"]
    }


@router.post("/feynman/start", response_model=TeachAiSessionOut)
async def start_feynman_session(
    req_in: TeachAiStartRequest,
    current_user: User = Depends(require_role(["WorkspaceStudent", "IndividualStudent", "Teacher", "SuperAdmin"])),
    session: AsyncSession = Depends(get_session)
):
    """
    Starts a new 'Teach the AI' Feynman technique session.
    """
    feynman_session = await start_teach_ai_session(
        user=current_user,
        concept_topic=req_in.concept_topic,
        ai_student_persona=req_in.ai_student_persona or "Curious Beginner",
        session=session
    )
    return feynman_session


@router.post("/feynman/chat")
async def chat_feynman_session(
    req_in: TeachAiChatRequest,
    current_user: User = Depends(require_role(["WorkspaceStudent", "IndividualStudent", "Teacher", "SuperAdmin"])),
    session: AsyncSession = Depends(get_session)
):
    """
    Sends the learner's explanation to the AI student and returns curious follow-ups or mastery evaluation.
    """
    teach_session = await session.get(TeachAiSession, req_in.session_id)
    if not teach_session or teach_session.user_id != current_user.id:
        raise HTTPException(status_code=404, detail="Feynman session not found")

    result = await chat_teach_ai_session(
        teach_session=teach_session,
        learner_message=req_in.message,
        user=current_user,
        session=session
    )
    return result


@router.get("/readiness", response_model=ReadinessForecastOut)
async def get_exam_readiness(
    current_user: User = Depends(require_role(["WorkspaceStudent", "IndividualStudent", "Teacher", "SuperAdmin"])),
    session: AsyncSession = Depends(get_session)
):
    """
    Computes predictive exam readiness percentage and customized roadmap recommendations.
    """
    readiness = await calculate_exam_readiness_forecast(current_user, session)
    return readiness
