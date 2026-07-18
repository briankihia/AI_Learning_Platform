import uuid
from typing import List, Optional
from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from sqlmodel.ext.asyncio.session import AsyncSession

from app.database import get_session, current_workspace_id
from app.models import User, Workspace
from app.core.auth import decode_access_token

reusable_oauth2 = OAuth2PasswordBearer(tokenUrl="/api/v1/auth/login")

async def get_current_user(
    token: str = Depends(reusable_oauth2),
    session: AsyncSession = Depends(get_session)
) -> User:
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )
    
    user_id_str = decode_access_token(token)
    if user_id_str is None:
        raise credentials_exception
    
    try:
        user_id = uuid.UUID(user_id_str)
    except ValueError:
        raise credentials_exception
        
    user = await session.get(User, user_id)
    if user is None:
        raise credentials_exception
        
    return user

class RoleChecker:
    def __init__(self, allowed_roles: List[str]):
        self.allowed_roles = allowed_roles

    def __call__(self, current_user: User = Depends(get_current_user)) -> User:
        if current_user.role not in self.allowed_roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Role '{current_user.role}' does not have permission to access this resource",
            )
        return current_user

def require_role(allowed_roles: List[str]):
    return RoleChecker(allowed_roles)

async def get_current_workspace(
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session)
) -> Optional[Workspace]:
    """
    Dependency to fetch current user's workspace, verify it's active,
    and set the global contextvar workspace_id for query filtration.
    """
    if current_user.workspace_id is None:
        if current_user.role in ["Teacher", "WorkspaceStudent"]:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="User does not belong to a workspace"
            )
        # IndividualStudent or SuperAdmin might have no workspace
        yield None
        return

    workspace = await session.get(Workspace, current_user.workspace_id)
    if not workspace:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Workspace not found"
        )
    if workspace.status == "Suspended":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Workspace is suspended"
        )

    # Set the contextvar tenant ID for the duration of this request
    token = current_workspace_id.set(workspace.id)
    try:
        yield workspace
    finally:
        # Reset the contextvar back to None or previous value
        current_workspace_id.reset(token)
