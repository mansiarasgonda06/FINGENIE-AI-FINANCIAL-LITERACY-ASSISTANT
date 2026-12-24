from __future__ import annotations

from datetime import date, datetime
from decimal import Decimal
from typing import Any, Literal, Optional

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator


# ---- Auth ----
class RegisterRequest(BaseModel):
    full_name: str = Field(min_length=2, max_length=150)
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    confirm_password: str = Field(min_length=8, max_length=128)

    @field_validator("confirm_password")
    @classmethod
    def passwords_match(cls, v: str, info: Any) -> str:
        pw = info.data.get("password")
        if pw and v != pw:
            raise ValueError("Passwords do not match")
        return v


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=128)


class ForgotPasswordRequest(BaseModel):
    email: EmailStr


class ResetPasswordRequest(BaseModel):
    token: str = Field(min_length=10, max_length=256)
    new_password: str = Field(min_length=8, max_length=128)
    confirm_password: str = Field(min_length=8, max_length=128)

    @field_validator("confirm_password")
    @classmethod
    def passwords_match(cls, v: str, info: Any) -> str:
        pw = info.data.get("new_password")
        if pw and v != pw:
            raise ValueError("Passwords do not match")
        return v


class ChangePasswordRequest(BaseModel):
    current_password: str = Field(min_length=1, max_length=128)
    new_password: str = Field(min_length=8, max_length=128)
    confirm_password: str = Field(min_length=8, max_length=128)

    @field_validator("confirm_password")
    @classmethod
    def passwords_match(cls, v: str, info: Any) -> str:
        pw = info.data.get("new_password")
        if pw and v != pw:
            raise ValueError("Passwords do not match")
        return v


class UserProfileOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    display_name: Optional[str] = None
    age_range: Optional[str] = None
    occupation: Optional[str] = None
    monthly_income_range: Optional[str] = None
    experience_level: Optional[str] = None
    primary_goal: Optional[str] = None
    preferred_currency: str = "INR"
    notification_preferences: dict[str, Any] = Field(default_factory=dict)
    privacy_settings: dict[str, Any] = Field(default_factory=dict)
    onboarding_completed: bool = False


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    full_name: str
    email: str
    created_at: datetime
    profile: Optional[UserProfileOut] = None


class AuthResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


class OnboardingRequest(BaseModel):
    display_name: Optional[str] = Field(default=None, max_length=150)
    age_range: Optional[str] = Field(default=None, max_length=40)
    occupation: Optional[str] = Field(default=None, max_length=100)
    monthly_income_range: Optional[str] = Field(default=None, max_length=60)
    experience_level: Optional[str] = Field(default=None, max_length=40)
    primary_goal: Optional[str] = Field(default=None, max_length=120)
    preferred_currency: Optional[str] = Field(default="INR", max_length=10)
    onboarding_completed: bool = True


class SettingsUpdateRequest(BaseModel):
    full_name: Optional[str] = Field(default=None, min_length=2, max_length=150)
    display_name: Optional[str] = Field(default=None, max_length=150)
    age_range: Optional[str] = Field(default=None, max_length=40)
    occupation: Optional[str] = Field(default=None, max_length=100)
    monthly_income_range: Optional[str] = Field(default=None, max_length=60)
    experience_level: Optional[str] = Field(default=None, max_length=40)
    primary_goal: Optional[str] = Field(default=None, max_length=120)
    preferred_currency: Optional[str] = Field(default=None, max_length=10)
    notification_preferences: Optional[dict[str, bool]] = None
    privacy_settings: Optional[dict[str, bool]] = None


# ---- Transactions & Expenses ----
TransactionType = Literal["expense", "income"]

EXPENSE_CATEGORIES = [
    "Food",
    "Shopping",
    "Transportation",
    "Education",
    "Healthcare",
    "Entertainment",
    "Rent",
    "Bills",
    "Travel",
    "Transfers",
    "Income",
    "Other",
]


class TransactionCreate(BaseModel):
    transaction_date: date
    description: str = Field(min_length=1, max_length=500)
    amount: Decimal = Field(gt=0, max_digits=14, decimal_places=2)
    transaction_type: TransactionType = "expense"
    category: str = Field(default="Other", max_length=60)
    notes: Optional[str] = Field(default=None, max_length=1000)


class TransactionUpdate(BaseModel):
    transaction_date: Optional[date] = None
    description: Optional[str] = Field(default=None, min_length=1, max_length=500)
    amount: Optional[Decimal] = Field(default=None, gt=0, max_digits=14, decimal_places=2)
    transaction_type: Optional[TransactionType] = None
    category: Optional[str] = Field(default=None, max_length=60)
    notes: Optional[str] = Field(default=None, max_length=1000)


class TransactionOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    document_id: Optional[str] = None
    transaction_date: date
    description: str
    amount: float
    transaction_type: str
    category: str
    source: str
    notes: Optional[str] = None
    created_at: datetime


class UploadedDocumentOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    original_filename: str
    file_type: str
    file_size_bytes: int
    status: str
    transaction_count: int
    total_spent: float
    total_received: float
    ai_insights: Optional[list[dict[str, Any]]] = None
    summary_metadata: Optional[dict[str, Any]] = None
    created_at: datetime


# ---- Budgets ----
class BudgetCategoryInput(BaseModel):
    category_name: str = Field(min_length=1, max_length=80)
    allocated_amount: Decimal = Field(ge=0, max_digits=14, decimal_places=2)
    category_group: Literal["essential", "lifestyle", "savings", "emergency", "other"] = "essential"


