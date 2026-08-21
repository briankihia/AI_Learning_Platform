import pytest
from httpx import AsyncClient
from sqlmodel import select
from app.models import Tier, Workspace, User, Assignment, Question, Submission, SocraticChatState

async def create_test_user(client: AsyncClient, email: str, role: str) -> str:
    res = await client.post(
        "/api/v1/auth/register",
        json={"email": email, "password": "password123", "role": role}
    )
    assert res.status_code == 201
    
    login_res = await client.post(
        "/api/v1/auth/login",
        data={"username": email, "password": "password123"}
    )
    assert login_res.status_code == 200
    return login_res.json()["access_token"]

@pytest.mark.asyncio
async def test_multitenancy_isolation(client: AsyncClient, db_session):
    # Setup Tiers
    stmt = select(Tier).where(Tier.name == "Basic")
    res = await db_session.execute(stmt)
    tier = res.scalar_one()

    # Create SuperAdmin to create workspaces
    admin_token = await create_test_user(client, "admin@system.com", "SuperAdmin")

    # Create Workspace A
    res_w1 = await client.post(
        "/api/v1/workspaces",
        json={"name": "School A", "tier_id": str(tier.id)},
        headers={"Authorization": f"Bearer {admin_token}"}
    )
    assert res_w1.status_code == 200
    w1_id = res_w1.json()["id"]

    # Create Workspace B
    res_w2 = await client.post(
        "/api/v1/workspaces",
        json={"name": "School B", "tier_id": str(tier.id)},
        headers={"Authorization": f"Bearer {admin_token}"}
    )
    assert res_w2.status_code == 200
    w2_id = res_w2.json()["id"]

    # Create Teacher A and register to Workspace A
    res_t1 = await client.post(
        "/api/v1/auth/register",
        json={"email": "teacherA@school.com", "password": "password123", "role": "Teacher", "workspace_id": w1_id}
    )
    assert res_t1.status_code == 201
    t1_token = (await client.post("/api/v1/auth/login", data={"username": "teacherA@school.com", "password": "password123"})).json()["access_token"]

    # Create Teacher B and register to Workspace B
    res_t2 = await client.post(
        "/api/v1/auth/register",
        json={"email": "teacherB@school.com", "password": "password123", "role": "Teacher", "workspace_id": w2_id}
    )
    assert res_t2.status_code == 201
    t2_token = (await client.post("/api/v1/auth/login", data={"username": "teacherB@school.com", "password": "password123"})).json()["access_token"]

    # Teacher A creates Assignment A
    res_a1 = await client.post(
        "/api/v1/assignments",
        json={
            "title": "Assignment for School A",
            "feedback_mode": "INSTANT_SOCRATIC",
            "ai_rigor": "COACHING",
            "is_published": True,
            "questions": [
                {
                    "question_text": "What is 2 + 2?",
                    "correct_answer": "4",
                    "step_by_step_solution": ["Start with 2", "Add 2 more to get 4"]
                }
            ]
        },
        headers={"Authorization": f"Bearer {t1_token}"}
    )
    assert res_a1.status_code == 201
    
    # Teacher B creates Assignment B
    res_a2 = await client.post(
        "/api/v1/assignments",
        json={
            "title": "Assignment for School B",
            "feedback_mode": "INSTANT_SOCRATIC",
            "ai_rigor": "COACHING",
            "is_published": True,
            "questions": [
                {
                    "question_text": "What is 3 + 3?",
                    "correct_answer": "6",
                    "step_by_step_solution": ["Start with 3", "Add 3 more to get 6"]
                }
            ]
        },
        headers={"Authorization": f"Bearer {t2_token}"}
    )
    assert res_a2.status_code == 201

    # Verify Teacher A ONLY lists Assignment A
    list_a1 = await client.get("/api/v1/assignments", headers={"Authorization": f"Bearer {t1_token}"})
    assert list_a1.status_code == 200
    items_a1 = list_a1.json()
    assert len(items_a1) == 1
    assert items_a1[0]["title"] == "Assignment for School A"

    # Verify Teacher B ONLY lists Assignment B
    list_a2 = await client.get("/api/v1/assignments", headers={"Authorization": f"Bearer {t2_token}"})
    assert list_a2.status_code == 200
    items_a2 = list_a2.json()
    assert len(items_a2) == 1
    assert items_a2[0]["title"] == "Assignment for School B"

