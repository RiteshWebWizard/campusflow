"""Business logic for the interview question bank."""

from datetime import datetime, timezone

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from .. import models, schemas


def list_questions(
    db: Session,
    *,
    category: str | None = None,
    completed: bool | None = None,
    search: str | None = None,
) -> list[models.Question]:
    query = db.query(models.Question)
    if category:
        if category not in models.QUESTION_CATEGORIES:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail=f"Unknown category '{category}'",
            )
        query = query.filter(models.Question.category == category)
    if completed is not None:
        query = query.filter(models.Question.is_completed == completed)
    if search:
        query = query.filter(models.Question.prompt.ilike(f"%{search.strip()}%"))
    return query.order_by(models.Question.id.asc()).all()


def get_question(db: Session, question_id: int) -> models.Question:
    question = db.get(models.Question, question_id)
    if question is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Question not found"
        )
    return question


def set_completed(
    db: Session, question_id: int, is_completed: bool
) -> models.Question:
    question = get_question(db, question_id)
    question.is_completed = is_completed
    question.completed_at = (
        datetime.now(timezone.utc).replace(tzinfo=None) if is_completed else None
    )
    db.commit()
    db.refresh(question)
    return question


def summary(db: Session) -> schemas.PrepSummary:
    rows = db.query(models.Question).all()
    totals: dict[str, dict[str, int]] = {}
    for category in models.QUESTION_CATEGORIES:
        totals[category] = {"total": 0, "completed": 0}
    for row in rows:
        bucket = totals.setdefault(row.category, {"total": 0, "completed": 0})
        bucket["total"] += 1
        if row.is_completed:
            bucket["completed"] += 1

    total = len(rows)
    completed = sum(1 for row in rows if row.is_completed)
    categories = []
    for name in models.QUESTION_CATEGORIES:
        bucket = totals[name]
        percent = (
            round(bucket["completed"] / bucket["total"] * 100)
            if bucket["total"]
            else 0
        )
        categories.append(
            schemas.CategoryProgress(
                category=name,
                total=bucket["total"],
                completed=bucket["completed"],
                percent=percent,
            )
        )
    return schemas.PrepSummary(
        total=total,
        completed=completed,
        percent=round(completed / total * 100) if total else 0,
        categories=categories,
    )
