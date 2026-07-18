from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlmodel import select
from app.database import engine, async_session_maker
from app.models import Tier
from app.routers import auth_router, workspaces_router, assignments_router, socratic_router

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup actions: pre-populate default subscription tiers if none exist
    async with async_session_maker() as session:
        try:
            # We check if Tiers table exists before selecting to avoid database errors
            # during migrations or fresh setups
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
            # Table might not exist yet if migrations haven't run
            print(f"Skipping tier pre-population during startup check (database tables might not exist yet): {e}")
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

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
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
