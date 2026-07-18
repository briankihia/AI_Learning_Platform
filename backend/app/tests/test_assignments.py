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
