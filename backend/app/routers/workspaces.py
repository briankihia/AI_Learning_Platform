from fastapi import APIRouter, Depends, HTTPException, status
from sqlmodel import select
from sqlmodel.ext.asyncio.session import AsyncSession
from typing import List, Optional
import uuid
from pydantic import BaseModel
from decimal import Decimal

import secrets
import string
from app.database import get_session
from app.models import Workspace, User, Tier, Assignment, Submission, SocraticChatState
from app.schemas import (
    WorkspaceCreate,
    WorkspaceOut,
    TierOut,
    UserOut,
    UserUpdate,
    WorkspaceAnalytics,
    StudentCreditOut,
    UpdateCreditLimit,
    InviteStudentRequest,
    BulkInviteStudentRequest,
    InviteUserRequest,
    InviteResultOut
)
from app.core.dependencies import get_current_user, require_role, get_current_workspace
from app.core.auth import hash_password
from app.services.email import send_welcome_invitation_email

router = APIRouter(prefix="/api/v1/workspaces", tags=["Workspaces"])

class TierCreate(BaseModel):
    name: str
    max_students: int
    monthly_price: Decimal

@router.post("", response_model=WorkspaceOut)
async def create_workspace(
    workspace_in: WorkspaceCreate,
    current_user: User = Depends(require_role(["Teacher", "SuperAdmin"])),
    session: AsyncSession = Depends(get_session)
):
    # Verify tier exists
    tier = await session.get(Tier, workspace_in.tier_id)
    if not tier:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Subscription Tier not found"
        )
        
    db_workspace = Workspace(
        name=workspace_in.name,
        creator_id=current_user.id,
        tier_id=workspace_in.tier_id,
        status="Active"
    )
    session.add(db_workspace)
    await session.commit()
    await session.refresh(db_workspace)
    
    # Update creator's workspace ID if they don't have one
    if current_user.workspace_id is None:
        current_user.workspace_id = db_workspace.id
        session.add(current_user)
        await session.commit()
        await session.refresh(current_user)
        
    return db_workspace

@router.get("", response_model=List[WorkspaceOut])
async def list_workspaces(
    current_user: User = Depends(require_role(["SuperAdmin"])),
    session: AsyncSession = Depends(get_session)
):
    result = await session.execute(select(Workspace))
    return result.scalars().all()

from app.schemas import StudentCreditOut, UpdateCreditLimit

@router.get("/student-credits", response_model=List[StudentCreditOut])
async def get_student_credits(
    current_user: User = Depends(require_role(["Teacher", "SuperAdmin"])),
    workspace: Optional[Workspace] = Depends(get_current_workspace),
    session: AsyncSession = Depends(get_session)
):
    stmt = select(User)
    if current_user.role != "SuperAdmin":
        stmt = stmt.where(User.workspace_id == current_user.workspace_id)
        
    res = await session.execute(stmt)
    users = res.scalars().all()
    
    credit_list = []
    for u in users:
        limit = u.credit_limit_usd or Decimal("10.0000")
        used = u.credit_used_usd or Decimal("0.0000")
        remaining = max(Decimal("0.0000"), limit - used)
        pct = (float(used) / float(limit) * 100.0) if float(limit) > 0 else 0.0
        
        credit_list.append(StudentCreditOut(
            id=u.id,
            email=u.email,
            role=u.role,
            credit_limit_usd=limit,
            credit_used_usd=used,
            remaining_credit_usd=remaining,
            tokens_used=u.tokens_used or 0,
            percentage_used=round(pct, 2)
        ))
    return credit_list


@router.put("/users/{user_id}/credit-limit", response_model=StudentCreditOut)
async def update_student_credit_limit(
    user_id: uuid.UUID,
    credit_update: UpdateCreditLimit,
    current_user: User = Depends(require_role(["Teacher", "SuperAdmin"])),
    session: AsyncSession = Depends(get_session)
):
    target_user = await session.get(User, user_id)
    if not target_user:
        raise HTTPException(status_code=404, detail="User not found")
        
    if current_user.role != "SuperAdmin" and target_user.workspace_id != current_user.workspace_id:
        raise HTTPException(status_code=403, detail="Not authorized to modify user outside your workspace")
        
    target_user.credit_limit_usd = credit_update.credit_limit_usd
    if credit_update.reset_usage:
        target_user.credit_used_usd = Decimal("0.0000")
        target_user.tokens_used = 0
        
    session.add(target_user)
    await session.commit()
    await session.refresh(target_user)
    
    limit = target_user.credit_limit_usd or Decimal("10.0000")
    used = target_user.credit_used_usd or Decimal("0.0000")
    remaining = max(Decimal("0.0000"), limit - used)
    pct = (float(used) / float(limit) * 100.0) if float(limit) > 0 else 0.0
    
    return StudentCreditOut(
        id=target_user.id,
        email=target_user.email,
        role=target_user.role,
        credit_limit_usd=limit,
        credit_used_usd=used,
        remaining_credit_usd=remaining,
        tokens_used=target_user.tokens_used or 0,
        percentage_used=round(pct, 2)
    )


