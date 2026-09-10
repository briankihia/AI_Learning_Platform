import uuid
from datetime import datetime, timezone, timedelta
from typing import List, Dict, Any, Optional
from sqlmodel import select
from sqlmodel.ext.asyncio.session import AsyncSession
import json

from app.models import (
    User,
    LearnerProfile,
    ConceptMastery,
    LearnerMemoryLog,
    DailyWorkout,
    TeachAiSession,
    Question,
    Assignment,
    Submission,
)
from app.config import settings
from app.services.ai_engine import generate_daily_workout_with_ai, generate_teach_ai_chat_response

# Persona Prompt Templates
PERSONA_PROFILES = {
    "MENTOR": {
        "title": "Socratic Mentor (Sophia)",
        "tone": "Warm, encouraging, profoundly inquiring",
        "description": "Guides you through thoughtful questioning, helping you build deep first-principles intuition.",
        "guidance_rule": "Use reflective and open-ended guiding questions. Celebrate curiosity.",
    },
    "COACH": {
        "title": "High-Performance Coach (Marcus)",
        "tone": "Fast-paced, direct, high-energy, performance-driven",
        "description": "Pushes your limits, celebrates speed and precision, and demands rigorous verification.",
        "guidance_rule": "Keep hints crisp, direct, and focused on technique and grit.",
    },
    "STORYTELLER": {
        "title": "Analogy Master (Eli)",
        "tone": "Intuitive, visual, creative, metaphor-rich",
        "description": "Transforms abstract math & science formulas into vivid real-world analogies and stories.",
        "guidance_rule": "Relate concepts to real-world metaphors, mechanics, or the student's personal interests.",
    },
    "PATIENT_GUIDE": {
        "title": "Patient Guide (Aria)",
        "tone": "Calm, step-by-step, reassuring, anxiety-reducing",
        "description": "Breaks overwhelming multi-step problems down into gentle, bite-sized micro-steps.",
        "guidance_rule": "De-escalate stress, validate partial effort, and focus on one micro-step at a time.",
    },
}

DEFAULT_INTERESTS = ["Science & Tech", "Real-world Applications", "Gaming & Simulation", "Sports & Physics"]


async def get_or_create_learner_profile(user: User, session: AsyncSession) -> LearnerProfile:
    """
    Retrieves the learner's profile or creates a personalized default if none exists.
    Also handles daily streak updates based on active dates.
    """
    stmt = select(LearnerProfile).where(LearnerProfile.user_id == user.id)
    res = await session.execute(stmt)
    profile = res.scalar_one_or_none()

    now = datetime.now(timezone.utc)

    if not profile:
        profile = LearnerProfile(
            user_id=user.id,
            coaching_persona="MENTOR",
            learning_interests=DEFAULT_INTERESTS,
            target_goal="Master Core Problem Solving",
            target_exam_date=now + timedelta(days=60),
            current_streak_days=1,
            last_active_date=now,
            total_xp=100,
            grit_score=100,
            preferred_pacing="BALANCED",
            workspace_id=user.workspace_id,
        )
        session.add(profile)
        await session.commit()
        await session.refresh(profile)

        # Pre-populate sample foundational concept mastery nodes
        sample_concepts = [
            ("Algebra / Linear Equations & Systems", 0.85),
            ("Algebra / Quadratic Factoring & Roots", 0.60),
            ("Calculus / Limits & Continuity", 0.50),
            ("Geometry / Pythagorean Theorem & Vectors", 0.90),
        ]
        for tag, initial_score in sample_concepts:
            cm = ConceptMastery(
                user_id=user.id,
                concept_tag=tag,
                mastery_score=initial_score,
                total_attempts=5,
                correct_count=int(initial_score * 5),
                stalled_count=0 if initial_score > 0.7 else 1,
                repetition_interval_days=3 if initial_score > 0.7 else 1,
                last_reviewed_at=now - timedelta(days=2),
                next_review_due=now if initial_score <= 0.6 else now + timedelta(days=1),
                workspace_id=user.workspace_id,
            )
            session.add(cm)

        # Pre-populate initial memory log
        initial_log = LearnerMemoryLog(
            user_id=user.id,
            memory_type="STRENGTH",
            summary="Strong geometric intuition and vector decomposition",
            context="Initial diagnostic baseline",
            is_active=True,
            workspace_id=user.workspace_id,
        )
        session.add(initial_log)
        await session.commit()
    else:
        # Update streak if needed
        if profile.last_active_date:
            last_date = profile.last_active_date.date()
            today_date = now.date()
            if today_date > last_date:
                if today_date == last_date + timedelta(days=1):
                    profile.current_streak_days += 1
                elif today_date > last_date + timedelta(days=1):
                    profile.current_streak_days = 1
                profile.last_active_date = now
                session.add(profile)
                await session.commit()

    return profile


