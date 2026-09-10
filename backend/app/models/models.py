from typing import List, Optional, Dict, Any
from datetime import datetime, timezone
import uuid
from decimal import Decimal
from sqlmodel import SQLModel, Field, Relationship, Column, JSON
from app.database import HasWorkspace

# 1. Tiers
class Tier(SQLModel, table=True):
    __tablename__ = "tiers"
    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    name: str = Field(index=True, unique=True)  # Basic, Pro, Enterprise
    max_students: int = Field(default=50)
    monthly_price: Decimal = Field(default=0.0, max_digits=10, decimal_places=2)

    workspaces: List["Workspace"] = Relationship(back_populates="tier")

# 2. Workspaces
class Workspace(SQLModel, table=True):
    __tablename__ = "workspaces"
    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    name: str = Field(index=True)
    creator_id: Optional[uuid.UUID] = Field(default=None, foreign_key="users.id", nullable=True)
    tier_id: uuid.UUID = Field(foreign_key="tiers.id")
    status: str = Field(default="Active")  # Active, Suspended

    tier: Tier = Relationship(back_populates="workspaces")
    users: List["User"] = Relationship(
        back_populates="workspace",
        sa_relationship_kwargs={"primaryjoin": "Workspace.id == User.workspace_id"}
    )
    assignments: List["Assignment"] = Relationship(back_populates="workspace")

# 3. Users
class User(SQLModel, table=True):
    __tablename__ = "users"
    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    email: str = Field(unique=True, index=True)
    hashed_password: str
    role: str = Field(default="WorkspaceStudent")  # SuperAdmin, Teacher, WorkspaceStudent, IndividualStudent
    workspace_id: Optional[uuid.UUID] = Field(default=None, foreign_key="workspaces.id", nullable=True)

    # API Credit & Token Tracking
    credit_limit_usd: Decimal = Field(default=Decimal("10.0000"), max_digits=10, decimal_places=4)
    credit_used_usd: Decimal = Field(default=Decimal("0.0000"), max_digits=10, decimal_places=4)
    tokens_used: int = Field(default=0)

    workspace: Optional[Workspace] = Relationship(
        back_populates="users",
        sa_relationship_kwargs={"primaryjoin": "User.workspace_id == Workspace.id"}
    )
    created_assignments: List["Assignment"] = Relationship(back_populates="creator")
    submissions: List["Submission"] = Relationship(back_populates="student")

# 4. Assignments
class Assignment(HasWorkspace, SQLModel, table=True):
    __tablename__ = "assignments"
    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    title: str = Field(index=True)
    workspace_id: uuid.UUID = Field(foreign_key="workspaces.id", index=True)
    creator_id: uuid.UUID = Field(foreign_key="users.id")
    feedback_mode: str = Field(default="INSTANT_SOCRATIC")  # INSTANT_SOCRATIC, EXAM_MODE
    ai_rigor: str = Field(default="COACHING")  # STRICT, COACHING, LENIENT
    is_published: bool = Field(default=False)
    assigned_student_emails: Optional[List[str]] = Field(default=None, sa_column=Column(JSON))
    is_remediation: bool = Field(default=False)
    remediation_cluster_name: Optional[str] = Field(default=None)

    workspace: Workspace = Relationship(back_populates="assignments")
    creator: User = Relationship(back_populates="created_assignments")
    questions: List["Question"] = Relationship(back_populates="assignment")

# 5. Questions
class Question(SQLModel, table=True):
    __tablename__ = "questions"
    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    assignment_id: uuid.UUID = Field(foreign_key="assignments.id", ondelete="CASCADE")
    question_text: str
    correct_answer: str
    step_by_step_solution: List[str] = Field(sa_column=Column(JSON))  # List of steps
    is_study_guide_self_check: bool = Field(default=False)

    assignment: Assignment = Relationship(back_populates="questions")
    submissions: List["Submission"] = Relationship(back_populates="question")