def _generate_temp_password(length: int = 10) -> str:
    alphabet = string.ascii_letters + string.digits + "!@#$"
    return "".join(secrets.choice(alphabet) for _ in range(length))


# Student and User Invitation Endpoints (Automated Resend Email Dispatch)

@router.post("/invite-student", response_model=InviteResultOut)
async def invite_student(
    invite_in: InviteStudentRequest,
    current_user: User = Depends(require_role(["Teacher", "SuperAdmin"])),
    session: AsyncSession = Depends(get_session)
):
    if not current_user.workspace_id and current_user.role != "SuperAdmin":
        raise HTTPException(status_code=400, detail="Teacher must be assigned to a workspace to invite students")
        
    workspace_id = current_user.workspace_id
    email_clean = invite_in.email.strip().lower()
    
    # Get Workspace details
    workspace = await session.get(Workspace, workspace_id) if workspace_id else None
    ws_name = workspace.name if workspace else "Classroom"
    
    # Check if user already exists
    stmt = select(User).where(User.email == email_clean)
    res = await session.execute(stmt)
    existing_user = res.scalar_one_or_none()
    
    if existing_user:
        if existing_user.workspace_id == workspace_id:
            return InviteResultOut(
                id=existing_user.id,
                email=email_clean,
                status="already_exists",
                message="Student is already registered in this workspace."
            )
        else:
            raise HTTPException(
                status_code=400,
                detail=f"An account with email {email_clean} already belongs to another school/workspace."
            )
            
    temp_pass = invite_in.temporary_password.strip() if invite_in.temporary_password else _generate_temp_password()
    
    # Create new student account
    new_student = User(
        email=email_clean,
        hashed_password=hash_password(temp_pass),
        role="WorkspaceStudent",
        workspace_id=workspace_id,
        credit_limit_usd=Decimal("10.0000"),
        credit_used_usd=Decimal("0.0000"),
        tokens_used=0
    )
    session.add(new_student)
    await session.commit()
    await session.refresh(new_student)
    
    # Dispatch transactional welcome email via Resend
    await send_welcome_invitation_email(
        recipient_email=email_clean,
        temporary_password=temp_pass,
        inviter_name=current_user.email,
        workspace_name=ws_name,
        role="Student"
    )
    
    return InviteResultOut(
        id=new_student.id,
        email=email_clean,
        status="created",
        message=f"Student account created and welcome email dispatched to {email_clean}",
        temporary_password=temp_pass
    )


@router.post("/bulk-invite-students", response_model=List[InviteResultOut])
async def bulk_invite_students(
    bulk_in: BulkInviteStudentRequest,
    current_user: User = Depends(require_role(["Teacher", "SuperAdmin"])),
    session: AsyncSession = Depends(get_session)
):
    if not current_user.workspace_id and current_user.role != "SuperAdmin":
        raise HTTPException(status_code=400, detail="Teacher must have an active workspace to invite students")
        
    workspace_id = current_user.workspace_id
    workspace = await session.get(Workspace, workspace_id) if workspace_id else None
    ws_name = workspace.name if workspace else "Classroom"
    
    results = []
    for raw_email in bulk_in.emails:
        email_clean = raw_email.strip().lower()
        if not email_clean or "@" not in email_clean:
            continue
            
        stmt = select(User).where(User.email == email_clean)
        res = await session.execute(stmt)
        existing = res.scalar_one_or_none()
        
        if existing:
            if existing.workspace_id == workspace_id:
                results.append(InviteResultOut(
                    id=existing.id,
                    email=email_clean,
                    status="already_exists",
                    message="Student already in workspace"
                ))
            else:
                results.append(InviteResultOut(
                    id=existing.id,
                    email=email_clean,
                    status="error",
                    message="Account exists in another workspace"
                ))
            continue
            
        temp_pass = _generate_temp_password()
        student = User(
            email=email_clean,
            hashed_password=hash_password(temp_pass),
            role="WorkspaceStudent",
            workspace_id=workspace_id,
            credit_limit_usd=Decimal("10.0000"),
            credit_used_usd=Decimal("0.0000"),
            tokens_used=0
        )
        session.add(student)
        await session.commit()
        await session.refresh(student)
        
        await send_welcome_invitation_email(
            recipient_email=email_clean,
            temporary_password=temp_pass,
            inviter_name=current_user.email,
            workspace_name=ws_name,
            role="Student"
        )
        
        results.append(InviteResultOut(
            id=student.id,
            email=email_clean,
            status="created",
            message="Welcome email sent with login credentials",
            temporary_password=temp_pass
        ))
        
    return results


