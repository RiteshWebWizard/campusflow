"""Pydantic schemas shared by the routers."""

from datetime import date, datetime, timezone
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_serializer, field_validator

ApplicationStatus = Literal["Applied", "Shortlisted", "Interview", "Selected", "Rejected"]
SkillLevel = Literal["Beginner", "Intermediate", "Advanced", "Expert"]
QuestionCategory = Literal[
    "Python", "Java", "SQL", "DSA", "HTML", "CSS", "JavaScript", "HR"
]
Difficulty = Literal["Easy", "Medium", "Hard"]


def _clean(value: str | None) -> str | None:
    if isinstance(value, str):
        value = value.strip()
    return value


class ORMModel(BaseModel):
    model_config = ConfigDict(from_attributes=True)


class UTCDateTimeModel(ORMModel):
    """Serializes database datetimes as explicit UTC ISO strings."""

    @field_serializer("*", when_used="json")
    def _serialize_datetimes(self, value):
        if isinstance(value, datetime):
            if value.tzinfo is None:
                value = value.replace(tzinfo=timezone.utc)
            return value.astimezone(timezone.utc).isoformat()
        return value


# --------------------------------------------------------------------------- #
# Applications
# --------------------------------------------------------------------------- #
class ApplicationBase(BaseModel):
    company: str = Field(min_length=1, max_length=120)
    role: str = Field(min_length=1, max_length=120)
    location: str = Field(default="", max_length=120)
    status: ApplicationStatus = "Applied"
    applied_date: date
    interview_date: datetime | None = None
    notes: str = Field(default="", max_length=2000)

    @field_validator("company", "role", "location", mode="before")
    @classmethod
    def strip_text(cls, value):
        return _clean(value)

    @field_validator("notes", mode="before")
    @classmethod
    def strip_notes(cls, value):
        return _clean(value) or ""

    @field_validator("interview_date", mode="before")
    @classmethod
    def normalize_datetime(cls, value):
        if isinstance(value, str) and not value.strip():
            return None
        if isinstance(value, datetime) and value.tzinfo is not None:
            return value.astimezone(timezone.utc).replace(tzinfo=None)
        return value


class ApplicationCreate(ApplicationBase):
    pass


class ApplicationUpdate(BaseModel):
    company: str | None = Field(default=None, min_length=1, max_length=120)
    role: str | None = Field(default=None, min_length=1, max_length=120)
    location: str | None = Field(default=None, max_length=120)
    status: ApplicationStatus | None = None
    applied_date: date | None = None
    interview_date: datetime | None = None
    notes: str | None = Field(default=None, max_length=2000)

    @field_validator("company", "role", "location", mode="before")
    @classmethod
    def strip_text(cls, value):
        return _clean(value)

    @field_validator("notes", mode="before")
    @classmethod
    def strip_notes(cls, value):
        if value is None:
            return None
        return _clean(value) or ""

    @field_validator("interview_date", mode="before")
    @classmethod
    def normalize_datetime(cls, value):
        if isinstance(value, str) and not value.strip():
            return None
        if isinstance(value, datetime) and value.tzinfo is not None:
            return value.astimezone(timezone.utc).replace(tzinfo=None)
        return value


class ApplicationOut(UTCDateTimeModel):
    id: int
    company: str
    role: str
    location: str
    status: str
    applied_date: date
    interview_date: datetime | None
    notes: str
    created_at: datetime
    updated_at: datetime


class ApplicationPage(BaseModel):
    items: list[ApplicationOut]
    total: int
    page: int
    page_size: int
    pages: int


# --------------------------------------------------------------------------- #
# Skills and goals
# --------------------------------------------------------------------------- #
class GoalCreate(BaseModel):
    title: str = Field(min_length=1, max_length=160)
    target_date: date | None = None

    @field_validator("title", mode="before")
    @classmethod
    def strip_title(cls, value):
        return _clean(value)


class GoalUpdate(BaseModel):
    title: str | None = Field(default=None, min_length=1, max_length=160)
    target_date: date | None = None
    is_completed: bool | None = None

    @field_validator("title", mode="before")
    @classmethod
    def strip_title(cls, value):
        return _clean(value)


class GoalOut(UTCDateTimeModel):
    id: int
    skill_id: int
    title: str
    target_date: date | None
    is_completed: bool
    created_at: datetime