class Submission(HasWorkspace, SQLModel, table=True):
    __tablename__ = "submissions"

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    question_id: uuid.UUID = Field(foreign_key="questions.id", ondelete="CASCADE")
    student_id: uuid.UUID = Field(foreign_key="users.id", ondelete="CASCADE")
    submitted_answer: str
    is_correct: bool = Field(default=False)
    status: str = Field(default="Pending")  # Pending, Completed
    workspace_id: Optional[uuid.UUID] = Field(default=None, foreign_key="workspaces.id", nullable=True)

    question: Question = Relationship(back_populates="submissions")
    student: User = Relationship(back_populates="submissions")
    chat_state: Optional["SocraticChatState"] = Relationship(back_populates="submission")

class SocraticChatState(HasWorkspace, SQLModel, table=True):
    __tablename__ = "socratic_chat_states"

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    submission_id: uuid.UUID = Field(foreign_key="submissions.id", ondelete="CASCADE", unique=True)
    chat_history: List[Dict[str, Any]] = Field(sa_column=Column(JSON))  # List of {"role": "...", "content": "..."}
    active_step_index: int = Field(default=0)
    workspace_id: Optional[uuid.UUID] = Field(default=None, foreign_key="workspaces.id", nullable=True)

    submission: Submission = Relationship(back_populates="chat_state")

class StudyGuide(HasWorkspace, SQLModel, table=True):
    __tablename__ = "study_guides"

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    student_id: uuid.UUID = Field(foreign_key="users.id", ondelete="CASCADE", index=True)
    assignment_id: Optional[uuid.UUID] = Field(default=None, foreign_key="assignments.id", ondelete="SET NULL", nullable=True)
    booster_assignment_id: Optional[uuid.UUID] = Field(default=None, foreign_key="assignments.id", ondelete="SET NULL", nullable=True)
    title: str = Field(index=True)
    content: Dict[str, Any] = Field(sa_column=Column(JSON))
    workspace_id: Optional[uuid.UUID] = Field(default=None, foreign_key="workspaces.id", nullable=True)
    created_at: datetime = Field(default_factory=datetime.utcnow)
    updated_at: datetime = Field(default_factory=datetime.utcnow)

    student: Optional[User] = Relationship()
    assignment: Optional[Assignment] = Relationship(sa_relationship_kwargs={"foreign_keys": "[StudyGuide.assignment_id]"})


# 7. Learner Personal Trainer Models

class LearnerProfile(HasWorkspace, SQLModel, table=True):
    __tablename__ = "learner_profiles"

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    user_id: uuid.UUID = Field(foreign_key="users.id", ondelete="CASCADE", unique=True, index=True)
    coaching_persona: str = Field(default="MENTOR")  # MENTOR, COACH, STORYTELLER, PATIENT_GUIDE
    learning_interests: List[str] = Field(default_factory=lambda: ["Science", "Real-world Applications"], sa_column=Column(JSON))
    target_goal: Optional[str] = Field(default="Master Core Curriculum", nullable=True)
    target_exam_date: Optional[datetime] = Field(default=None, nullable=True)
    current_streak_days: int = Field(default=1)
    last_active_date: Optional[datetime] = Field(default_factory=datetime.utcnow)
    total_xp: int = Field(default=0)
    grit_score: int = Field(default=100)  # Calculated resilience rating based on working through stalled questions
    preferred_pacing: str = Field(default="BALANCED")  # FAST, BALANCED, THOROUGH
    workspace_id: Optional[uuid.UUID] = Field(default=None, foreign_key="workspaces.id", nullable=True)
    created_at: datetime = Field(default_factory=datetime.utcnow)
    updated_at: datetime = Field(default_factory=datetime.utcnow)

    user: Optional[User] = Relationship()


