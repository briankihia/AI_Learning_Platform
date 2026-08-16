import uuid
from contextvars import ContextVar
from typing import AsyncGenerator
from sqlalchemy.ext.asyncio import create_async_engine
from sqlalchemy.orm import sessionmaker, with_loader_criteria
from sqlalchemy.event import listen
from sqlmodel.ext.asyncio.session import AsyncSession
from sqlmodel import SQLModel, Field
from app.config import settings

# Thread-safe ContextVar to hold current tenant's workspace ID
current_workspace_id: ContextVar[uuid.UUID | None] = ContextVar("current_workspace_id", default=None)

# Sanitize database URL for SQLAlchemy asyncpg driver (e.g., Render/Supabase default postgres:// or postgresql://)
db_url = settings.DATABASE_URL
if db_url.startswith("postgres://"):
    db_url = db_url.replace("postgres://", "postgresql+asyncpg://", 1)
elif db_url.startswith("postgresql://") and not db_url.startswith("postgresql+asyncpg://"):
    db_url = db_url.replace("postgresql://", "postgresql+asyncpg://", 1)

# Database Engine (async)
connect_args = {}
if db_url.startswith("sqlite"):
    connect_args["check_same_thread"] = False
else:
    # Disable statement caching for asyncpg to support PgBouncer / Supabase connection poolers
    connect_args["statement_cache_size"] = 0

engine = create_async_engine(db_url, connect_args=connect_args, echo=False, future=True)

# Session Factory
async_session_maker = sessionmaker(
    bind=engine, class_=AsyncSession, expire_on_commit=False
)

# Mixin/Base class for workspace-level models
class HasWorkspace:
    workspace_id = None


# SQLAlchemy event listener for logical tenant filtration
from sqlalchemy.orm import Session
from sqlalchemy import event

@event.listens_for(Session, "do_orm_execute")
def _do_orm_execute(orm_execute_state):
    """
    Enforce tenant separation by automatically appending a WHERE clause filtering by workspace_id.
    This applies to all SELECT ORM queries on classes inheriting from HasWorkspace,
    unless the current workspace ID context is None (e.g. for SuperAdmin operations or background tasks).
    """
    w_id = current_workspace_id.get()
    if w_id is not None:
        if orm_execute_state.is_select:
            orm_execute_state.statement = orm_execute_state.statement.options(
                with_loader_criteria(
                    HasWorkspace,
                    lambda cls: cls.workspace_id == w_id,
                    include_aliases=True,
                    propagate_to_loaders=True
                )
            )

async def get_session() -> AsyncGenerator[AsyncSession, None]:
    async with async_session_maker() as session:
        yield session
