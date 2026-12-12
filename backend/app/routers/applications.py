"""Job application endpoints."""

from fastapi import APIRouter, Depends, Query, Response, status
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session

from .. import schemas
from ..database import get_db
from ..services import applications as service

router = APIRouter(prefix="/applications", tags=["Applications"])


@router.get("", response_model=schemas.ApplicationPage, summary="List applications")
def list_applications(
    db: Session = Depends(get_db),
    q: str | None = Query(default=None, max_length=120, description="Search company, role or location"),
    status_filter: str | None = Query(default=None, alias="status", description="Filter by status"),
    sort_by: str = Query(default="applied_date"),
    order: str = Query(default="desc", pattern="^(asc|desc)$"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
):
    items, total = service.list_applications(
        db,
        q=q,
        status_filter=status_filter,
        sort_by=sort_by,
        order=order,
        page=page,
        page_size=page_size,
    )
    return service.paginate(items, total, page, page_size)


@router.get("/upcoming", response_model=list[schemas.ApplicationOut], summary="Upcoming interviews")
def upcoming_interviews(
    days: int = Query(default=30, ge=1, le=365),
    limit: int = Query(default=5, ge=1, le=50),
    db: Session = Depends(get_db),
):
    return service.upcoming_interviews(db, days=days, limit=limit)


@router.get("/export/csv", summary="Export applications as CSV")
def export_csv(
    q: str | None = Query(default=None, max_length=120),
    status_filter: str | None = Query(default=None, alias="status"),
    db: Session = Depends(get_db),
):
    csv_text = service.export_csv(db, q=q, status_filter=status_filter)
    return StreamingResponse(
        iter([csv_text]),
        media_type="text/csv",
        headers={"Content-Disposition": 'attachment; filename="campusflow-applications.csv"'},
    )


@router.post("", response_model=schemas.ApplicationOut, status_code=status.HTTP_201_CREATED)
def create_application(payload: schemas.ApplicationCreate, db: Session = Depends(get_db)):
    return service.create_application(db, payload)


@router.get("/{application_id}", response_model=schemas.ApplicationOut)
def get_application(application_id: int, db: Session = Depends(get_db)):
    return service.get_application(db, application_id)


@router.put("/{application_id}", response_model=schemas.ApplicationOut)
def update_application(
    application_id: int, payload: schemas.ApplicationUpdate, db: Session = Depends(get_db)
):
    return service.update_application(db, application_id, payload)


@router.delete("/{application_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_application(application_id: int, db: Session = Depends(get_db)):
    service.delete_application(db, application_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