async def extract_and_update_learner_insights(
    user_id: uuid.UUID,
    question_text: str,
    submitted_answer: str,
    is_correct: bool,
    session: AsyncSession,
    is_stall: bool = False,
    concept_tag: Optional[str] = None
) -> Dict[str, Any]:
    """
    Analyzes student attempts to update ConceptMastery, LearnerMemoryLog (blindspots/strengths),
    and awards XP / updates grit ratings.
    """
    now = datetime.now(timezone.utc)

    # Infer or fallback concept tag
    tag = concept_tag
    if not tag:
        lower_q = question_text.lower()
        if "quadratic" in lower_q or "x^2" in lower_q or "x²" in lower_q:
            tag = "Algebra / Quadratic Equations"
        elif "derivative" in lower_q or "integral" in lower_q or "limit" in lower_q:
            tag = "Calculus / Derivatives & Rates"
        elif "triangle" in lower_q or "circle" in lower_q or "angle" in lower_q:
            tag = "Geometry / Trigonometry & Spatial"
        elif "probability" in lower_q or "stats" in lower_q or "mean" in lower_q:
            tag = "Statistics / Probability & Data"
        else:
            tag = "General / Problem Solving Foundations"

    # Find or create concept mastery
    stmt = select(ConceptMastery).where(
        ConceptMastery.user_id == user_id,
        ConceptMastery.concept_tag == tag
    )
    res = await session.execute(stmt)
    mastery = res.scalar_one_or_none()

    if not mastery:
        mastery = ConceptMastery(
            user_id=user_id,
            concept_tag=tag,
            mastery_score=0.5,
            total_attempts=0,
            correct_count=0,
            stalled_count=0,
            repetition_interval_days=1,
            last_reviewed_at=now,
            next_review_due=now + timedelta(days=1),
        )
        session.add(mastery)

    mastery.total_attempts += 1
    mastery.last_reviewed_at = now

    xp_gained = 0
    grit_delta = 0

    if is_correct:
        mastery.correct_count += 1
        # Exponential moving average increase towards 1.0
        mastery.mastery_score = min(1.0, mastery.mastery_score + 0.12 * (1.0 - mastery.mastery_score))
        # Expand spaced repetition interval (1 -> 3 -> 7 -> 14 -> 30)
        intervals = [1, 3, 7, 14, 30]
        curr_idx = intervals.index(mastery.repetition_interval_days) if mastery.repetition_interval_days in intervals else 0
        next_idx = min(len(intervals) - 1, curr_idx + 1)
        mastery.repetition_interval_days = intervals[next_idx]
        mastery.next_review_due = now + timedelta(days=mastery.repetition_interval_days)

        xp_gained = 35
        if is_stall:
            # Overcoming a stall awards high grit
            grit_delta = 5
            xp_gained += 25
    else:
        if is_stall:
            mastery.stalled_count += 1
            mastery.mastery_score = max(0.1, mastery.mastery_score - 0.10)
        else:
            mastery.mastery_score = max(0.15, mastery.mastery_score - 0.05)

        # Reset spaced repetition interval to 1 day on mistake
        mastery.repetition_interval_days = 1
        mastery.next_review_due = now + timedelta(days=1)
        xp_gained = 10  # Partial XP for effort

    session.add(mastery)

    # Update Learner Profile XP and Grit
    p_stmt = select(LearnerProfile).where(LearnerProfile.user_id == user_id)
    p_res = await session.execute(p_stmt)
    profile = p_res.scalar_one_or_none()
    if profile:
        profile.total_xp += xp_gained
        if grit_delta != 0:
            profile.grit_score = min(150, max(50, profile.grit_score + grit_delta))
        session.add(profile)

    # If student stalled, automatically log a cognitive blindspot
    if is_stall and not is_correct:
        blindspot_summary = f"Stumbled during execution on: {tag} ({question_text[:70]}...)"
        # Check if identical active log already exists
        mem_stmt = select(LearnerMemoryLog).where(
            LearnerMemoryLog.user_id == user_id,
            LearnerMemoryLog.summary == blindspot_summary,
            LearnerMemoryLog.is_active == True
        )
        existing_mem = (await session.execute(mem_stmt)).scalar_one_or_none()
        if not existing_mem:
            new_mem = LearnerMemoryLog(
                user_id=user_id,
                memory_type="BLINDSPOT",
                summary=blindspot_summary,
                context=f"Recorded from submitted answer '{submitted_answer}'",
                is_active=True,
                workspace_id=profile.workspace_id if profile else None
            )
            session.add(new_mem)

    final_mastery_score = float(mastery.mastery_score)
    final_grit_score = profile.grit_score if profile else 100
    await session.commit()
    return {
        "concept_tag": tag,
        "mastery_score": final_mastery_score,
        "xp_gained": xp_gained,
        "grit_score": final_grit_score
    }



