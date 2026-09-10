import pytest
from httpx import AsyncClient
from sqlmodel.ext.asyncio.session import AsyncSession
from app.models import User, Tier, Workspace, LearnerProfile, ConceptMastery, LearnerMemoryLog
from app.core.auth import hash_password, create_access_token


@pytest.mark.asyncio
async def test_trainer_profile_and_customization(client: AsyncClient, db_session: AsyncSession):
    # 1. Create student
    student = User(
        email="trainer_student@example.com",
        hashed_password=hash_password("password123"),
        role="IndividualStudent"
    )
    db_session.add(student)
    await db_session.commit()
    await db_session.refresh(student)

    token = create_access_token(subject=str(student.id))
    headers = {"Authorization": f"Bearer {token}"}

    # 2. Get default profile (should auto-create)
    resp = await client.get("/api/v1/trainer/profile", headers=headers)
    assert resp.status_code == 200
    data = resp.json()
    assert data["coaching_persona"] == "MENTOR"
    assert data["total_xp"] >= 0
    assert data["grit_score"] == 100

    # 3. Update coaching persona & interests
    update_payload = {
        "coaching_persona": "STORYTELLER",
        "learning_interests": ["Aviation", "Formula 1", "Robotics"],
        "target_goal": "Acing AP Calculus BC",
        "preferred_pacing": "FAST"
    }
    put_resp = await client.put("/api/v1/trainer/profile", json=update_payload, headers=headers)
    assert put_resp.status_code == 200
    updated_data = put_resp.json()
    assert updated_data["coaching_persona"] == "STORYTELLER"
    assert "Formula 1" in updated_data["learning_interests"]
    assert updated_data["target_goal"] == "Acing AP Calculus BC"

@pytest.mark.asyncio
async def test_mastery_matrix_and_memories(client: AsyncClient, db_session: AsyncSession):
    student = User(
        email="matrix_student@example.com",
        hashed_password=hash_password("password123"),
        role="WorkspaceStudent"
    )
    db_session.add(student)
    await db_session.commit()
    await db_session.refresh(student)

    token = create_access_token(subject=str(student.id))
    headers = {"Authorization": f"Bearer {token}"}

    # Get mastery matrix
    matrix_resp = await client.get("/api/v1/trainer/mastery-matrix", headers=headers)
    assert matrix_resp.status_code == 200
    concepts = matrix_resp.json()
    assert len(concepts) > 0
    assert "concept_tag" in concepts[0]
    assert "mastery_score" in concepts[0]

    # Get memories / blindspots
    mem_resp = await client.get("/api/v1/trainer/memories", headers=headers)
    assert mem_resp.status_code == 200
    memories = mem_resp.json()
    assert len(memories) > 0
    log_id = memories[0]["id"]

    # Toggle memory
    toggle_resp = await client.post(f"/api/v1/trainer/memories/{log_id}/toggle", json={"is_active": False}, headers=headers)
    assert toggle_resp.status_code == 200
    assert toggle_resp.json()["is_active"] is False

@pytest.mark.asyncio
async def test_daily_workout_flow(client: AsyncClient, db_session: AsyncSession):
    student = User(
        email="workout_student@example.com",
        hashed_password=hash_password("password123"),
        role="WorkspaceStudent"
    )
    db_session.add(student)
    await db_session.commit()
    await db_session.refresh(student)

    token = create_access_token(subject=str(student.id))
    headers = {"Authorization": f"Bearer {token}"}

    # Get Daily Workout
    workout_resp = await client.get("/api/v1/trainer/daily-workout", headers=headers)
    assert workout_resp.status_code == 200
    workout = workout_resp.json()
    assert workout["status"] == "PENDING"
    assert len(workout["warmup_items"]) > 0
    assert len(workout["core_items"]) > 0
    assert workout["boss_item"] is not None

    # Complete Warm-up Step
    step1_resp = await client.post(
        "/api/v1/trainer/daily-workout/step",
        json={"step_type": "warmup", "is_correct": True},
        headers=headers
    )
    assert step1_resp.status_code == 200
    res1 = step1_resp.json()
    assert res1["workout"]["warmup_done"] is True
    assert res1["step_xp"] == 25

    # Complete Core Step
    step2_resp = await client.post(
        "/api/v1/trainer/daily-workout/step",
        json={"step_type": "core", "is_correct": True},
        headers=headers
    )
    assert step2_resp.status_code == 200
    assert step2_resp.json()["workout"]["core_done"] is True

    # Complete Boss Step (All completed!)
    step3_resp = await client.post(
        "/api/v1/trainer/daily-workout/step",
        json={"step_type": "boss", "is_correct": True},
        headers=headers
    )
    assert step3_resp.status_code == 200
    res3 = step3_resp.json()
    assert res3["workout"]["boss_done"] is True
    assert res3["all_completed"] is True
    assert res3["workout"]["status"] == "COMPLETED"

@pytest.mark.asyncio
async def test_teach_ai_feynman_flow(client: AsyncClient, db_session: AsyncSession):
    student = User(
        email="feynman_student@example.com",
        hashed_password=hash_password("password123"),
        role="IndividualStudent"
    )
    db_session.add(student)
    await db_session.commit()
    await db_session.refresh(student)

    token = create_access_token(subject=str(student.id))
    headers = {"Authorization": f"Bearer {token}"}

    # 1. Start Feynman session
    start_resp = await client.post(
        "/api/v1/trainer/feynman/start",
        json={"concept_topic": "Quadratic Formula Intuition", "ai_student_persona": "Curious Beginner"},
        headers=headers
    )
    assert start_resp.status_code == 200
    feynman = start_resp.json()
    session_id = feynman["id"]
    assert feynman["is_completed"] is False
    assert len(feynman["chat_history"]) == 1

    # 2. Send 1st explanation
    chat1_resp = await client.post(
        "/api/v1/trainer/feynman/chat",
        json={"session_id": session_id, "message": "The quadratic formula comes from completing the square on ax^2+bx+c=0."},
        headers=headers
    )
    assert chat1_resp.status_code == 200
    assert chat1_resp.json()["is_completed"] is False

    # 3. Send 2nd explanation (completes and scores)
    chat2_resp = await client.post(
        "/api/v1/trainer/feynman/chat",
        json={"session_id": session_id, "message": "When you isolate x, the plus-or-minus accounts for both positive and negative roots."},
        headers=headers
    )
    assert chat2_resp.status_code == 200
    final_res = chat2_resp.json()
    assert final_res["is_completed"] is True
    assert final_res["mastery_rating"] is not None
    assert final_res["clarity_feedback"] is not None

@pytest.mark.asyncio
async def test_exam_readiness_forecasting(client: AsyncClient, db_session: AsyncSession):
    student = User(
        email="forecast_student@example.com",
        hashed_password=hash_password("password123"),
        role="WorkspaceStudent"
    )
    db_session.add(student)
    await db_session.commit()
    await db_session.refresh(student)

    token = create_access_token(subject=str(student.id))
    headers = {"Authorization": f"Bearer {token}"}

    readiness_resp = await client.get("/api/v1/trainer/readiness", headers=headers)
    assert readiness_resp.status_code == 200
    data = readiness_resp.json()
    assert "estimated_readiness_pct" in data
    assert "recommended_focus_areas" in data
    assert "coaching_verdict" in data
