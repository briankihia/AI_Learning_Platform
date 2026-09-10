from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlmodel import select, SQLModel
from sqlalchemy import text
from app.database import engine, async_session_maker
from app.config import settings
import app.models  # Ensure all models register on SQLModel.metadata
from app.models import Tier
from app.routers import auth_router, workspaces_router, assignments_router, socratic_router, trainer_router

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup actions: auto-create database tables on fresh setup/Supabase
    try:
        async with engine.begin() as conn:
            await conn.run_sync(SQLModel.metadata.create_all)
            # Ensure new columns/tables exist in PostgreSQL / SQLite
            try:
                await conn.execute(text("ALTER TABLE assignments ADD COLUMN IF NOT EXISTS assigned_student_emails JSON;"))
                await conn.execute(text("ALTER TABLE assignments ADD COLUMN IF NOT EXISTS is_remediation BOOLEAN DEFAULT FALSE;"))
                await conn.execute(text("ALTER TABLE assignments ADD COLUMN IF NOT EXISTS remediation_cluster_name VARCHAR;"))
                await conn.execute(text("ALTER TABLE questions ADD COLUMN IF NOT EXISTS is_study_guide_self_check BOOLEAN DEFAULT FALSE;"))
                await conn.execute(text("ALTER TABLE study_guides ADD COLUMN IF NOT EXISTS booster_assignment_id UUID REFERENCES assignments(id) ON DELETE SET NULL;"))
                await conn.execute(text("""
                    CREATE TABLE IF NOT EXISTS learner_profiles (
                        id UUID PRIMARY KEY,
                        user_id UUID NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
                        coaching_persona VARCHAR NOT NULL DEFAULT 'MENTOR',
                        learning_interests JSON,
                        target_goal VARCHAR DEFAULT 'Master Core Curriculum',
                        target_exam_date TIMESTAMP WITH TIME ZONE,
                        current_streak_days INTEGER DEFAULT 1,
                        last_active_date TIMESTAMP WITH TIME ZONE,
                        total_xp INTEGER DEFAULT 0,
                        grit_score INTEGER DEFAULT 100,
                        preferred_pacing VARCHAR DEFAULT 'BALANCED',
                        workspace_id UUID REFERENCES workspaces(id),
                        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
                        updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
                    );
                """))
                await conn.execute(text("""
                    CREATE TABLE IF NOT EXISTS concept_mastery (
                        id UUID PRIMARY KEY,
                        user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                        concept_tag VARCHAR NOT NULL,
                        mastery_score FLOAT DEFAULT 0.5,
                        total_attempts INTEGER DEFAULT 0,
                        correct_count INTEGER DEFAULT 0,
                        stalled_count INTEGER DEFAULT 0,
                        repetition_interval_days INTEGER DEFAULT 1,
                        last_reviewed_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
                        next_review_due TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
                        workspace_id UUID REFERENCES workspaces(id),
                        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
                        updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
                    );
                """))
                await conn.execute(text("""
                    CREATE TABLE IF NOT EXISTS learner_memory_logs (
                        id UUID PRIMARY KEY,
                        user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                        memory_type VARCHAR NOT NULL,
                        summary TEXT NOT NULL,
                        context TEXT,
                        is_active BOOLEAN DEFAULT TRUE,
                        workspace_id UUID REFERENCES workspaces(id),
                        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
                    );
                """))
                await conn.execute(text("""
                    CREATE TABLE IF NOT EXISTS daily_workouts (
                        id UUID PRIMARY KEY,
                        user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                        workout_date VARCHAR NOT NULL,
                        status VARCHAR DEFAULT 'PENDING',
                        warmup_items JSON,
                        core_items JSON,
                        boss_item JSON,
                        warmup_done BOOLEAN DEFAULT FALSE,
                        core_done BOOLEAN DEFAULT FALSE,
                        boss_done BOOLEAN DEFAULT FALSE,
                        xp_earned INTEGER DEFAULT 0,
                        summary_notes TEXT,
                        workspace_id UUID REFERENCES workspaces(id),
                        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
                        completed_at TIMESTAMP WITH TIME ZONE
                    );
                """))
                await conn.execute(text("""
                    CREATE TABLE IF NOT EXISTS teach_ai_sessions (
                        id UUID PRIMARY KEY,
                        user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                        concept_topic VARCHAR NOT NULL,
                        ai_student_persona VARCHAR DEFAULT 'Curious Beginner',
                        prompt_question TEXT NOT NULL,
                        chat_history JSON,
                        mastery_rating INTEGER,
                        clarity_feedback TEXT,
                        is_completed BOOLEAN DEFAULT FALSE,
                        workspace_id UUID REFERENCES workspaces(id),
                        created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
                        updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
                    );
                """))
                print("Trainer models and schema verified/migrated successfully.")
            except Exception as mig_err:
                print(f"Column/table migration check note: {mig_err}")
        print("Database schema synchronized successfully.")
    except Exception as e:
        print(f"Warning: Database table auto-creation failed: {e}")

    # Pre-populate default subscription tiers if none exist
    async with async_session_maker() as session:
        try:
            stmt = select(Tier)
            res = await session.execute(stmt)
            existing_tiers = res.scalars().all()
            if not existing_tiers:
                default_tiers = [
                    Tier(name="Basic", max_students=50, monthly_price=29.99),
                    Tier(name="Pro", max_students=200, monthly_price=79.99),
                    Tier(name="Enterprise", max_students=9999, monthly_price=249.99),
                    Tier(name="Individual", max_students=1, monthly_price=0.0)
                ]
                session.add_all(default_tiers)
                await session.commit()
                print("Default subscription tiers populated successfully.")
        except Exception as e:
            print(f"Skipping tier pre-population check: {e}")
    yield
    # Shutdown actions (if any) go here

from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

app = FastAPI(
    title="Socratic AI Learning Platform API",
    description="Multi-tenant backend supporting school/teacher workspaces, subscription tiers, Socratic tutoring engine streams (SSE), and Structured PDF parser.",
    version="1.0.0",
    lifespan=lifespan
)

@app.exception_handler(RequestValidationError)
async def validation_exception_handler(request, exc):
    print("VALIDATION ERROR DETAILS:", exc.errors())
    return JSONResponse(
        status_code=422,
        content={"detail": exc.errors()}
    )

# CORS configuration
raw_origins = [o.strip().rstrip("/") for o in settings.CORS_ORIGINS.split(",") if o.strip()]
cors_origins = [o for o in raw_origins if o != "*"]
default_local_origins = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:3000",
    "http://127.0.0.1:3000",
    "http://localhost:8005",
    "http://127.0.0.1:8005",
]
for loc in default_local_origins:
    if loc not in cors_origins:
        cors_origins.append(loc)

app.add_middleware(
    CORSMiddleware,
    allow_origins=cors_origins,
    allow_origin_regex=r"https?://.*",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Include routers
app.include_router(auth_router)
app.include_router(workspaces_router)
app.include_router(assignments_router)
app.include_router(socratic_router)
app.include_router(trainer_router)


@app.get("/")
async def root():
    return {
        "message": "Welcome to Socratic AI Learning Platform API!",
        "docs_url": "/docs",
        "status": "healthy"
    }
