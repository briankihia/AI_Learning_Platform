from app.routers.auth import router as auth_router
from app.routers.workspaces import router as workspaces_router
from app.routers.assignments import router as assignments_router
from app.routers.socratic import router as socratic_router
from app.routers.trainer import router as trainer_router

__all__ = [
    "auth_router",
    "workspaces_router",
    "assignments_router",
    "socratic_router",
    "trainer_router",
]

