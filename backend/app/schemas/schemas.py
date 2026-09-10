import uuid
from datetime import datetime
from typing import List, Optional, Dict, Any
from decimal import Decimal
from pydantic import BaseModel, Field

# User Schemas
class UserCreate(BaseModel):
    email: str = Field(..., description="Unique email address of the user")
    password: str = Field(..., min_length=6, description="Password must be at least 6 characters")
    role: str = Field(default="WorkspaceStudent", description="SuperAdmin, Teacher, WorkspaceStudent, IndividualStudent")
    workspace_id: Optional[uuid.UUID] = Field(default=None, description="Workspace ID users belong to (nullable)")

class UserUpdate(BaseModel):
    email: Optional[str] = Field(default=None, description="Updated email address")
    password: Optional[str] = Field(default=None, min_length=6, description="Updated password")
    role: Optional[str] = Field(default=None, description="SuperAdmin, Teacher, WorkspaceStudent, IndividualStudent")

class UserLogin(BaseModel):
    email: str
    password: str

class UserOut(BaseModel):
    id: uuid.UUID
    email: str
    role: str
    workspace_id: Optional[uuid.UUID]
    credit_limit_usd: Decimal = Field(default=Decimal("10.0000"))
    credit_used_usd: Decimal = Field(default=Decimal("0.0000"))
    tokens_used: int = Field(default=0)

    class Config:
        from_attributes = True

class StudentCreditOut(BaseModel):
    id: uuid.UUID
    email: str
    role: str
    credit_limit_usd: Decimal
    credit_used_usd: Decimal
    remaining_credit_usd: Decimal
    tokens_used: int
    percentage_used: float

class UpdateCreditLimit(BaseModel):
    credit_limit_usd: Decimal = Field(..., ge=0, description="New dollar credit limit")
    reset_usage: bool = Field(default=False, description="Whether to reset credit_used_usd and tokens_used to 0")

class Token(BaseModel):
    access_token: str
    token_type: str
    user: UserOut

# Workspace & Tier Schemas
class WorkspaceCreate(BaseModel):
    name: str
    tier_id: uuid.UUID

class WorkspaceOut(BaseModel):
    id: uuid.UUID
    name: str
    creator_id: Optional[uuid.UUID]
    tier_id: uuid.UUID
    status: str

    class Config:
        from_attributes = True

class TierOut(BaseModel):
    id: uuid.UUID
    name: str
    max_students: int
    monthly_price: Decimal

    class Config:
        from_attributes = True

# Question Schemas
class QuestionCreate(BaseModel):
    question_text: str
    correct_answer: str
    step_by_step_solution: List[str]
    is_study_guide_self_check: bool = False

class QuestionOut(BaseModel):
    id: uuid.UUID
    assignment_id: uuid.UUID
    question_text: str
    correct_answer: str
    step_by_step_solution: List[str]
    is_study_guide_self_check: bool = False

    class Config:
        from_attributes = True

# Assignment Schemas
class AssignmentCreate(BaseModel):
    title: str
    feedback_mode: str = Field(default="INSTANT_SOCRATIC", description="INSTANT_SOCRATIC or EXAM_MODE")
    ai_rigor: str = Field(default="COACHING", description="STRICT, COACHING, or LENIENT")
    is_published: bool = False
    questions: Optional[List[QuestionCreate]] = None

class AssignmentGenerateRequest(BaseModel):
    topic: str = Field(..., description="Topic or subject for the assignment (e.g. Quadratic Equations, Newton's Laws)")
    title: Optional[str] = Field(default=None, description="Optional custom title for the generated assignment")
    grade_level: str = Field(default="High School", description="Grade level (e.g. Middle School, High School, College)")
    difficulty: str = Field(default="Medium", description="Difficulty level (Easy, Medium, Hard)")
    num_questions: int = Field(default=3, ge=1, le=10, description="Number of questions to generate (1-10)")
    feedback_mode: str = Field(default="INSTANT_SOCRATIC", description="INSTANT_SOCRATIC or EXAM_MODE")
    ai_rigor: str = Field(default="COACHING", description="STRICT, COACHING, or LENIENT")
    question_type: str = Field(default="AUTO", description="AUTO, OPEN_ENDED, or MULTIPLE_CHOICE")


class AssignmentOut(BaseModel):
    id: uuid.UUID
    title: str
    workspace_id: uuid.UUID
    creator_id: uuid.UUID
    feedback_mode: str
    ai_rigor: str
    is_published: bool
    assigned_student_emails: Optional[List[str]] = None
    is_remediation: bool = False
    remediation_cluster_name: Optional[str] = None

    class Config:
        from_attributes = True

class AssignmentDetailOut(AssignmentOut):
    questions: List[QuestionOut] = []
    submissions: List["SubmissionOut"] = []