async def generate_daily_cognitive_workout(user: User, session: AsyncSession) -> DailyWorkout:
    """
    Generates or fetches today's personalized 3-stage cognitive workout:
    1. Warm-Up: Retrieval practice on concepts due for spaced review
    2. Core Drills: 2 targeted problems targeting lowest mastery concepts
    3. Boss Level: 1 integrated stretch challenge problem
    """
    today_str = datetime.now(timezone.utc).strftime("%Y-%m-%d")

    # Check for existing workout for today
    stmt = select(DailyWorkout).where(
        DailyWorkout.user_id == user.id,
        DailyWorkout.workout_date == today_str
    )
    res = await session.execute(stmt)
    existing = res.scalar_one_or_none()
    if existing:
        return existing

    # Fetch learner profile and active blindspots for hyper-personalization
    p_stmt = select(LearnerProfile).where(LearnerProfile.user_id == user.id)
    profile = (await session.execute(p_stmt)).scalar_one_or_none()
    interests = profile.learning_interests if profile else ["Science", "Gaming"]
    persona = profile.coaching_persona if profile else "MENTOR"
    target_goal = profile.target_goal if profile else "Master Core Curriculum"

    mem_stmt = select(LearnerMemoryLog).where(
        LearnerMemoryLog.user_id == user.id,
        LearnerMemoryLog.is_active == True
    )
    active_mems = (await session.execute(mem_stmt)).scalars().all()
    blindspot_summaries = [m.summary for m in active_mems[:3]]

    # Fetch concepts due for review and weakest concepts
    now = datetime.now(timezone.utc)
    cm_stmt = select(ConceptMastery).where(ConceptMastery.user_id == user.id).order_by(ConceptMastery.mastery_score.asc())
    cm_res = await session.execute(cm_stmt)
    all_concepts = cm_res.scalars().all()

    weakest_tags = [c.concept_tag for c in all_concepts[:2]] if all_concepts else ["Algebra / Factoring", "Calculus / Rates"]
    strong_tags = [c.concept_tag for c in all_concepts if c.mastery_score >= 0.75] or (["Linear Equations"] if not all_concepts else [all_concepts[-1].concept_tag])

    # Attempt dynamic LLM generation tailored to this student
    ai_generated = await generate_daily_workout_with_ai(
        weakest_concepts=weakest_tags,
        strong_concepts=strong_tags,
        blindspots=blindspot_summaries,
        interests=interests,
        target_goal=target_goal,
        persona=persona
    )

    if ai_generated and ai_generated.get("warmup_items") and ai_generated.get("core_items") and ai_generated.get("boss_item"):
        warmup_items = ai_generated["warmup_items"]
        for idx, item in enumerate(warmup_items):
            item["id"] = f"w_{idx+1}_{uuid.uuid4().hex[:6]}"
        
        core_items = ai_generated["core_items"]
        for idx, item in enumerate(core_items):
            item["id"] = f"c_{idx+1}_{uuid.uuid4().hex[:6]}"

        boss_item = ai_generated["boss_item"]
        boss_item["id"] = f"b_1_{uuid.uuid4().hex[:6]}"
        summary_notes = ai_generated.get("summary_notes", "Today's personalized daily workout.")
    else:
        weakest_tag = weakest_tags[0]
        second_weak_tag = weakest_tags[1] if len(weakest_tags) > 1 else "Calculus / Limits"
        strong_tag = strong_tags[0]

        warmup_items = [
            {
                "id": f"w1_{uuid.uuid4().hex[:6]}",
                "title": "⚡ Rapid Retrieval Warm-up",
                "concept_tag": strong_tag,
                "question_text": f"Quick Check ({strong_tag}): If \\( f(x) = 3x^2 - 12x + 5 \\), what is the axis of symmetry \\( x = -b/(2a) \\)?",
                "correct_answer": "x = 2",
                "difficulty": "Easy",
                "hint": "Recall the vertex formula \\( x = -\\frac{b}{2a} \\).",
                "step_by_step_solution": [
                    "Identify \\( a = 3 \\) and \\( b = -12 \\).",
                    "Substitute into \\( x = -\\frac{-12}{2(3)} = \\frac{12}{6} = 2 \\).",
                    "Therefore, the axis of symmetry is \\( x = 2 \\)."
                ]
            }
        ]

        core_items = [
            {
                "id": f"c1_{uuid.uuid4().hex[:6]}",
                "title": f"🎯 Core Drill: {weakest_tag}",
                "concept_tag": weakest_tag,
                "question_text": f"Solve for \\( x \\) by factoring or using the quadratic formula: \\( 2x^2 - 7x + 3 = 0 \\).",
                "correct_answer": "x = 3, x = 1/2",
                "difficulty": "Medium",
                "hint": "Look for two numbers that multiply to \\( 2 \\times 3 = 6 \\) and add to \\( -7 \\).",
                "step_by_step_solution": [
                    "Identify product \\( 2 \\times 3 = 6 \\) and sum \\( -7 \\). The factors are \\( -6 \\) and \\( -1 \\).",
                    "Rewrite as \\( 2x^2 - 6x - x + 3 = 0 \\).",
                    "Factor by grouping: \\( 2x(x - 3) - 1(x - 3) = (2x - 1)(x - 3) = 0 \\).",
                    "Set each factor to zero: \\( x = 3 \\) and \\( x = 1/2 \\)."
                ]
            },
            {
                "id": f"c2_{uuid.uuid4().hex[:6]}",
                "title": f"🎯 Core Drill: {second_weak_tag}",
                "concept_tag": second_weak_tag,
                "question_text": f"Find the limit: \\( \\lim_{{x \\to 2}} \\frac{{x^2 - 4}}{{x - 2}} \\).",
                "correct_answer": "4",
                "difficulty": "Medium",
                "hint": "Factor the numerator as a difference of squares before evaluating.",
                "step_by_step_solution": [
                    "Recognize difference of squares: \\( x^2 - 4 = (x - 2)(x + 2) \\).",
                    "Cancel common factor \\( (x - 2) \\) for \\( x \\neq 2 \\): expression simplifies to \\( x + 2 \\).",
                    "Substitute \\( x = 2 \\): \\( 2 + 2 = 4 \\)."
                ]
            }
        ]

        boss_item = {
            "id": f"b1_{uuid.uuid4().hex[:6]}",
            "title": "👑 Boss Level Challenge",
            "concept_tag": f"Integrated ({weakest_tag} + Optimization)",
            "question_text": f"A projectile's height in meters is modeled by \\( h(t) = -5t^2 + 30t + 10 \\). Find the maximum height reached and the exact time \\( t \\) at which it hits the ground (positive root).",
            "correct_answer": "Max height = 55m at t = 3s; Ground hit at t = 3 + sqrt(11) s",
            "difficulty": "Hard",
            "hint": "Complete the square or find the vertex for the maximum height, then set \\( h(t) = 0 \\) to find when it hits the ground.",
            "step_by_step_solution": [
                "Find time of maximum height at vertex \\( t = -30 / (2 \\times -5) = 3 \\) seconds.",
                "Calculate maximum height \\( h(3) = -5(9) + 30(3) + 10 = -45 + 90 + 10 = 55 \\) meters.",
                "Set \\( -5t^2 + 30t + 10 = 0 \\implies t^2 - 6t - 2 = 0 \\).",
                "Apply quadratic formula: \\( t = \\frac{6 \\pm \\sqrt{36 - 4(1)(-2)}}{2} = 3 \\pm \\sqrt{11} \\).",
                "Take positive root \\( t = 3 + \\sqrt{11} \\approx 6.32 \\) seconds."
            ]
        }
        summary_notes = f"Today's workout targets your focus areas in {weakest_tag} and builds core mastery."

    workout = DailyWorkout(
        user_id=user.id,
        workout_date=today_str,
        status="PENDING",
        warmup_items=warmup_items,
        core_items=core_items,
        boss_item=boss_item,
        warmup_done=False,
        core_done=False,
        boss_done=False,
        xp_earned=0,
        summary_notes=summary_notes,
        workspace_id=user.workspace_id,
    )
    session.add(workout)
    await session.commit()
    await session.refresh(workout)
    return workout


