from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlmodel import select, SQLModel
from app.database import engine, async_session_maker
from app.config import settings
import app.models  # Ensure all models register on SQLModel.metadata
from app.models import Tier
from app.routers import auth_router, workspaces_router, assignments_router, socratic_router

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup actions: auto-create database tables on fresh setup/Supabase
    try:
        async with engine.begin() as conn:
            await conn.run_sync(SQLModel.metadata.create_all)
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

@app.get("/")
async def root():
    return {
        "message": "Welcome to Socratic AI Learning Platform API!",
        "docs_url": "/docs",
        "status": "healthy"
    }
