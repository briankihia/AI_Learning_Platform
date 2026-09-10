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
async def test_remediation_generation_and_cohort_visibility(client: AsyncClient, db_session):
    # Setup Tier & Workspace
    stmt = select(Tier).where(Tier.name == "Basic")
    res = await db_session.execute(stmt)
    tier = res.scalar_one()

    admin_token = await register_user(client, f"admin_rem_{uuid.uuid4().hex[:6]}@school.org", "SuperAdmin")

    ws_res = await client.post(
        "/api/v1/workspaces",
        json={"name": "Remediation Academy", "tier_id": str(tier.id)},
        headers={"Authorization": f"Bearer {admin_token}"}
    )
    assert ws_res.status_code == 200
    workspace_id = ws_res.json()["id"]

    # Register Teacher & 2 Students
    teacher_token = await register_user(client, f"teacher_rem_{uuid.uuid4().hex[:6]}@school.org", "Teacher", workspace_id)
    student1_email = f"student1_{uuid.uuid4().hex[:6]}@school.org"
    student2_email = f"student2_{uuid.uuid4().hex[:6]}@school.org"
    student1_token = await register_user(client, student1_email, "WorkspaceStudent", workspace_id)
    student2_token = await register_user(client, student2_email, "WorkspaceStudent", workspace_id)

    # 1. Teacher generates targeted remediation assignment for student1 ONLY
    rem_res = await client.post(
        "/api/v1/assignments/remediation/generate",
        json={
            "misconception_name": "Sign Reversal in Linear Equations",
            "root_cause": "Students forgot to change signs when subtracting terms.",
            "context_question": "Solve 2x + 6 = 14",
            "recommended_remediation": "Demonstrate -2(3x - 4) expansion on the board.",
            "target_student_emails": [student1_email],
            "grade_level": "High School"
        },
        headers={"Authorization": f"Bearer {teacher_token}"}
    )
    assert rem_res.status_code == 201
    rem_data = rem_res.json()
    assert rem_data["is_remediation"] is True
    assert rem_data["remediation_cluster_name"] == "Sign Reversal in Linear Equations"
    assert rem_data["assigned_student_emails"] == [student1_email]
    assert len(rem_data["questions"]) == 3

    # 2. Verify Student 1 sees the remediation assignment
    s1_list_res = await client.get(
        "/api/v1/assignments",
        headers={"Authorization": f"Bearer {student1_token}"}
    )
    assert s1_list_res.status_code == 200
    s1_assignments = s1_list_res.json()
    assert any(a["id"] == rem_data["id"] for a in s1_assignments)

    # 3. Verify Student 2 does NOT see the remediation assignment
    s2_list_res = await client.get(
        "/api/v1/assignments",
        headers={"Authorization": f"Bearer {student2_token}"}
    )
    assert s2_list_res.status_code == 200
    s2_assignments = s2_list_res.json()
    assert not any(a["id"] == rem_data["id"] for a in s2_assignments)


