import pytest
from httpx import AsyncClient
from sqlmodel import select
import uuid
from app.models import Tier, Workspace, User, Assignment, Question, Submission, SocraticChatState

async def register_user(client: AsyncClient, email: str, role: str, workspace_id: str = None) -> str:
    payload = {"email": email, "password": "password123", "role": role}
    if workspace_id:
        payload["workspace_id"] = workspace_id
    res = await client.post("/api/v1/auth/register", json=payload)
    assert res.status_code == 201
    
    login_res = await client.post(
        "/api/v1/auth/login",
        data={"username": email, "password": "password123"}
    )
    assert login_res.status_code == 200
    return login_res.json()["access_token"]

@pytest.mark.asyncio
async def test_teacher_phase2_stalled_alerts_and_misconceptions(client: AsyncClient, db_session):
    # Setup Tier & Workspace
    stmt = select(Tier).where(Tier.name == "Basic")
    res = await db_session.execute(stmt)
    tier = res.scalar_one()

    admin_token = await register_user(client, f"admin_p2_{uuid.uuid4().hex[:6]}@school.org", "SuperAdmin")

    ws_res = await client.post(
        "/api/v1/workspaces",
        json={"name": "STEM Academy", "tier_id": str(tier.id)},
        headers={"Authorization": f"Bearer {admin_token}"}
    )
    assert ws_res.status_code == 200
    workspace_id = ws_res.json()["id"]

    # Register Teacher & Student
    teacher_token = await register_user(client, f"teacher_{uuid.uuid4().hex[:6]}@stem.org", "Teacher", workspace_id)
    student_token = await register_user(client, f"student_{uuid.uuid4().hex[:6]}@stem.org", "WorkspaceStudent", workspace_id)

    # Teacher creates assignment
    assign_res = await client.post(
        "/api/v1/assignments",
        json={
            "title": "Algebra Linear Equations",
            "feedback_mode": "INSTANT_SOCRATIC",
            "ai_rigor": "COACHING",
            "is_published": True,
            "questions": [
                {
                    "question_text": "Solve 2x + 6 = 14",
                    "correct_answer": "4",
                    "step_by_step_solution": ["Subtract 6: 2x = 8", "Divide by 2: x = 4"]
                }
            ]
        },
        headers={"Authorization": f"Bearer {teacher_token}"}
    )
    assert assign_res.status_code == 201
    assign_data = assign_res.json()
    assignment_id = assign_data["id"]

    # Fetch assignment detail with questions
    detail_res = await client.get(
        f"/api/v1/assignments/{assignment_id}",
        headers={"Authorization": f"Bearer {teacher_token}"}
    )
    assert detail_res.status_code == 200
    question_id = detail_res.json()["questions"][0]["id"]

    # Student submits incorrect attempt
    sub_res = await client.post(
        f"/api/v1/assignments/{assignment_id}/submit/{question_id}",
        json={"submitted_answer": "10"},
        headers={"Authorization": f"Bearer {student_token}"}
    )
    assert sub_res.status_code == 200
    sub_data = sub_res.json()
    assert sub_data["is_correct"] is False
    submission_id = sub_data["id"]

    # Add Socratic dialogue turns to trigger STALLED state (>= 3 turns)
    stmt = select(SocraticChatState).where(SocraticChatState.submission_id == uuid.UUID(submission_id))
    chat_res = await db_session.execute(stmt)
    chat_state = chat_res.scalar_one()
    chat_state.chat_history = [
        {"role": "user", "content": "I subtracted 6 from both sides and got 10."},
        {"role": "assistant", "content": "What is 14 minus 6?"},
        {"role": "user", "content": "Is it 10?"},
        {"role": "assistant", "content": "Let's count carefully from 6 to 14."},
    ]
    db_session.add(chat_state)
    await db_session.commit()

    # 1. Teacher checks dashboard analytics - should detect student in STALLED alerts
    analytics_res = await client.get(
        f"/api/v1/assignments/teacher/dashboard-analytics?assignment_id={assignment_id}",
        headers={"Authorization": f"Bearer {teacher_token}"}
    )
    assert analytics_res.status_code == 200
    analytics_data = analytics_res.json()
    assert "stalled_students" in analytics_data
    assert len(analytics_data["stalled_students"]) >= 1
    stalled_student = analytics_data["stalled_students"][0]
    assert stalled_student["submission_id"] == submission_id
    assert stalled_student["severity"] in ["HIGH", "MEDIUM", "LOW"]

    # 2. Teacher sends direct guidance hint intervention
    hint_res = await client.post(
        "/api/v1/socratic/teacher-intervention",
        json={
            "submission_id": submission_id,
            "teacher_message": "Remember that 14 - 6 = 8, not 10. Check your arithmetic!"
        },
        headers={"Authorization": f"Bearer {teacher_token}"}
    )
    assert hint_res.status_code == 200
    updated_chat = hint_res.json()
    assert any(
        msg.get("role") == "teacher" and "14 - 6 = 8" in msg.get("content", "")
        for msg in updated_chat["chat_history"]
    )

    # 3. Student inspects their chat state - sees the teacher's guidance note
    student_chat_res = await client.get(
        f"/api/v1/socratic/chat-state/{submission_id}",
        headers={"Authorization": f"Bearer {student_token}"}
    )
    assert student_chat_res.status_code == 200
    student_chat_data = student_chat_res.json()
    teacher_msgs = [m for m in student_chat_data["chat_history"] if m.get("role") == "teacher"]
    assert len(teacher_msgs) == 1
    assert "14 - 6 = 8" in teacher_msgs[0]["content"]

    # 4. Teacher fetches synthesized classwide misconceptions
    misc_res = await client.get(
        f"/api/v1/assignments/teacher/misconceptions?assignment_id={assignment_id}",
        headers={"Authorization": f"Bearer {teacher_token}"}
    )
    assert misc_res.status_code == 200
    clusters = misc_res.json()
    assert len(clusters) >= 1
    cluster = clusters[0]
    assert "misconception_name" in cluster
    assert "root_cause" in cluster
    assert "recommended_remediation" in cluster
