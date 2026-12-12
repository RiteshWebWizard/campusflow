"""Business logic for skills and learning goals."""

from fastapi import HTTPException, status
from sqlalchemy import func
from sqlalchemy.orm import Session

from .. import models, schemas


def list_skills(db: Session) -> list[models.Skill]:
    return (
        db.query(models.Skill)
        .order_by(models.Skill.category.asc(), models.Skill.name.asc())
        .all()
    )


def get_skill(db: Session, skill_id: int) -> models.Skill:
    skill = db.get(models.Skill, skill_id)
    if skill is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Skill not found"
        )
    return skill


def create_skill(db: Session, payload: schemas.SkillCreate) -> models.Skill:
    duplicate = (
        db.query(models.Skill)
        .filter(func.lower(models.Skill.name) == payload.name.lower())
        .first()
    )
    if duplicate:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Skill '{payload.name}' already exists",
        )
    skill = models.Skill(**payload.model_dump())
    db.add(skill)
    db.commit()
    db.refresh(skill)
    return skill


def update_skill(
    db: Session, skill_id: int, payload: schemas.SkillUpdate
) -> models.Skill:
    skill = get_skill(db, skill_id)
    data = payload.model_dump(exclude_unset=True)
    if not data:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST, detail="No fields to update"
        )
    if "name" in data and data["name"]:
        duplicate = (
            db.query(models.Skill)
            .filter(func.lower(models.Skill.name) == data["name"].lower())
            .filter(models.Skill.id != skill_id)
            .first()
        )
        if duplicate:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"Skill '{data['name']}' already exists",
            )
    for field, value in data.items():
        setattr(skill, field, value)
    db.commit()
    db.refresh(skill)
    return skill


def delete_skill(db: Session, skill_id: int) -> None:
    skill = get_skill(db, skill_id)
    db.delete(skill)
    db.commit()


def _get_goal(db: Session, skill_id: int, goal_id: int) -> models.Goal:
    goal = (
        db.query(models.Goal)
        .filter(models.Goal.id == goal_id, models.Goal.skill_id == skill_id)
        .first()
    )
    if goal is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Goal not found"
        )
    return goal


def add_goal(db: Session, skill_id: int, payload: schemas.GoalCreate) -> models.Goal:
    get_skill(db, skill_id)
    goal = models.Goal(skill_id=skill_id, **payload.model_dump())
    db.add(goal)
    db.commit()
    db.refresh(goal)
    return goal


def update_goal(
    db: Session, skill_id: int, goal_id: int, payload: schemas.GoalUpdate
) -> models.Goal:
    goal = _get_goal(db, skill_id, goal_id)
    data = payload.model_dump(exclude_unset=True)
    for field, value in data.items():
        setattr(goal, field, value)
    db.commit()
    db.refresh(goal)
    return goal


def delete_goal(db: Session, skill_id: int, goal_id: int) -> None:
    goal = _get_goal(db, skill_id, goal_id)
    db.delete(goal)
    db.commit()


def summary(db: Session) -> schemas.SkillOverview:
    skills = db.query(models.Skill).all()
    total = len(skills)
    average = round(sum(skill.progress for skill in skills) / total) if total else 0
    by_level = {level: 0 for level in models.SKILL_LEVELS}
    for skill in skills:
        by_level[skill.proficiency] = by_level.get(skill.proficiency, 0) + 1
    return schemas.SkillOverview(
        total=total, average_progress=average, by_level=by_level
    )
