"""Analytics endpoint computed from stored data."""

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from .. import schemas
from ..database import get_db
from ..services import analytics as service

router = APIRouter(prefix="/analytics", tags=["Analytics"])


@router.get("/overview", response_model=schemas.Overview, summary="Aggregated statistics")
def overview(db: Session = Depends(get_db)):
    return service.overview(db)