# Submission Schemas
class SubmissionCreate(BaseModel):
    submitted_answer: str

class SubmissionOut(BaseModel):
    id: uuid.UUID
    question_id: uuid.UUID
    student_id: uuid.UUID
    submitted_answer: str
    is_correct: bool
    status: str
    workspace_id: Optional[uuid.UUID]

    class Config:
        from_attributes = True

# Socratic Chat Schemas
class SocraticChatRequest(BaseModel):
    submission_id: uuid.UUID
    message: str

class ChatMessage(BaseModel):
    role: str
    content: str

class SocraticChatStateOut(BaseModel):
    id: uuid.UUID
    submission_id: uuid.UUID
    chat_history: List[Dict[str, Any]]
    active_step_index: int
    workspace_id: Optional[uuid.UUID]

    class Config:
        from_attributes = True

# Analytics Schemas
class WorkspaceAnalytics(BaseModel):
    workspace_id: uuid.UUID
    workspace_name: str
    tier_name: str
    status: str
    total_users: int
    total_teachers: int
    total_students: int
    total_assignments: int
    total_submissions: int
    accuracy_rate: float
    socratic_conversations: int
    total_chat_messages: int

class ScratchpadRecognizeRequest(BaseModel):
    image_base64: str = Field(..., description="Base64 encoded data URI or raw base64 of the canvas image")

class TeacherInterventionRequest(BaseModel):
    submission_id: uuid.UUID
    teacher_message: str = Field(..., min_length=1, description="Teacher hint or guidance note to insert into student Socratic chat")

class StalledStudentAlertOut(BaseModel):
    student_id: uuid.UUID
    student_email: str
    question_id: uuid.UUID
    question_text: str
    assignment_id: uuid.UUID
    assignment_title: str
    submission_id: uuid.UUID
    exchange_count: int
    severity: str  # "HIGH", "MEDIUM", "LOW"
    last_student_message: str

class MisconceptionClusterOut(BaseModel):
    id: str
    misconception_name: str
    severity: str  # "High", "Medium", "Low"
    affected_students: List[str]
    question_text: str
    root_cause: str
    recommended_remediation: str

# Email Invitation & Google Auth Schemas
class InviteStudentRequest(BaseModel):
    email: str = Field(..., description="Student email to invite and enroll")
    temporary_password: Optional[str] = Field(default=None, description="Optional custom temporary password")

class BulkInviteStudentRequest(BaseModel):
    emails: List[str] = Field(..., min_length=1, description="List of student emails to invite")

class InviteUserRequest(BaseModel):
    email: str = Field(..., description="User email to invite")
    role: str = Field(default="WorkspaceStudent", description="SuperAdmin, Teacher, WorkspaceStudent, IndividualStudent")
    workspace_id: uuid.UUID = Field(..., description="Target workspace ID")
    temporary_password: Optional[str] = Field(default=None, description="Optional custom temporary password")

class InviteResultOut(BaseModel):
    id: Optional[uuid.UUID] = None
    email: str
    status: str  # "created", "already_exists", "error"
    message: str
    temporary_password: Optional[str] = None

class GoogleAuthRequest(BaseModel):
    credential: str = Field(..., description="Google ID Token (JWT) from Google One Tap / Sign-In")
    role: Optional[str] = Field(default="WorkspaceStudent", description="Role to assign if new user is created")
    workspace_id: Optional[uuid.UUID] = Field(default=None, description="Workspace to attach if new user is created")

# Targeted Remediation Generator Schemas
class RemediationGenerateRequest(BaseModel):
    misconception_name: str = Field(..., description="Name of the detected misconception")
    root_cause: str = Field(..., description="Underlying pedagogical flaw / root cause")
    context_question: str = Field(..., description="Original problem statement where errors occurred")
    recommended_remediation: str = Field(..., description="Actionable remediation strategy")
    target_student_emails: List[str] = Field(default=[], description="List of student emails to assign this remediation worksheet to")
    title: Optional[str] = Field(default=None, description="Optional custom worksheet title")
    grade_level: str = Field(default="High School", description="Grade level")
    feedback_mode: str = Field(default="INSTANT_SOCRATIC", description="INSTANT_SOCRATIC or EXAM_MODE")
    ai_rigor: str = Field(default="COACHING", description="STRICT, COACHING, or LENIENT")

# Personalized Study Guide & Formula Vault Schemas
class MistakeJournalEntry(BaseModel):
    question_text: str
    student_initial_attempt: str
    underlying_misunderstanding: str
    takeaway_rule: str

class FormulaEntry(BaseModel):
    name: str
    latex_formula: str
    when_to_use: str

class SelfCheckQuestion(BaseModel):
    question: str
    answer: str
    explanation: str

class StudyGuideRequest(BaseModel):
    assignment_id: Optional[uuid.UUID] = Field(default=None, description="Optional assignment ID to focus on")
    force_refresh: bool = Field(default=False, description="If True, re-generates study guide from AI instead of using cached version")

