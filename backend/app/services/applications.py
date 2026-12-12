"""Business logic for job applications."""

import csv
import io
import math
from datetime import date, datetime, timedelta, timezone

from fastapi import HTTPException, status
from sqlalchemy import or_
from sqlalchemy.orm import Session

from .. import models, schemas

SORTABLE_FIELDS = {
    "applied_date": models.Application.applied_date,
    "company": models.Application.company,
    "role": models.Application.role,
    "status": models.Application.status,
    "created_at": models.Application.created_at,
    "interview_date": models.Application.interview_date,
}


def _naive_utc_now() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


def get_application(db: Session, application_id: int) -> models.Application:
    application = db.get(models.Application, application_id)
    if application is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Application not found",
        )
    return application


def list_applications(
    db: Session,
    *,
    q: str | None = None,
    status_filter: str | None = None,
    sort_by: str = "applied_date",
    order: str = "desc",
    page: int = 1,
    page_size: int = 20,
) -> tuple[list[models.Application], int]:
    query = db.query(models.Application)

    if q:
        term = f"%{q.strip()}%"
        query = query.filter(
            or_(
                models.Application.company.ilike(term),
                models.Application.role.ilike(term),
                models.Application.location.ilike(term),
            )
        )

    if status_filter:
        if status_filter not in models.APPLICATION_STATUSES:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
                detail=f"Unknown status '{status_filter}'",
            )
        query = query.filter(models.Application.status == status_filter)

    total = query.count()

    column = SORTABLE_FIELDS.get(sort_by, models.Application.applied_date)
    query = query.order_by(column.asc() if order == "asc" else column.desc())
    query = query.order_by(models.Application.id.desc())

    page = max(page, 1)
    page_size = min(max(page_size, 1), 100)
    items = query.offset((page - 1) * page_size).limit(page_size).all()
    return items, total


def paginate(items, total: int, page: int, page_size: int) -> schemas.ApplicationPage:
    return schemas.ApplicationPage(
        items=items,
        total=total,
        page=page,
        page_size=page_size,
        pages=math.ceil(total / page_size) if total else 0,
    )


def create_application(
    db: Session, payload: schemas.ApplicationCreate
) -> models.Application:
    application = models.Application(**payload.model_dump())
    db.add(application)
    db.commit()
    db.refresh(application)
    return application


def update_application(
    db: Session, application_id: int, payload: schemas.ApplicationUpdate
) -> models.Application:
    application = get_application(db, application_id)
    data = payload.model_dump(exclude_unset=True)
    if not data:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No fields to update",
        )
    for field, value in data.items():
        setattr(application, field, value)
    db.commit()
    db.refresh(application)
    return application


def delete_application(db: Session, application_id: int) -> None:
    application = get_application(db, application_id)
    db.delete(application)
    db.commit()


def upcoming_interviews(
    db: Session, *, days: int = 30, limit: int = 5
) -> list[models.Application]:
    now = _naive_utc_now()
    horizon = now + timedelta(days=days)
    return (
        db.query(models.Application)
        .filter(models.Application.interview_date.isnot(None))
        .filter(models.Application.interview_date >= now)
        .filter(models.Application.interview_date <= horizon)
        .order_by(models.Application.interview_date.asc())
        .limit(limit)
        .all()
    )


def export_csv(db: Session, *, q: str | None = None, status_filter: str | None = None) -> str:
    items, _ = list_applications(
        db,
        q=q,
        status_filter=status_filter,
        sort_by="applied_date",
        order="desc",
        page=1,
        page_size=10_000,
    )
    buffer = io.StringIO()
    writer = csv.writer(buffer)
    writer.writerow(
        [
            "ID",
            "Company",
            "Role",
            "Location",
            "Status",
            "Applied Date",
            "Interview Date",
            "Notes",
            "Created At",
        ]
    )
    for item in items:
        writer.writerow(
            [
                item.id,
                item.company,
                item.role,
                item.location,
                item.status,
                item.applied_date.isoformat() if item.applied_date else "",
                item.interview_date.isoformat() if item.interview_date else "",
                (item.notes or "").replace("\n", " "),
                item.created_at.isoformat() if item.created_at else "",
            ]
        )
    return buffer.getvalue()


def applications_this_month(db: Session) -> int:
    today: date = date.today()
    start = today.replace(day=1)
    return (
        db.query(models.Application)
        .filter(models.Application.applied_date >= start)
        .count()
    )