async def complete_workout_step(
    workout: DailyWorkout,
    step_type: str,
    user: User,
    session: AsyncSession,
    is_correct: bool = True
) -> Dict[str, Any]:
    """
    Records progress on a daily workout step ('warmup', 'core', 'boss') and awards XP.
    """
    p_stmt = select(LearnerProfile).where(LearnerProfile.user_id == user.id)
    profile = (await session.execute(p_stmt)).scalar_one_or_none()

    step_xp = 0
    if step_type == "warmup" and not workout.warmup_done:
        workout.warmup_done = True
        step_xp = 25
    elif step_type == "core" and not workout.core_done:
        workout.core_done = True
        step_xp = 50
    elif step_type == "boss" and not workout.boss_done:
        workout.boss_done = True
        step_xp = 100

    workout.xp_earned += step_xp
    if profile:
        profile.total_xp += step_xp

    # Check if all stages are done
    all_done = workout.warmup_done and workout.core_done and workout.boss_done
    if all_done and workout.status != "COMPLETED":
        workout.status = "COMPLETED"
        workout.completed_at = datetime.now(timezone.utc)
        bonus_xp = 75
        workout.xp_earned += bonus_xp
        if profile:
            profile.total_xp += bonus_xp
            profile.grit_score = min(150, profile.grit_score + 10)

    session.add(workout)
    if profile:
        session.add(profile)
    await session.commit()
    await session.refresh(workout)

    return {
        "workout": workout,
        "step_xp": step_xp,
        "all_completed": all_done,
        "total_xp": profile.total_xp if profile else workout.xp_earned
    }


