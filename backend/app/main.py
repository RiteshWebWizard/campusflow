"""CampusFlow FastAPI application entry point."""

import logging
from contextlib import asynccontextmanager
from datetime import datetime, timezone

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from sqlalchemy import text

from .config import settings
from .database import SessionLocal, init_db
from .routers import analytics, applications, profile, questions, skills
from .seed import seed_questions

logging.basicConfig(
    level=logging.DEBUG if settings.debug else logging.INFO,
    format="%(asctime)s %(levelname)s %(name)s: %(message)s",
)
logger = logging.getLogger("campusflow")


@asynccontextmanager
async def lifespan(_app: FastAPI):
    init_db()
    with SessionLocal() as db:
        seeded = seed_questions(db)
    if seeded:
        logger.info("Question bank seeded with %s questions", seeded)
    logger.info("CampusFlow API ready (%s)", settings.environment)
    yield


app = FastAPI(
    title="CampusFlow API",
    description=(
        "REST API for the CampusFlow student career and placement platform. "
        "Track job applications, skills, learning goals, interview preparation "
        "and placement analytics."
    ),
    version=settings.app_version,
    docs_url="/api/docs",
    redoc_url="/api/redoc",
    openapi_url="/api/openapi.json",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["Content-Disposition"],
)


@app.exception_handler(RequestValidationError)
async def validation_exception_handler(_request: Request, exc: RequestValidationError):
    errors = []
    for error in exc.errors():
        location = ".".join(str(part) for part in error.get("loc", []) if part != "body")
        errors.append({"field": location, "message": error.get("msg", "Invalid value")})
    return JSONResponse(
        status_code=422,
        content={
            "detail": "Some fields are invalid. Check your input and try again.",
            "errors": errors,
        },
    )


@app.exception_handler(Exception)
async def unhandled_exception_handler(_request: Request, exc: Exception):
    logger.exception("Unhandled error: %s", exc)
    return JSONResponse(
        status_code=500,
        content={"detail": "Something went wrong on the server. Please try again."},
    )


@app.get("/api/health", tags=["System"], summary="Health check")
def health():
    database_ok = True
    try:
        with SessionLocal() as db:
            db.execute(text("SELECT 1"))
    except Exception:  # pragma: no cover - only on broken database
        database_ok = False
    return {
        "status": "ok" if database_ok else "degraded",
        "app": settings.app_name,
        "version": settings.app_version,
        "database": "ok" if database_ok else "unavailable",
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }


app.include_router(applications.router, prefix="/api")
app.include_router(skills.router, prefix="/api")
app.include_router(questions.router, prefix="/api")
app.include_router(profile.router, prefix="/api")
app.include_router(analytics.router, prefix="/api")

# Serve the static frontend from the same origin in production.
if settings.frontend_path.is_dir():
    app.mount(
        "/",
        StaticFiles(directory=str(settings.frontend_path), html=True),
        name="frontend",
    )
    logger.info("Serving frontend from %s", settings.frontend_path)
