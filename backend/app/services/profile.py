"""Student profile and resume file handling."""

import re
import uuid
from datetime import datetime, timezone
from pathlib import Path

from fastapi import HTTPException, UploadFile, status
from sqlalchemy.orm import Session

from .. import models, schemas
from ..config import settings


def get_or_create_profile(db: Session) -> models.Profile:
    profile = db.get(models.Profile, 1)
    if profile is None:
        profile = models.Profile(id=1)
        db.add(profile)
        db.commit()
        db.refresh(profile)
    return profile


def update_profile(db: Session, payload: schemas.ProfileUpdate) -> models.Profile:
    profile = get_or_create_profile(db)
    for field, value in payload.model_dump().items():
        setattr(profile, field, value)
    db.commit()
    db.refresh(profile)
    return profile


def _safe_filename(name: str | None) -> str:
    requested = Path(name or "resume").name
    cleaned = re.sub(r"[^A-Za-z0-9._-]", "_", requested).strip("._")
    return cleaned[:120] or "resume.pdf"


def _remove_file(stored_name: str | None) -> None:
    if not stored_name:
        return
    path = settings.upload_path / Path(stored_name).name
    if path.is_file():
        path.unlink(missing_ok=True)


def save_resume(db: Session, upload: UploadFile, content: bytes) -> models.Profile:
    profile = get_or_create_profile(db)
    original = _safe_filename(upload.filename)
    suffix = Path(original).suffix.lower()

    if suffix not in settings.allowed_extensions:
        allowed = ", ".join(sorted(settings.allowed_extensions))
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unsupported file type. Allowed types: {allowed}",
        )
    if not content:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST, detail="The uploaded file is empty"
        )
    if len(content) > settings.max_resume_bytes:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail=f"File is larger than {settings.max_resume_size_mb} MB",
        )

    stored_name = f"{uuid.uuid4().hex}{suffix}"
    target = settings.upload_path / stored_name
    target.write_bytes(content)

    _remove_file(profile.resume_stored_name)
    profile.resume_filename = original
    profile.resume_stored_name = stored_name
    profile.resume_size = len(content)
    profile.resume_uploaded_at = datetime.now(timezone.utc).replace(tzinfo=None)
    db.commit()
    db.refresh(profile)
    return profile


def resume_path(db: Session) -> tuple[Path, str]:
    profile = get_or_create_profile(db)
    if not profile.resume_stored_name:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="No resume uploaded"
        )
    path = settings.upload_path / Path(profile.resume_stored_name).name
    if not path.is_file():
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Resume file is missing on the server",
        )
    return path, profile.resume_filename or path.name


def delete_resume(db: Session) -> None:
    profile = get_or_create_profile(db)
    if not profile.resume_stored_name:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="No resume uploaded"
        )
    _remove_file(profile.resume_stored_name)
    profile.resume_filename = None
    profile.resume_stored_name = None
    profile.resume_size = None
    profile.resume_uploaded_at = None
    db.commit()