async def start_teach_ai_session(
    user: User,
    concept_topic: str,
    ai_student_persona: str,
    session: AsyncSession
) -> TeachAiSession:
    """
    Initializes a 'Teach the AI' Feynman technique session.
    The AI acts as a student asking the learner for an intuitive explanation.
    """
    opening_prompts = {
        "Curious Beginner": f"Hi! I'm really trying to understand '{concept_topic}', but I get confused by the formulas. Can you explain to me in simple terms what it actually means and why it works?",
        "Confused Classmate": f"Hey! I was stuck on our homework problem about '{concept_topic}'. Why do we use this method instead of just doing simple arithmetic? What's the main idea?",
        "Skeptical Peer": f"I don't see why '{concept_topic}' is useful in the real world. Why should I care about it, and what problem does it actually solve for us?",
    }
    prompt_q = opening_prompts.get(ai_student_persona, opening_prompts["Curious Beginner"])

    teach_session = TeachAiSession(
        user_id=user.id,
        concept_topic=concept_topic,
        ai_student_persona=ai_student_persona,
        prompt_question=prompt_q,
        chat_history=[
            {"role": "assistant", "content": prompt_q}
        ],
        mastery_rating=None,
        clarity_feedback=None,
        is_completed=False,
        workspace_id=user.workspace_id,
    )
    session.add(teach_session)
    await session.commit()
    await session.refresh(teach_session)
    return teach_session