@router.post("/invite-user", response_model=InviteResultOut)
async def invite_workspace_user(
    invite_in: InviteUserRequest,
    current_user: User = Depends(require_role(["SuperAdmin"])),
    session: AsyncSession = Depends(get_session)
):
    email_clean = invite_in.email.strip().lower()
    workspace = await session.get(Workspace, invite_in.workspace_id)
    if not workspace:
        raise HTTPException(status_code=404, detail="Workspace not found")
        
    stmt = select(User).where(User.email == email_clean)
    res = await session.execute(stmt)
    existing = res.scalar_one_or_none()
    if existing:
        raise HTTPException(status_code=400, detail="User with this email already exists")
        
    temp_pass = invite_in.temporary_password.strip() if invite_in.temporary_password else _generate_temp_password()
    
    new_user = User(
        email=email_clean,
        hashed_password=hash_password(temp_pass),
        role=invite_in.role,
        workspace_id=invite_in.workspace_id,
        credit_limit_usd=Decimal("20.0000") if invite_in.role == "Teacher" else Decimal("10.0000"),
        credit_used_usd=Decimal("0.0000"),
        tokens_used=0
    )
    session.add(new_user)
    await session.commit()
    await session.refresh(new_user)
    
    await send_welcome_invitation_email(
        recipient_email=email_clean,
        temporary_password=temp_pass,
        inviter_name="SuperAdmin",
        workspace_name=workspace.name,
        role=invite_in.role
    )
    
    return InviteResultOut(
        id=new_user.id,
        email=email_clean,
        status="created",
        message=f"{invite_in.role} account created and credentials dispatched via email",
        temporary_password=temp_pass
    )


# Subscription Tiers Endpoints
@router.post("/tiers", response_model=TierOut, status_code=status.HTTP_201_CREATED)
async def create_tier(
    tier_in: TierCreate,
    current_user: User = Depends(require_role(["SuperAdmin"])),
    session: AsyncSession = Depends(get_session)
):
    # Check if tier name exists
    stmt = select(Tier).where(Tier.name == tier_in.name)
    res = await session.execute(stmt)
    if res.scalar_one_or_none():
        raise HTTPException(status_code=400, detail="Tier with this name already exists")
        
    db_tier = Tier(
        name=tier_in.name,
        max_students=tier_in.max_students,
        monthly_price=tier_in.monthly_price
    )
    session.add(db_tier)
    await session.commit()
    await session.refresh(db_tier)
    return db_tier

@router.get("/tiers", response_model=List[TierOut])
async def list_tiers(
    session: AsyncSession = Depends(get_session)
):
    res = await session.execute(select(Tier))
    return res.scalars().all()

@router.get("/public", response_model=List[WorkspaceOut])
async def list_public_workspaces(
    session: AsyncSession = Depends(get_session)
):
    result = await session.execute(select(Workspace).where(Workspace.status == "Active"))
    return result.scalars().all()


# SuperAdmin Management and Analytics Endpoints

@router.get("/analytics", response_model=List[WorkspaceAnalytics])
async def get_workspaces_analytics(
    current_user: User = Depends(require_role(["SuperAdmin"])),
    session: AsyncSession = Depends(get_session)
):
    # Fetch all workspaces
    workspaces = (await session.execute(select(Workspace))).scalars().all()
    
    analytics = []
    for w in workspaces:
        # Get Tier info
        tier = await session.get(Tier, w.tier_id)
        tier_name = tier.name if tier else "Unknown"
        
        # Get Users
        users_res = await session.execute(select(User).where(User.workspace_id == w.id))
        w_users = users_res.scalars().all()
        
        total_users = len(w_users)
        total_teachers = sum(1 for u in w_users if u.role == "Teacher")
        total_students = sum(1 for u in w_users if u.role in ["WorkspaceStudent", "IndividualStudent"])
        
        # Get Assignments
        assignments_res = await session.execute(select(Assignment).where(Assignment.workspace_id == w.id))
        w_assignments = assignments_res.scalars().all()
        total_assignments = len(w_assignments)
        
        # Get Submissions
        submissions_res = await session.execute(select(Submission).where(Submission.workspace_id == w.id))
        w_submissions = submissions_res.scalars().all()
        total_submissions = len(w_submissions)
        
        # Get Correct Submissions
        correct_submissions = sum(1 for s in w_submissions if s.is_correct)
        accuracy_rate = (correct_submissions / total_submissions * 100.0) if total_submissions > 0 else 0.0
        
        # Get Socratic Chat sessions
        chat_states_res = await session.execute(select(SocraticChatState).where(SocraticChatState.workspace_id == w.id))
        w_chat_states = chat_states_res.scalars().all()
        socratic_conversations = len(w_chat_states)
        
        # Get Total messages
        total_chat_messages = 0
        for cs in w_chat_states:
            if cs.chat_history:
                total_chat_messages += len(cs.chat_history)
                
        analytics.append(WorkspaceAnalytics(
            workspace_id=w.id,
            workspace_name=w.name,
            tier_name=tier_name,
            status=w.status,
            total_users=total_users,
            total_teachers=total_teachers,
            total_students=total_students,
            total_assignments=total_assignments,
            total_submissions=total_submissions,
            accuracy_rate=round(accuracy_rate, 2),
            socratic_conversations=socratic_conversations,
            total_chat_messages=total_chat_messages
        ))
    return analytics


