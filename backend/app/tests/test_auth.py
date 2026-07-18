import pytest
from httpx import AsyncClient
from sqlmodel import select
from app.models import User

@pytest.mark.asyncio
async def test_register_user(client: AsyncClient):
    response = await client.post(
        "/api/v1/auth/register",
        json={
            "email": "teacher@school.com",
            "password": "securepassword123",
            "role": "Teacher"
        }
    )
    assert response.status_code == 201
    data = response.json()
    assert data["email"] == "teacher@school.com"
    assert data["role"] == "Teacher"
    assert "id" in data
    assert "hashed_password" not in data

@pytest.mark.asyncio
async def test_register_existing_user_fails(client: AsyncClient):
    # Register once
    await client.post(
        "/api/v1/auth/register",
        json={"email": "dup@school.com", "password": "password", "role": "Teacher"}
    )
    # Register again
    response = await client.post(
        "/api/v1/auth/register",
        json={"email": "dup@school.com", "password": "password", "role": "Teacher"}
    )
    assert response.status_code == 400
    assert response.json()["detail"] == "User with this email already exists."

@pytest.mark.asyncio
async def test_login_and_get_me(client: AsyncClient):
    # Register
    await client.post(
        "/api/v1/auth/register",
        json={"email": "student@school.com", "password": "mypassword", "role": "WorkspaceStudent"}
    )
    
    # Login
    login_response = await client.post(
        "/api/v1/auth/login",
        data={"username": "student@school.com", "password": "mypassword"}
    )
    assert login_response.status_code == 200
    login_data = login_response.json()
    assert "access_token" in login_data
    assert login_data["token_type"] == "bearer"
    
    token = login_data["access_token"]
    
    # Access /me
    me_response = await client.get(
        "/api/v1/auth/me",
        headers={"Authorization": f"Bearer {token}"}
    )
    assert me_response.status_code == 200
    me_data = me_response.json()
    assert me_data["email"] == "student@school.com"
    assert me_data["role"] == "WorkspaceStudent"