class StudyGuideSummaryOut(BaseModel):
    id: uuid.UUID
    title: str
    assignment_id: Optional[uuid.UUID] = None
    assignment_title: Optional[str] = None
    booster_assignment_id: Optional[uuid.UUID] = None
    created_at: datetime
    updated_at: datetime
    total_reviewed_questions: int = 0

class PersonalizedStudyGuideOut(BaseModel):
    id: Optional[uuid.UUID] = None
    assignment_id: Optional[uuid.UUID] = None
    booster_assignment_id: Optional[uuid.UUID] = None
    title: str
    summary: str
    mastery_score_text: str
    total_reviewed_questions: int
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None
    mistakes: List[MistakeJournalEntry] = []
    formula_vault: List[FormulaEntry] = []
    self_check_questions: List[SelfCheckQuestion] = []


# 8. Learner Personal Trainer Schemas

class LearnerProfileOut(BaseModel):
    id: uuid.UUID
    user_id: uuid.UUID
    coaching_persona: str
    learning_interests: List[str]
    target_goal: Optional[str] = None
    target_exam_date: Optional[datetime] = None
    current_streak_days: int
    last_active_date: Optional[datetime] = None
    total_xp: int
    grit_score: int
    preferred_pacing: str

    class Config:
        from_attributes = True

class LearnerProfileUpdate(BaseModel):
    coaching_persona: Optional[str] = Field(default=None, description="MENTOR, COACH, STORYTELLER, PATIENT_GUIDE")
    learning_interests: Optional[List[str]] = Field(default=None, description="List of user interests e.g. ['Football', 'Gaming', 'Cars']")
    target_goal: Optional[str] = Field(default=None, description="Target goal e.g. 'SAT Math 750+', 'Calculus Exam'")
    target_exam_date: Optional[datetime] = Field(default=None, description="Optional target test/exam deadline")
    preferred_pacing: Optional[str] = Field(default=None, description="FAST, BALANCED, THOROUGH")

class ConceptMasteryOut(BaseModel):
    id: uuid.UUID
    concept_tag: str
    mastery_score: float
    total_attempts: int
    correct_count: int
    stalled_count: int
    repetition_interval_days: int
    last_reviewed_at: datetime
    next_review_due: datetime
    is_due_for_review: bool = False

    class Config:
        from_attributes = True

class LearnerMemoryLogOut(BaseModel):
    id: uuid.UUID
    memory_type: str
    summary: str
    context: Optional[str] = None
    is_active: bool
    created_at: datetime

    class Config:
        from_attributes = True

class LearnerMemoryToggleRequest(BaseModel):
    is_active: bool

class WorkoutQuestionItem(BaseModel):
    id: str
    title: str
    question_text: str
    correct_answer: str
    concept_tag: str
    difficulty: str
    hint: Optional[str] = None
    step_by_step_solution: Optional[List[str]] = None

class DailyWorkoutOut(BaseModel):
    id: uuid.UUID
    workout_date: str
    status: str
    warmup_items: List[Dict[str, Any]]
    core_items: List[Dict[str, Any]]
    boss_item: Optional[Dict[str, Any]] = None
    warmup_done: bool
    core_done: bool
    boss_done: bool
    xp_earned: int
    summary_notes: Optional[str] = None
    completed_at: Optional[datetime] = None

    class Config:
        from_attributes = True

class DailyWorkoutStepRequest(BaseModel):
    step_type: str = Field(..., description="'warmup', 'core', or 'boss'")
    is_correct: bool = Field(default=True)
    submitted_answer: Optional[str] = None

class TeachAiStartRequest(BaseModel):
    concept_topic: str = Field(..., description="Concept topic student wants to teach (e.g. 'Pythagorean Theorem', 'Chain Rule')")
    ai_student_persona: Optional[str] = Field(default="Curious Beginner", description="Persona for the AI student")

class TeachAiChatRequest(BaseModel):
    session_id: uuid.UUID
    message: str = Field(..., min_length=1, description="Learner's explanation to the AI student")

class TeachAiSessionOut(BaseModel):
    id: uuid.UUID
    concept_topic: str
    ai_student_persona: str
    prompt_question: str
    chat_history: List[Dict[str, Any]]
    mastery_rating: Optional[int] = None
    clarity_feedback: Optional[str] = None
    is_completed: bool

    class Config:
        from_attributes = True

class ReadinessForecastOut(BaseModel):
    target_goal: str
    target_exam_date: Optional[datetime] = None
    days_remaining: Optional[int] = None
    estimated_readiness_pct: int
    mastered_concepts_count: int
    struggling_concepts_count: int
    total_tracked_concepts: int
    recommended_focus_areas: List[str]
    coaching_verdict: str