@router.get("/{workspace_id}", response_model=WorkspaceOut)
async def get_workspace(
    workspace_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_session)
):
    workspace = await session.get(Workspace, workspace_id)
    if not workspace:
        raise HTTPException(status_code=404, detail="Workspace not found")
    return workspace

@router.put("/{workspace_id}/status", response_model=WorkspaceOut)
async def update_workspace_status(
    workspace_id: uuid.UUID,
    status: str,  # Active, Suspended
    current_user: User = Depends(require_role(["SuperAdmin"])),
    session: AsyncSession = Depends(get_session)
):
    if status not in ["Active", "Suspended"]:
        raise HTTPException(status_code=400, detail="Invalid workspace status")
    workspace = await session.get(Workspace, workspace_id)
    if not workspace:
        raise HTTPException(status_code=404, detail="Workspace not found")
    workspace.status = status
    session.add(workspace)
    await session.commit()
    await session.refresh(workspace)
    return workspace


@router.get("/{workspace_id}/users", response_model=List[UserOut])
async def get_workspace_users(
    workspace_id: uuid.UUID,
    current_user: User = Depends(require_role(["SuperAdmin"])),
    session: AsyncSession = Depends(get_session)
):
    workspace = await session.get(Workspace, workspace_id)
    if not workspace:
        raise HTTPException(status_code=404, detail="Workspace not found")
        
    result = await session.execute(select(User).where(User.workspace_id == workspace_id))
    return result.scalars().all()


@router.put("/{workspace_id}/users/{user_id}", response_model=UserOut)
async def update_workspace_user(
    workspace_id: uuid.UUID,
    user_id: uuid.UUID,
    user_update: UserUpdate,
    current_user: User = Depends(require_role(["SuperAdmin"])),
    session: AsyncSession = Depends(get_session)
):
    workspace = await session.get(Workspace, workspace_id)
    if not workspace:
        raise HTTPException(status_code=404, detail="Workspace not found")
        
    user = await session.get(User, user_id)
    if not user or user.workspace_id != workspace_id:
        raise HTTPException(status_code=404, detail="User not found in this workspace")
        
    if user_update.email is not None:
        # Check if email is already taken by another user
        existing = await session.execute(select(User).where(User.email == user_update.email, User.id != user_id))
        if existing.scalar_one_or_none():
            raise HTTPException(status_code=400, detail="Email is already in use")
        user.email = user_update.email
        
    if user_update.role is not None:
        if user_update.role not in ["SuperAdmin", "Teacher", "WorkspaceStudent", "IndividualStudent"]:
            raise HTTPException(status_code=400, detail="Invalid role")
        user.role = user_update.role
        
    if user_update.password is not None:
        if len(user_update.password) < 6:
            raise HTTPException(status_code=400, detail="Password must be at least 6 characters")
        from app.core.auth import hash_password
        user.hashed_password = hash_password(user_update.password)
        
    session.add(user)
    await session.commit()
    await session.refresh(user)
    return user


@router.delete("/{workspace_id}/users/{user_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_workspace_user(
    workspace_id: uuid.UUID,
    user_id: uuid.UUID,
    current_user: User = Depends(require_role(["SuperAdmin"])),
    session: AsyncSession = Depends(get_session)
):
    workspace = await session.get(Workspace, workspace_id)
    if not workspace:
        raise HTTPException(status_code=404, detail="Workspace not found")
        
    user = await session.get(User, user_id)
    if not user or user.workspace_id != workspace_id:
        raise HTTPException(status_code=404, detail="User not found in this workspace")
        
    await session.delete(user)
    await session.commit()
    return None