async def chat_teach_ai_session(
    teach_session: TeachAiSession,
    learner_message: str,
    user: User,
    session: AsyncSession
) -> Dict[str, Any]:
    """
    Processes the learner's explanation to the AI student.
    Provides curious follow-ups and evaluates mastery once the explanation is thorough.
    """
    updated_history = list(teach_session.chat_history)
    updated_history.append({"role": "user", "content": learner_message})

    # Call dynamic AI generator for Feynman peer role-play & evaluation
    ai_eval = await generate_teach_ai_chat_response(
        concept_topic=teach_session.concept_topic,
        ai_student_persona=teach_session.ai_student_persona,
        chat_history=teach_session.chat_history,
        learner_message=learner_message
    )

    ai_reply = ai_eval.get("ai_reply", "That is helpful! Could you explain what happens in an edge case?")
    is_completed = bool(ai_eval.get("is_completed", False))
    mastery_rating = ai_eval.get("mastery_rating")
    clarity_feedback = ai_eval.get("clarity_feedback")

    if is_completed:
        # Award XP and update concept mastery
        p_stmt = select(LearnerProfile).where(LearnerProfile.user_id == user.id)
        profile = (await session.execute(p_stmt)).scalar_one_or_none()
        if profile:
            profile.total_xp += 75
            session.add(profile)
        
        # Boost corresponding concept mastery
        cm_stmt = select(ConceptMastery).where(
            ConceptMastery.user_id == user.id,
            ConceptMastery.concept_tag == teach_session.concept_topic
        )
        cm_entry = (await session.execute(cm_stmt)).scalar_one_or_none()
        if cm_entry:
            cm_entry.mastery_score = min(1.0, cm_entry.mastery_score + 0.15)
            session.add(cm_entry)

    updated_history.append({"role": "assistant", "content": ai_reply})
    teach_session.chat_history = updated_history
    teach_session.is_completed = is_completed
    teach_session.mastery_rating = mastery_rating
    teach_session.clarity_feedback = clarity_feedback
    session.add(teach_session)
    await session.commit()
    await session.refresh(teach_session)

    return {
        "session": teach_session,
        "ai_reply": ai_reply,
        "is_completed": is_completed,
        "mastery_rating": mastery_rating,
        "clarity_feedback": clarity_feedback
    }


async def calculate_exam_readiness_forecast(user: User, session: AsyncSession) -> Dict[str, Any]:
    """
    Computes predictive exam readiness percentage based on tracked concept mastery
    and days remaining until target exam date.
    """
    profile = await get_or_create_learner_profile(user, session)

    cm_stmt = select(ConceptMastery).where(ConceptMastery.user_id == user.id)
    concepts = (await session.execute(cm_stmt)).scalars().all()

    total_count = len(concepts)
    if total_count == 0:
        readiness_pct = 50
        mastered_count = 0
        struggling_count = 0
        focus_areas = ["Algebra / Linear Equations", "Quadratic Factoring"]
    else:
        mastered = [c for c in concepts if c.mastery_score >= 0.8]
        struggling = [c for c in concepts if c.mastery_score < 0.65]
        mastered_count = len(mastered)
        struggling_count = len(struggling)

        avg_mastery = sum(c.mastery_score for c in concepts) / total_count
        readiness_pct = int(avg_mastery * 100)
        focus_areas = [c.concept_tag for c in struggling[:3]] if struggling else ["Advanced Problem Solving Integration"]

    days_remaining = None
    if profile.target_exam_date:
        now = datetime.now(timezone.utc)
        exam_date = profile.target_exam_date
        if exam_date.tzinfo is None:
            exam_date = exam_date.replace(tzinfo=timezone.utc)
        delta = (exam_date - now).days
        days_remaining = max(0, delta)


    if readiness_pct >= 85:
        verdict = "🔥 Peak Exam Condition: High confidence in mastering targeted topics."
    elif readiness_pct >= 70:
        verdict = "📈 Strong Trajectory: Target your remaining blindspots to reach top-tier readiness."
    else:
        verdict = "⚡ Build Foundations: Consistent daily workouts will accelerate your mastery trajectory."

    return {
        "target_goal": profile.target_goal or "Master Core Problem Solving",
        "target_exam_date": profile.target_exam_date,
        "days_remaining": days_remaining,
        "estimated_readiness_pct": readiness_pct,
        "mastered_concepts_count": mastered_count,
        "struggling_concepts_count": struggling_count,
        "total_tracked_concepts": total_count,
        "recommended_focus_areas": focus_areas,
        "coaching_verdict": verdict,
    }