@pytest.mark.asyncio
async def test_student_personalized_study_guide_generator(client: AsyncClient, db_session):
    # Setup Tier & Workspace
    stmt = select(Tier).where(Tier.name == "Basic")
    res = await db_session.execute(stmt)
    tier = res.scalar_one()

    admin_token = await register_user(client, f"admin_sg_{uuid.uuid4().hex[:6]}@school.org", "SuperAdmin")

    ws_res = await client.post(
        "/api/v1/workspaces",
        json={"name": "Study Guide Academy", "tier_id": str(tier.id)},
        headers={"Authorization": f"Bearer {admin_token}"}
    )
    assert ws_res.status_code == 200
    workspace_id = ws_res.json()["id"]

    teacher_token = await register_user(client, f"teacher_sg_{uuid.uuid4().hex[:6]}@school.org", "Teacher", workspace_id)
    student_email = f"student_sg_{uuid.uuid4().hex[:6]}@school.org"
    student_token = await register_user(client, student_email, "WorkspaceStudent", workspace_id)

    # Teacher creates assignment
    assign_res = await client.post(
        "/api/v1/assignments",
        json={
            "title": "Quadratics and Factoring",
            "feedback_mode": "INSTANT_SOCRATIC",
            "ai_rigor": "COACHING",
            "is_published": True,
            "questions": [
                {
                    "question_text": "Factor x^2 - 9",
                    "correct_answer": "(x-3)(x+3)",
                    "step_by_step_solution": ["Recognize difference of squares: a^2 - b^2", "(x-3)(x+3)"]
                }
            ]
        },
        headers={"Authorization": f"Bearer {teacher_token}"}
    )
    assert assign_res.status_code == 201
    assign_id = assign_res.json()["id"]

    # Student submits incorrect attempt
    detail_res = await client.get(
        f"/api/v1/assignments/{assign_id}",
        headers={"Authorization": f"Bearer {teacher_token}"}
    )
    question_id = detail_res.json()["questions"][0]["id"]

    sub_res = await client.post(
        f"/api/v1/assignments/{assign_id}/submit/{question_id}",
        json={"submitted_answer": "(x-9)(x+1)"},
        headers={"Authorization": f"Bearer {student_token}"}
    )
    assert sub_res.status_code == 200

    # Student requests personalized study guide (generation & persistence)
    sg_res = await client.post(
        f"/api/v1/assignments/student/study-guide?assignment_id={assign_id}",
        headers={"Authorization": f"Bearer {student_token}"}
    )
    assert sg_res.status_code == 200
    sg_data = sg_res.json()
    assert "id" in sg_data and sg_data["id"] is not None
    guide_id = sg_data["id"]
    assert "title" in sg_data
    assert "summary" in sg_data
    assert "mistakes" in sg_data
    assert len(sg_data["mistakes"]) >= 1
    assert "formula_vault" in sg_data
    assert len(sg_data["formula_vault"]) >= 1
    assert "booster_assignment_id" in sg_data
    booster_id = sg_data["booster_assignment_id"]
    assert booster_id is not None

    # 2. Verify standalone booster assignment was created with self-check questions
    booster_check_res = await client.get(
        f"/api/v1/assignments/{booster_id}",
        headers={"Authorization": f"Bearer {student_token}"}
    )
    assert booster_check_res.status_code == 200
    booster_detail = booster_check_res.json()
    assert len(booster_detail["questions"]) >= 1
    assert any(q.get("is_study_guide_self_check") is True for q in booster_detail["questions"])

    # 3. Verify cache hit when force_refresh is False
    sg_cache_res = await client.post(
        f"/api/v1/assignments/student/study-guide?assignment_id={assign_id}&force_refresh=false",
        headers={"Authorization": f"Bearer {student_token}"}
    )
    assert sg_cache_res.status_code == 200
    assert sg_cache_res.json()["id"] == guide_id

    # 3. Verify listing saved study guides
    list_sg_res = await client.get(
        "/api/v1/assignments/student/study-guides",
        headers={"Authorization": f"Bearer {student_token}"}
    )
    assert list_sg_res.status_code == 200
    saved_list = list_sg_res.json()
    assert len(saved_list) >= 1
    assert any(g["id"] == guide_id for g in saved_list)

    # 4. Verify getting single saved guide
    single_sg_res = await client.get(
        f"/api/v1/assignments/student/study-guides/{guide_id}",
        headers={"Authorization": f"Bearer {student_token}"}
    )
    assert single_sg_res.status_code == 200
    assert single_sg_res.json()["id"] == guide_id

    # 5. Verify deleting saved guide
    del_sg_res = await client.delete(
        f"/api/v1/assignments/student/study-guides/{guide_id}",
        headers={"Authorization": f"Bearer {student_token}"}
    )
    assert del_sg_res.status_code == 200
