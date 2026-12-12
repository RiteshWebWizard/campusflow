"""Interview preparation question endpoints."""

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from .. import schemas
from ..database import get_db
from ..services import questions as service

router = APIRouter(prefix="/questions", tags=["Interview Preparation"])


@router.get("", response_model=list[schemas.QuestionOut], summary="List questions")
def list_questions(
    category: str | None = Query(default=None),
    completed: bool | None = Query(default=None),
    search: str | None = Query(default=None, max_length=160),
    db: Session = Depends(get_db),
):
    return service.list_questions(
        db, category=category, completed=completed, search=search
    )


@router.get("/summary", response_model=schemas.PrepSummary, summary="Preparation progress")
def summary(db: Session = Depends(get_db)):
    return service.summary(db)


@router.patch("/{question_id}", response_model=schemas.QuestionOut, summary="Mark question complete")
def set_completed(
    question_id: int, payload: schemas.QuestionUpdate, db: Session = Depends(get_db)
):
    return service.set_completed(db, question_id, payload.is_completed)
