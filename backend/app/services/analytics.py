"""Aggregates real data for the dashboard and analytics pages."""

from datetime import date, datetime, timezone

from sqlalchemy.orm import Session

from .. import models, schemas
from . import questions as question_service
from . import skills as skill_service


def _last_months(count: int = 6) -> list[tuple[str, str]]:
    today = date.today()
    months: list[tuple[str, str]] = []
    year, month = today.year, today.month
    for _ in range(count):
        months.append((f"{year:04d}-{month:02d}", date(year, month, 1).strftime("%b %Y")))
        month -= 1
        if month == 0:
            month = 12
            year -= 1
    return list(reversed(months))


def overview(db: Session) -> schemas.Overview:
    applications = db.query(models.Application).all()
    counts = {status: 0 for status in models.APPLICATION_STATUSES}
    for application in applications:
        counts[application.status] = counts.get(application.status, 0) + 1

    total = len(applications)
    active = counts["Applied"] + counts["Shortlisted"] + counts["Interview"]
    responded = counts["Shortlisted"] + counts["Interview"] + counts["Selected"] + counts["Rejected"]
    application_overview = schemas.ApplicationOverview(
        total=total,
        applied=counts["Applied"],
        shortlisted=counts["Shortlisted"],
        interview=counts["Interview"],
        selected=counts["Selected"],
        rejected=counts["Rejected"],
        active=active,
        response_rate=round(responded / total * 100) if total else 0,
        selection_rate=round(counts["Selected"] / total * 100) if total else 0,
    )

    skill_overview = skill_service.summary(db)
    preparation = question_service.summary(db)

    monthly_counts = {month: 0 for month, _ in _last_months(6)}
    for application in applications:
        key = application.applied_date.strftime("%Y-%m")
        if key in monthly_counts:
            monthly_counts[key] += 1
    monthly = [
        schemas.MonthCount(month=month, label=label, count=monthly_counts[month])
        for month, label in _last_months(6)
    ]

    skill_rows = (
        db.query(models.Skill)
        .order_by(models.Skill.progress.desc(), models.Skill.name.asc())
        .limit(8)
        .all()
    )
    skill_progress = [
        schemas.SkillProgress(
            id=skill.id,
            name=skill.name,
            proficiency=skill.proficiency,
            progress=skill.progress,
        )
        for skill in skill_rows
    ]

    now = datetime.now(timezone.utc).replace(tzinfo=None)
    upcoming = (
        db.query(models.Application)
        .filter(models.Application.interview_date.isnot(None))
        .filter(models.Application.interview_date >= now)
        .order_by(models.Application.interview_date.asc())
        .limit(5)
        .all()
    )

    # A simple, explainable readiness score from real data:
    # 40% application activity (10+ applications = full marks),
    # 30% skill progress, 30% interview preparation.
    activity = min(total / 10, 1) * 40
    readiness = round(activity + skill_overview.average_progress * 0.30 + preparation.percent * 0.30)

    return schemas.Overview(
        applications=application_overview,
        skills=skill_overview,
        preparation=preparation,
        readiness_score=min(readiness, 100),
        status_distribution=[
            schemas.StatusCount(status=status, count=count)
            for status, count in counts.items()
        ],
        monthly_applications=monthly,
        skill_progress=skill_progress,
        upcoming_interviews=upcoming,
    )