class ConceptMastery(HasWorkspace, SQLModel, table=True):
    __tablename__ = "concept_mastery"

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    user_id: uuid.UUID = Field(foreign_key="users.id", ondelete="CASCADE", index=True)
    concept_tag: str = Field(index=True)  # e.g., "Algebra / Quadratic Factoring"
    mastery_score: float = Field(default=0.5)  # 0.0 to 1.0 (BKT probability of mastery)
    total_attempts: int = Field(default=0)
    correct_count: int = Field(default=0)
    stalled_count: int = Field(default=0)
    repetition_interval_days: int = Field(default=1)  # Spaced repetition interval (1, 3, 7, 14, 30)
    last_reviewed_at: datetime = Field(default_factory=datetime.utcnow)
    next_review_due: datetime = Field(default_factory=datetime.utcnow)
    workspace_id: Optional[uuid.UUID] = Field(default=None, foreign_key="workspaces.id", nullable=True)
    created_at: datetime = Field(default_factory=datetime.utcnow)
    updated_at: datetime = Field(default_factory=datetime.utcnow)

    user: Optional[User] = Relationship()


class LearnerMemoryLog(HasWorkspace, SQLModel, table=True):
    __tablename__ = "learner_memory_logs"

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    user_id: uuid.UUID = Field(foreign_key="users.id", ondelete="CASCADE", index=True)
    memory_type: str = Field(index=True)  # BLINDSPOT, STRENGTH, COGNITIVE_HABIT, MILESTONE
    summary: str = Field(...)  # e.g., "Frequently forgets to distribute negative signs across parentheses"
    context: Optional[str] = Field(default=None, nullable=True)  # Context topic or problem source
    is_active: bool = Field(default=True)
    workspace_id: Optional[uuid.UUID] = Field(default=None, foreign_key="workspaces.id", nullable=True)
    created_at: datetime = Field(default_factory=datetime.utcnow)

    user: Optional[User] = Relationship()


class DailyWorkout(HasWorkspace, SQLModel, table=True):
    __tablename__ = "daily_workouts"

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    user_id: uuid.UUID = Field(foreign_key="users.id", ondelete="CASCADE", index=True)
    workout_date: str = Field(index=True)  # YYYY-MM-DD
    status: str = Field(default="PENDING")  # PENDING, COMPLETED
    warmup_items: List[Dict[str, Any]] = Field(default_factory=list, sa_column=Column(JSON))  # Spaced retrieval questions
    core_items: List[Dict[str, Any]] = Field(default_factory=list, sa_column=Column(JSON))    # Weak concept drills
    boss_item: Optional[Dict[str, Any]] = Field(default=None, sa_column=Column(JSON))        # Stretch challenge problem
    warmup_done: bool = Field(default=False)
    core_done: bool = Field(default=False)
    boss_done: bool = Field(default=False)
    xp_earned: int = Field(default=0)
    summary_notes: Optional[str] = Field(default=None, nullable=True)
    workspace_id: Optional[uuid.UUID] = Field(default=None, foreign_key="workspaces.id", nullable=True)
    created_at: datetime = Field(default_factory=datetime.utcnow)
    completed_at: Optional[datetime] = Field(default=None, nullable=True)

    user: Optional[User] = Relationship()


class TeachAiSession(HasWorkspace, SQLModel, table=True):
    __tablename__ = "teach_ai_sessions"

    id: uuid.UUID = Field(default_factory=uuid.uuid4, primary_key=True)
    user_id: uuid.UUID = Field(foreign_key="users.id", ondelete="CASCADE", index=True)
    concept_topic: str = Field(index=True)
    ai_student_persona: str = Field(default="Curious Beginner")
    prompt_question: str = Field(...)
    chat_history: List[Dict[str, Any]] = Field(default_factory=list, sa_column=Column(JSON))
    mastery_rating: Optional[int] = Field(default=None, nullable=True)  # 0 to 100
    clarity_feedback: Optional[str] = Field(default=None, nullable=True)
    is_completed: bool = Field(default=False)
    workspace_id: Optional[uuid.UUID] = Field(default=None, foreign_key="workspaces.id", nullable=True)
    created_at: datetime = Field(default_factory=datetime.utcnow)
    updated_at: datetime = Field(default_factory=datetime.utcnow)

    user: Optional[User] = Relationship()


