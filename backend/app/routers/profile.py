"""Student profile and resume endpoints."""

from fastapi import APIRouter, Depends, File, Response, UploadFile, status
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from .. import schemas
from ..config import settings
from ..database import get_db
from ..services import profile as service

router = APIRouter(prefix="/profile", tags=["Profile"])


@router.get("", response_model=schemas.ProfileOut)
def get_profile(db: Session = Depends(get_db)):
    return service.get_or_create_profile(db)


@router.put("", response_model=schemas.ProfileOut)
def update_profile(payload: schemas.ProfileUpdate, db: Session = Depends(get_db)):
    return service.update_profile(db, payload)


@router.post("/resume", response_model=schemas.ProfileOut, status_code=status.HTTP_201_CREATED, summary="Upload resume")
async def upload_resume(
    file: UploadFile = File(...), db: Session = Depends(get_db)
):
    content = await file.read(settings.max_resume_bytes + 1)
    return service.save_resume(db, file, content)


@router.get("/resume", summary="Download resume")
def download_resume(db: Session = Depends(get_db)):
    path, filename = service.resume_path(db)
    return FileResponse(
        path,
        filename=filename,
        media_type="application/octet-stream",
    )


@router.delete("/resume", status_code=status.HTTP_204_NO_CONTENT)
def delete_resume(db: Session = Depends(get_db)):
    service.delete_resume(db)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
