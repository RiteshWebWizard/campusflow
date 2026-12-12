"""Skill and learning goal endpoints."""

from fastapi import APIRouter, Depends, Response, status
from sqlalchemy.orm import Session

from .. import schemas
from ..database import get_db
from ..services import skills as service

router = APIRouter(prefix="/skills", tags=["Skills"])


@router.get("", response_model=list[schemas.SkillOut], summary="List skills")
def list_skills(db: Session = Depends(get_db)):
    return service.list_skills(db)


@router.post("", response_model=schemas.SkillOut, status_code=status.HTTP_201_CREATED)
def create_skill(payload: schemas.SkillCreate, db: Session = Depends(get_db)):
    return service.create_skill(db, payload)


@router.get("/{skill_id}", response_model=schemas.SkillOut)
def get_skill(skill_id: int, db: Session = Depends(get_db)):
    return service.get_skill(db, skill_id)


@router.put("/{skill_id}", response_model=schemas.SkillOut)
def update_skill(
    skill_id: int, payload: schemas.SkillUpdate, db: Session = Depends(get_db)
):
    return service.update_skill(db, skill_id, payload)


@router.delete("/{skill_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_skill(skill_id: int, db: Session = Depends(get_db)):
    service.delete_skill(db, skill_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post(
    "/{skill_id}/goals",
    response_model=schemas.GoalOut,
    status_code=status.HTTP_201_CREATED,
)
def add_goal(skill_id: int, payload: schemas.GoalCreate, db: Session = Depends(get_db)):
    return service.add_goal(db, skill_id, payload)


@router.patch("/{skill_id}/goals/{goal_id}", response_model=schemas.GoalOut)
def update_goal(
    skill_id: int,
    goal_id: int,
    payload: schemas.GoalUpdate,
    db: Session = Depends(get_db),
):
    return service.update_goal(db, skill_id, goal_id, payload)


@router.delete(
    "/{skill_id}/goals/{goal_id}", status_code=status.HTTP_204_NO_CONTENT
)
def delete_goal(skill_id: int, goal_id: int, db: Session = Depends(get_db)):
    service.delete_goal(db, skill_id, goal_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