@pytest.mark.asyncio
async def test_teacher_dashboard_analytics_and_locking(client: AsyncClient, db_session):
    stmt = select(Tier).where(Tier.name == "Basic")
    res = await db_session.execute(stmt)
    tier = res.scalar_one()

    # Create SuperAdmin
    admin_token = await create_test_user(client, "admin2@system.com", "SuperAdmin")

    # Create Workspace
    res_w = await client.post(
        "/api/v1/workspaces",
        json={"name": "Analytics School", "tier_id": str(tier.id)},
        headers={"Authorization": f"Bearer {admin_token}"}
    )
    w_id = res_w.json()["id"]

    # Register Teacher
    res_t = await client.post(
        "/api/v1/auth/register",
        json={"email": "teach@school.com", "password": "password123", "role": "Teacher", "workspace_id": w_id}
    )
    t_token = (await client.post("/api/v1/auth/login", data={"username": "teach@school.com", "password": "password123"})).json()["access_token"]

    # Register Student
    res_s = await client.post(
        "/api/v1/auth/register",
        json={"email": "stud@school.com", "password": "password123", "role": "WorkspaceStudent", "workspace_id": w_id}
    )
    s_token = (await client.post("/api/v1/auth/login", data={"username": "stud@school.com", "password": "password123"})).json()["access_token"]

    # Create Assignment with 2 questions
    res_a = await client.post(
        "/api/v1/assignments",
        json={
            "title": "Math assignment",
            "feedback_mode": "INSTANT_SOCRATIC",
            "ai_rigor": "COACHING",
            "is_published": True,
            "questions": [
                {
                    "question_text": "What is 10/2?",
                    "correct_answer": "5",
                    "step_by_step_solution": ["Divide 10 by 2 to get 5"]
                },
                {
                    "question_text": "What is 5*5?",
                    "correct_answer": "25",
                    "step_by_step_solution": ["Multiply 5 by 5 to get 25"]
                }
            ]
        },
        headers={"Authorization": f"Bearer {t_token}"}
    )
    assert res_a.status_code == 201
    a_id = res_a.json()["id"]

    # Fetch assignment detail to get question IDs
    res_det_init = await client.get(
        f"/api/v1/assignments/{a_id}",
        headers={"Authorization": f"Bearer {s_token}"}
    )
    assert res_det_init.status_code == 200
    a_data = res_det_init.json()
    q1_id = a_data["questions"][0]["id"]

    # Submit WRONG answer for Q1
    res_sub1 = await client.post(
        f"/api/v1/assignments/{a_id}/submit/{q1_id}",
        json={"submitted_answer": "6"},
        headers={"Authorization": f"Bearer {s_token}"}
    )
    assert res_sub1.status_code == 200
    assert res_sub1.json()["is_correct"] is False

    # Submit duplicate attempt for Q1 -> Expect 400 Bad Request
    res_sub_dup = await client.post(
        f"/api/v1/assignments/{a_id}/submit/{q1_id}",
        json={"submitted_answer": "5"},
        headers={"Authorization": f"Bearer {s_token}"}
    )
    assert res_sub_dup.status_code == 400

    # Get student's assignment view -> should load detail with submissions list
    res_det = await client.get(
        f"/api/v1/assignments/{a_id}",
        headers={"Authorization": f"Bearer {s_token}"}
    )
    assert res_det.status_code == 200
    det_data = res_det.json()
    assert len(det_data["submissions"]) == 1
    assert det_data["submissions"][0]["submitted_answer"] == "6"

    # Fetch teacher dashboard analytics
    res_anal = await client.get(
        "/api/v1/assignments/teacher/dashboard-analytics",
        headers={"Authorization": f"Bearer {t_token}"}
    )
    assert res_anal.status_code == 200
    anal_data = res_anal.json()
    
    # Verify student progress metrics
    assert len(anal_data["student_progress"]) == 1
    stud_p = anal_data["student_progress"][0]
    assert stud_p["student_email"] == "stud@school.com"
    assert stud_p["total_questions"] == 2
    assert stud_p["submitted_questions"] == 1
    assert stud_p["correct_questions"] == 0
    assert stud_p["progress_percentage"] == 50.0
    assert stud_p["accuracy_percentage"] == 0.0

    # Verify most failed list
    assert len(anal_data["most_failed_questions"]) == 1
    assert anal_data["most_failed_questions"][0]["question_id"] == q1_id
    assert anal_data["most_failed_questions"][0]["fail_count"] == 1


@pytest.mark.asyncio
async def test_ai_assignment_generation(client: AsyncClient):
    teacher_token = await create_test_user(client, "aigenerator_teacher@school.com", "Teacher")

    # Generate assignment via AI prompt
    res = await client.post(
        "/api/v1/assignments/generate",
        json={
            "topic": "Quadratic Equations",
            "title": "Quadratic Factoring Practice",
            "grade_level": "High School",
            "difficulty": "Medium",
            "num_questions": 3,
            "feedback_mode": "INSTANT_SOCRATIC",
            "ai_rigor": "COACHING",
            "question_type": "AUTO"
        },
        headers={"Authorization": f"Bearer {teacher_token}"}
    )

    assert res.status_code == 201
    data = res.json()
    assert data["title"] == "Quadratic Factoring Practice"
    assert len(data["questions"]) == 3
    for q in data["questions"]:
        assert q["question_text"] != ""
        assert q["correct_answer"] != ""
        assert len(q["step_by_step_solution"]) >= 1

