import pytest
import uuid
from httpx import AsyncClient
from sqlmodel import select
from sqlmodel.ext.asyncio.session import AsyncSession
from app.models import User, Workspace, Tier

@pytest.mark.asyncio
async def test_google_auth_flow(client: AsyncClient, db_session: AsyncSession):
    # 1. Google sign-in for new user
    google_email = f"google_user_{uuid.uuid4().hex[:6]}@gmail.com"
    res = await client.post(
        "/api/v1/auth/google",
        json={
            "credential": google_email,
            "role": "WorkspaceStudent"
        }
    )
    assert res.status_code == 200
    data = res.json()
    assert "access_token" in data
    assert data["user"]["email"] == google_email
    assert data["user"]["role"] == "WorkspaceStudent"

    # 2. Subsequent Google sign-in with same account logs in existing user
    res2 = await client.post(
        "/api/v1/auth/google",
        json={
            "credential": google_email,
            "role": "WorkspaceStudent"
        }
    )
    assert res2.status_code == 200
    data2 = res2.json()
    assert data2["user"]["id"] == data["user"]["id"]


@pytest.mark.asyncio
async def test_teacher_student_invitations(client: AsyncClient, db_session: AsyncSession):
    # Setup SuperAdmin & Tier
    admin_email = f"admin_{uuid.uuid4().hex[:6]}@school.org"
    await client.post(
        "/api/v1/auth/register",
        json={"email": admin_email, "password": "password123", "role": "SuperAdmin"}
    )
    login_res = await client.post(
        "/api/v1/auth/login",
        data={"username": admin_email, "password": "password123"}
    )
    admin_token = login_res.json()["access_token"]

    tier_res = await client.post(
        "/api/v1/workspaces/tiers",
        json={"name": f"Tier_{uuid.uuid4().hex[:4]}", "max_students": 50, "monthly_price": 29.99},
        headers={"Authorization": f"Bearer {admin_token}"}
    )
    tier_id = tier_res.json()["id"]

    # Teacher registers and creates workspace
    teacher_email = f"teacher_{uuid.uuid4().hex[:6]}@school.org"
    await client.post(
        "/api/v1/auth/register",
        json={"email": teacher_email, "password": "password123", "role": "Teacher"}
    )
    t_login = await client.post(
        "/api/v1/auth/login",
        data={"username": teacher_email, "password": "password123"}
    )
    teacher_token = t_login.json()["access_token"]

    ws_res = await client.post(
        "/api/v1/workspaces",
        json={"name": "Science Academy 101", "tier_id": tier_id},
        headers={"Authorization": f"Bearer {teacher_token}"}
    )
    workspace_id = ws_res.json()["id"]

    # Teacher invites single student
    student_email = f"student_{uuid.uuid4().hex[:6]}@school.org"
    invite_res = await client.post(
        "/api/v1/workspaces/invite-student",
        json={"email": student_email, "temporary_password": "TempPass123!"},
        headers={"Authorization": f"Bearer {teacher_token}"}
    )
    assert invite_res.status_code == 200
    invite_data = invite_res.json()
    assert invite_data["status"] == "created"
    assert invite_data["email"] == student_email
    assert invite_data["temporary_password"] == "TempPass123!"

    # Student logs in with generated temporary credentials
    stud_login = await client.post(
        "/api/v1/auth/login",
        data={"username": student_email, "password": "TempPass123!"}
    )
    assert stud_login.status_code == 200
    assert stud_login.json()["user"]["workspace_id"] == workspace_id
    assert stud_login.json()["user"]["role"] == "WorkspaceStudent"

    # Teacher bulk invites students
    bulk_emails = [
        f"bulk1_{uuid.uuid4().hex[:6]}@school.org",
        f"bulk2_{uuid.uuid4().hex[:6]}@school.org"
    ]
    bulk_res = await client.post(
        "/api/v1/workspaces/bulk-invite-students",
        json={"emails": bulk_emails},
        headers={"Authorization": f"Bearer {teacher_token}"}
    )
    assert bulk_res.status_code == 200
    bulk_data = bulk_res.json()
    assert len(bulk_data) == 2
    for item in bulk_data:
        assert item["status"] == "created"
        assert item["temporary_password"] is not None

    # SuperAdmin invites new Teacher
    new_teacher_email = f"new_teacher_{uuid.uuid4().hex[:6]}@school.org"
    sa_invite = await client.post(
        "/api/v1/workspaces/invite-user",
        json={
            "email": new_teacher_email,
            "role": "Teacher",
            "workspace_id": workspace_id,
            "temporary_password": "SuperTeacher#99"
        },
        headers={"Authorization": f"Bearer {admin_token}"}
    )
    assert sa_invite.status_code == 200
    sa_data = sa_invite.json()
    assert sa_data["status"] == "created"
    assert sa_data["email"] == new_teacher_email