class BudgetCreate(BaseModel):
    month: str = Field(pattern=r"^\d{4}-\d{2}$")
    monthly_income: Decimal = Field(gt=0, max_digits=14, decimal_places=2)
    desired_savings: Decimal = Field(default=Decimal("0.00"), ge=0, max_digits=14, decimal_places=2)
    categories: list[BudgetCategoryInput] = Field(default_factory=list)
    notes: Optional[str] = Field(default=None, max_length=1000)
    ai_suggestions: Optional[list[str]] = None


class BudgetUpdate(BaseModel):
    monthly_income: Optional[Decimal] = Field(default=None, gt=0, max_digits=14, decimal_places=2)
    desired_savings: Optional[Decimal] = Field(default=None, ge=0, max_digits=14, decimal_places=2)
    categories: Optional[list[BudgetCategoryInput]] = None
    notes: Optional[str] = Field(default=None, max_length=1000)
    ai_suggestions: Optional[list[str]] = None


class BudgetGenerateRequest(BaseModel):
    month: str = Field(pattern=r"^\d{4}-\d{2}$")
    monthly_income: Decimal = Field(gt=0, max_digits=14, decimal_places=2)
    fixed_rent: Decimal = Field(default=Decimal("0.00"), ge=0, max_digits=14, decimal_places=2)
    food: Decimal = Field(default=Decimal("0.00"), ge=0, max_digits=14, decimal_places=2)
    transportation: Decimal = Field(default=Decimal("0.00"), ge=0, max_digits=14, decimal_places=2)
    education: Decimal = Field(default=Decimal("0.00"), ge=0, max_digits=14, decimal_places=2)
    shopping: Decimal = Field(default=Decimal("0.00"), ge=0, max_digits=14, decimal_places=2)
    entertainment: Decimal = Field(default=Decimal("0.00"), ge=0, max_digits=14, decimal_places=2)
    bills: Decimal = Field(default=Decimal("0.00"), ge=0, max_digits=14, decimal_places=2)
    other: Decimal = Field(default=Decimal("0.00"), ge=0, max_digits=14, decimal_places=2)
    desired_savings: Decimal = Field(default=Decimal("0.00"), ge=0, max_digits=14, decimal_places=2)


class BudgetCategoryOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    category_name: str
    allocated_amount: float
    category_group: str


class BudgetOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    month: str
    monthly_income: float
    desired_savings: float
    total_allocated: float
    remaining_budget: float
    ai_suggestions: Optional[list[str]] = None
    notes: Optional[str] = None
    categories: list[BudgetCategoryOut] = Field(default_factory=list)
    created_at: datetime
    updated_at: datetime


# ---- Savings Goals ----
class SavingsGoalCreate(BaseModel):
    name: str = Field(min_length=1, max_length=150)
    target_amount: Decimal = Field(gt=0, max_digits=14, decimal_places=2)
    current_saved: Decimal = Field(default=Decimal("0.00"), ge=0, max_digits=14, decimal_places=2)
    target_date: date
    monthly_contribution: Decimal = Field(default=Decimal("0.00"), ge=0, max_digits=14, decimal_places=2)


class SavingsGoalUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=1, max_length=150)
    target_amount: Optional[Decimal] = Field(default=None, gt=0, max_digits=14, decimal_places=2)
    current_saved: Optional[Decimal] = Field(default=None, ge=0, max_digits=14, decimal_places=2)
    target_date: Optional[date] = None
    monthly_contribution: Optional[Decimal] = Field(default=None, ge=0, max_digits=14, decimal_places=2)


class SavingsGoalOut(BaseModel):
    id: str
    name: str
    target_amount: float
    current_saved: float
    remaining_amount: float
    completion_percentage: float
    months_remaining: int
    required_monthly_contribution: float
    monthly_contribution: float
    target_date: date
    status: str
    ai_suggestion: Optional[str] = None
    created_at: datetime
    updated_at: datetime


# ---- AI Chat ----
class ChatRequest(BaseModel):
    message: str = Field(min_length=1, max_length=4000)
    conversation_id: Optional[str] = None


class ChatMessageOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    role: str
    content: str
    metadata_json: Optional[dict[str, Any]] = None
    created_at: datetime


class ChatConversationOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: str
    title: str
    created_at: datetime
    updated_at: datetime


class ChatConversationDetailOut(ChatConversationOut):
    messages: list[ChatMessageOut] = Field(default_factory=list)


# ---- Learning & Quizzes ----
class LearningProgressUpdate(BaseModel):
    topic_slug: str = Field(min_length=1, max_length=80)
    completed: bool = True
    quiz_score: Optional[int] = Field(default=None, ge=0, le=100)


class QuizGenerateRequest(BaseModel):
    topic: str = Field(min_length=2, max_length=120)
    difficulty: Literal["beginner", "intermediate", "advanced"] = "beginner"
    num_questions: int = Field(default=5, ge=3, le=10)


class QuizQuestion(BaseModel):
    id: int
    question: str
    options: list[str] = Field(min_length=4, max_length=4)
    correct_index: int = Field(ge=0, le=3)
    explanation: str


class QuizSubmitRequest(BaseModel):
    topic: str = Field(min_length=2, max_length=120)
    difficulty: Literal["beginner", "intermediate", "advanced"] = "beginner"
    questions: list[QuizQuestion]
    answers: list[int]
