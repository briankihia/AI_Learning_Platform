import pytest
from httpx import AsyncClient
from sqlmodel import select
from app.models import Tier, Workspace, User, Assignment, Question, Submission, SocraticChatState

@pytest.mark.asyncio
async def test_socratic_tutoring_flow(client: AsyncClient, db_session):
    # Setup database resources
    stmt = select(Tier).where(Tier.name == "Basic")
    res = await db_session.execute(stmt)
    tier = res.scalar_one()

    # Admin creates workspace
    admin_res = await client.post(
        "/api/v1/auth/register",
        json={"email": "admin@test.com", "password": "password", "role": "SuperAdmin"}
    )
    admin_login = await client.post("/api/v1/auth/login", data={"username": "admin@test.com", "password": "password"})
    admin_token = admin_login.json()["access_token"]

    work_res = await client.post(
        "/api/v1/workspaces",
        json={"name": "Socratic School", "tier_id": str(tier.id)},
        headers={"Authorization": f"Bearer {admin_token}"}
    )
    workspace_id = work_res.json()["id"]

    # Create Teacher
    await client.post(
        "/api/v1/auth/register",
        json={"email": "teacher@socratic.com", "password": "password", "role": "Teacher", "workspace_id": workspace_id}
    )
    teacher_token = (await client.post("/api/v1/auth/login", data={"username": "teacher@socratic.com", "password": "password"})).json()["access_token"]

    # Teacher creates assignment with a question
    assign_res = await client.post(
        "/api/v1/assignments",
        json={
            "title": "Algebra 101",
            "feedback_mode": "INSTANT_SOCRATIC",
            "ai_rigor": "COACHING",
            "is_published": True,
            "questions": [
                {
                    "question_text": "Solve 3x = 9",
                    "correct_answer": "3",
                    "step_by_step_solution": ["Divide both sides by 3", "x = 3"]
                }
            ]
        },
        headers={"Authorization": f"Bearer {teacher_token}"}
    )
    assert assign_res.status_code == 201
    assignment_id = assign_res.json()["id"]

    # Retrieve question id
    detail_res = await client.get(
        f"/api/v1/assignments/{assignment_id}",
        headers={"Authorization": f"Bearer {teacher_token}"}
    )
    question_id = detail_res.json()["questions"][0]["id"]

    # Create Student
    await client.post(
        "/api/v1/auth/register",
        json={"email": "student@socratic.com", "password": "password", "role": "WorkspaceStudent", "workspace_id": workspace_id}
    )
    student_token = (await client.post("/api/v1/auth/login", data={"username": "student@socratic.com", "password": "password"})).json()["access_token"]

    # Student submits incorrect answer
    sub_res = await client.post(
        f"/api/v1/assignments/{assignment_id}/submit/{question_id}",
        json={"submitted_answer": "4"},
        headers={"Authorization": f"Bearer {student_token}"}
    )
    assert sub_res.status_code == 200
    sub_data = sub_res.json()
    assert sub_data["is_correct"] is False
    assert sub_data["status"] == "Pending"
    submission_id = sub_data["id"]

    # Verify SocraticChatState is created
    chat_state_res = await client.get(
        f"/api/v1/socratic/chat-state/{submission_id}",
        headers={"Authorization": f"Bearer {student_token}"}
    )
    assert chat_state_res.status_code == 200
    chat_state_data = chat_state_res.json()
    assert len(chat_state_data["chat_history"]) == 1
    assert "4" in chat_state_data["chat_history"][0]["content"]

    # Post to chat-stream
    stream_res = await client.post(
        "/api/v1/socratic/chat-stream",
        json={"submission_id": submission_id, "message": "I divided 9 by 2 instead of 3."},
        headers={"Authorization": f"Bearer {student_token}"}
    )
    assert stream_res.status_code == 200
    assert "text/event-stream" in stream_res.headers["content-type"]
    
    # Read streamed body content
    body = stream_res.text
    assert "data: " in body
    assert "Hello!" in body or "I noticed" in body or "equation" in body