class SkillBase(BaseModel):
    name: str = Field(min_length=1, max_length=80)
    category: str = Field(default="Programming", max_length=60)
    proficiency: SkillLevel = "Beginner"
    progress: int = Field(default=0, ge=0, le=100)
    notes: str = Field(default="", max_length=1000)

    @field_validator("name", "category", "notes", mode="before")
    @classmethod
    def strip_text(cls, value):
        return _clean(value)


class SkillCreate(SkillBase):
    pass


class SkillUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=80)
    category: str | None = Field(default=None, max_length=60)
    proficiency: SkillLevel | None = None
    progress: int | None = Field(default=None, ge=0, le=100)
    notes: str | None = Field(default=None, max_length=1000)

    @field_validator("name", "category", "notes", mode="before")
    @classmethod
    def strip_text(cls, value):
        return _clean(value)


class SkillOut(UTCDateTimeModel):
    id: int
    name: str
    category: str
    proficiency: str
    progress: int
    notes: str
    created_at: datetime
    updated_at: datetime
    goals: list[GoalOut] = []


# --------------------------------------------------------------------------- #
# Interview questions
# --------------------------------------------------------------------------- #
class QuestionOut(UTCDateTimeModel):
    id: int
    category: str
    difficulty: str
    prompt: str
    answer_hint: str
    is_completed: bool
    completed_at: datetime | None


class QuestionUpdate(BaseModel):
    is_completed: bool


class CategoryProgress(BaseModel):
    category: str
    total: int
    completed: int
    percent: int


class PrepSummary(BaseModel):
    total: int
    completed: int
    percent: int
    categories: list[CategoryProgress]


# --------------------------------------------------------------------------- #
# Profile
# --------------------------------------------------------------------------- #
class ProfileBase(BaseModel):
    full_name: str = Field(default="", max_length=120)
    email: str = Field(default="", max_length=160)
    phone: str = Field(default="", max_length=40)
    location: str = Field(default="", max_length=120)
    headline: str = Field(default="", max_length=160)
    bio: str = Field(default="", max_length=1500)
    college: str = Field(default="", max_length=160)
    degree: str = Field(default="", max_length=120)
    branch: str = Field(default="", max_length=120)
    graduation_year: int | None = Field(default=None, ge=1950, le=2100)
    cgpa: float | None = Field(default=None, ge=0, le=10)
    github_url: str = Field(default="", max_length=300)
    linkedin_url: str = Field(default="", max_length=300)
    portfolio_url: str = Field(default="", max_length=300)

    @field_validator(
        "full_name",
        "email",
        "phone",
        "location",
        "headline",
        "bio",
        "college",
        "degree",
        "branch",
        "github_url",
        "linkedin_url",
        "portfolio_url",
        mode="before",
    )
    @classmethod
    def strip_text(cls, value):
        if value is None:
            return ""
        return _clean(value)

    @field_validator("email")
    @classmethod
    def validate_email(cls, value: str) -> str:
        if value and ("@" not in value or value.startswith("@") or value.endswith("@")):
            raise ValueError("Enter a valid email address")
        return value


class ProfileUpdate(ProfileBase):
    pass


class ProfileOut(UTCDateTimeModel):
    id: int
    full_name: str
    email: str
    phone: str
    location: str
    headline: str
    bio: str
    college: str
    degree: str
    branch: str
    graduation_year: int | None
    cgpa: float | None
    github_url: str
    linkedin_url: str
    portfolio_url: str
    resume_filename: str | None
    resume_size: int | None
    resume_uploaded_at: datetime | None
    updated_at: datetime

    @property
    def has_resume(self) -> bool:  # pragma: no cover - convenience only
        return bool(self.resume_filename)


# --------------------------------------------------------------------------- #
# Analytics
# --------------------------------------------------------------------------- #
class StatusCount(BaseModel):
    status: str
    count: int


class MonthCount(BaseModel):
    month: str
    label: str
    count: int


class SkillProgress(BaseModel):
    id: int
    name: str
    proficiency: str
    progress: int


class ApplicationOverview(BaseModel):
    total: int
    applied: int
    shortlisted: int
    interview: int
    selected: int
    rejected: int
    active: int
    response_rate: int
    selection_rate: int


class SkillOverview(BaseModel):
    total: int
    average_progress: int
    by_level: dict[str, int]


class Overview(BaseModel):
    applications: ApplicationOverview
    skills: SkillOverview
    preparation: PrepSummary
    readiness_score: int
    status_distribution: list[StatusCount]
    monthly_applications: list[MonthCount]
    skill_progress: list[SkillProgress]
    upcoming_interviews: list[ApplicationOut]


class Message(BaseModel):
    message: str
