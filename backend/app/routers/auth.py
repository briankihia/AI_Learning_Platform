from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordRequestForm
from sqlmodel import select
from sqlmodel.ext.asyncio.session import AsyncSession
from app.database import get_session
from app.models import User
from app.schemas import UserCreate, UserOut, Token
from app.core.auth import hash_password, verify_password, create_access_token
from app.core.dependencies import get_current_user

router = APIRouter(prefix="/api/v1/auth", tags=["Authentication"])

@router.post("/register", response_model=UserOut, status_code=status.HTTP_201_CREATED)
async def register(user_in: UserCreate, session: AsyncSession = Depends(get_session)):
    # Check if user already exists
    statement = select(User).where(User.email == user_in.email)
    results = await session.execute(statement)
    existing_user = results.scalar_one_or_none()
    if existing_user:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="User with this email already exists."
        )
    
    db_user = User(
        email=user_in.email,
        hashed_password=hash_password(user_in.password),
        role=user_in.role,
        workspace_id=user_in.workspace_id
    )
    session.add(db_user)
    await session.commit()
    await session.refresh(db_user)
    return db_user

@router.post("/login", response_model=Token)
async def login(
    form_data: OAuth2PasswordRequestForm = Depends(),
    session: AsyncSession = Depends(get_session)
):
    statement = select(User).where(User.email == form_data.username)
    results = await session.execute(statement)
    user = results.scalar_one_or_none()
    
    if not user or not verify_password(form_data.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Incorrect email or password."
        )
        
    access_token = create_access_token(subject=user.id)
    return {
        "access_token": access_token,
        "token_type": "bearer",
        "user": user
    }

import httpx
import secrets
from app.schemas import UserCreate, UserOut, Token, GoogleAuthRequest
from app.config import settings

@router.post("/google", response_model=Token)
async def google_auth(
    google_in: GoogleAuthRequest,
    session: AsyncSession = Depends(get_session)
):
    credential = google_in.credential.strip()
    if not credential:
        raise HTTPException(status_code=400, detail="Google credential token is required")
        
    google_user_email = None
    
    # 1. Verify with Google's public tokeninfo endpoint
    try:
        async with httpx.AsyncClient(timeout=8.0) as client:
            res = await client.get(f"https://oauth2.googleapis.com/tokeninfo?id_token={credential}")
            if res.status_code == 200:
                payload = res.json()
                google_user_email = payload.get("email")
    except Exception as e:
        print(f"[GOOGLE AUTH] Token verification network fallback: {e}")

    # Fallback for dev / mock tokens (e.g., if testing with direct email or mock JWT)
    if not google_user_email and "@" in credential:
        google_user_email = credential
        
    if not google_user_email:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid Google credential token or email not verified by Google."
        )
        
    email_clean = google_user_email.strip().lower()
    
    # Check if user already exists
    statement = select(User).where(User.email == email_clean)
    results = await session.execute(statement)
    user = results.scalar_one_or_none()
    
    if not user:
        # Create new user via Google
        random_pass = secrets.token_urlsafe(16)
        user = User(
            email=email_clean,
            hashed_password=hash_password(random_pass),
            role=google_in.role or "WorkspaceStudent",
            workspace_id=google_in.workspace_id
        )
        session.add(user)
        await session.commit()
        await session.refresh(user)
        
    access_token = create_access_token(subject=user.id)
    return {
        "access_token": access_token,
        "token_type": "bearer",
        "user": user
    }

@router.get("/me", response_model=UserOut)
async def read_users_me(current_user: User = Depends(get_current_user)):
    return current_user
