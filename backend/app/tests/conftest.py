import asyncio
import pytest
from typing import AsyncGenerator
from httpx import AsyncClient
from sqlalchemy.ext.asyncio import create_async_engine
from sqlalchemy.orm import sessionmaker
from sqlmodel import SQLModel, select
from sqlmodel.ext.asyncio.session import AsyncSession

from app.main import app
from app.database import get_session, current_workspace_id
from app.config import settings
from app.models import Tier, User, Workspace

settings.GEMINI_API_KEY = "mock-key-for-testing"
settings.OPENAI_API_KEY = "mock-key-for-testing"
settings.AI_PROVIDER = "mock"


# Use in-memory SQLite for asynchronous testing
TEST_DB_URL = "sqlite+aiosqlite:///:memory:"

test_engine = create_async_engine(
    TEST_DB_URL,
    connect_args={"check_same_thread": False}
)

test_async_session_maker = sessionmaker(
    bind=test_engine, class_=AsyncSession, expire_on_commit=False
)

# Overrides event loop to have session scope
@pytest.fixture(scope="session")
def event_loop():
    policy = asyncio.get_event_loop_policy()
    loop = policy.new_event_loop()
    yield loop
    loop.close()

@pytest.fixture(autouse=True)
async def setup_db():
    # Setup tables
    async with test_engine.begin() as conn:
        await conn.run_sync(SQLModel.metadata.create_all)
        
    # Pre-populate default subscription tiers
    async with test_async_session_maker() as session:
        tiers = [
            Tier(name="Basic", max_students=50, monthly_price=29.99),
            Tier(name="Pro", max_students=200, monthly_price=79.99),
            Tier(name="Enterprise", max_students=9999, monthly_price=249.99),
            Tier(name="Individual", max_students=1, monthly_price=0.0)
        ]
        session.add_all(tiers)
        await session.commit()
        
    yield
    
    # Tear down tables
    async with test_engine.begin() as conn:
        await conn.run_sync(SQLModel.metadata.drop_all)

# Database session fixture for test logic
@pytest.fixture
async def db_session() -> AsyncGenerator[AsyncSession, None]:
    async with test_async_session_maker() as session:
        yield session

# FastAPI dependency override
async def override_get_session() -> AsyncGenerator[AsyncSession, None]:
    async with test_async_session_maker() as session:
        yield session

app.dependency_overrides[get_session] = override_get_session

from httpx import ASGITransport

@pytest.fixture
async def client() -> AsyncGenerator[AsyncClient, None]:
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as ac:
        yield ac
