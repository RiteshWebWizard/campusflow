# CampusFlow

**Student Career & Placement Management Platform**

CampusFlow is a full-stack web application that helps college students run their placement season: track job applications, schedule interview reminders, build technical skills with learning goals, work through a curated interview question bank, keep a resume and profile ready, and follow placement analytics built only from their own data.

The app is a single FastAPI service that serves the REST API and the static frontend from the same origin. All data is stored in SQLite through SQLAlchemy. No data is mocked in the UI.

![Dashboard](docs/screenshots/dashboard.png)

---

## Contents

- [Features](#features)
- [Screenshots](#screenshots)
- [Technology stack](#technology-stack)
- [Project structure](#project-structure)
- [Installation](#installation)
- [Run locally](#run-locally)
- [Environment variables](#environment-variables)
- [API documentation](#api-documentation)
- [Database schema](#database-schema)
- [Database migrations](#database-migrations)
- [Testing](#testing)
- [Deployment](#deployment)
- [Publish to GitHub](#publish-to-github)
- [Known limitations](#known-limitations)
- [License](#license)

---

## Features

### Dashboard
- Live counts for applications, interviews, skills and interview preparation.
- Placement readiness score computed from stored records.
- Application volume chart (last 6 months), status doughnut, skill progress and preparation progress.
- Upcoming interview reminders for the next 30 days.

### Job application tracker
- Create, edit and delete applications.
- Fields: company, role, location, application date, interview date and time, status and notes.
- Statuses: Applied, Shortlisted, Interview, Selected, Rejected.
- Search across company, role and location.
- Filter by status; sort by applied date, company, role, status or interview date, ascending or descending.
- Server-side pagination.
- Upcoming interview reminders.
- CSV export of the filtered result set.

### Skill tracker
- Add technical skills with a category, proficiency level and learning progress.
- Proficiency levels: Beginner, Intermediate, Advanced, Expert.
- Progress from 0 to 100 percent.
- Learning goals per skill with optional target dates, completion toggles and deletion.
- Skills are unique by name (case-insensitive) and cannot be duplicated.

### Interview preparation
- Starter bank of 80 questions across Python, Java, SQL, DSA, HTML, CSS, JavaScript and HR.
- Difficulty labels and a short answer hint for each question.
- Category tabs with per-category completion percentages.
- Search, completion filter and mark-as-complete with persisted timestamps.

### Student profile
- Personal details, education details and portfolio links.
- Live profile preview card.
- Resume upload with extension and size validation (PDF, DOC, DOCX; max 2 MB).
- Resume download and deletion; new uploads replace the old file safely on disk.

### Analytics
- Application status distribution.
- Six-month application trend.
- Skill development progress.
- Interview preparation progress by category.
- Response and selection rates from real records.

### Platform
- Dark-first responsive design for mobile, tablet and desktop.
- Semantic HTML, labelled controls, keyboard focus styles and skip link.
- Loading skeletons, empty states, inline field errors, toasts and retry states.
- Every CRUD operation is validated on the server with Pydantic and persisted in SQLite.

---

## Screenshots

| Dashboard | Applications |
| --- | --- |
| ![Dashboard](docs/screenshots/dashboard.png) | ![Applications](docs/screenshots/applications.png) |

| Skills | Interview preparation |
| --- | --- |
| ![Skills](docs/screenshots/skills.png) | ![Interview preparation](docs/screenshots/interview.png) |

| Profile | Analytics |
| --- | --- |
| ![Profile](docs/screenshots/profile.png) | ![Analytics](docs/screenshots/analytics.png) |

The screenshots above were captured from the running local app with test records. The app starts empty and reads your own data.

---

## Technology stack

| Layer | Tools |
| --- | --- |
| Frontend | HTML5, CSS3, vanilla JavaScript (ES modules), Chart.js 4 |
| Backend | Python 3.12+, FastAPI, Pydantic v2, SQLAlchemy 2 |
| Database | SQLite with relational constraints and indexes |
| Migrations | Alembic |
| Testing | Pytest, FastAPI TestClient, HTTPX |
| Tooling | Git, requirements.txt, .env configuration |

---

## Project structure

```
campusflow/
├── backend/
│   ├── alembic/
│   │   ├── env.py
│   │   ├── script.py.mako
│   │   └── versions/
│   │       └── 0001_initial.py
│   ├── alembic.ini
│   ├── app/
│   │   ├── __init__.py
│   │   ├── config.py            # environment settings
│   │   ├── database.py          # engine, session, base, get_db
│   │   ├── main.py              # FastAPI app, error handlers, static mount
│   │   ├── models.py            # SQLAlchemy models
│   │   ├── schemas.py           # Pydantic request/response models
│   │   ├── seed.py              # seeds the question bank once
│   │   ├── data/
│   │   │   ├── __init__.py
│   │   │   └── questions.py     # 80 starter questions
│   │   ├── routers/
│   │   │   ├── analytics.py
│   │   │   ├── applications.py
│   │   │   ├── profile.py
│   │   │   ├── questions.py
│   │   │   └── skills.py
│   │   └── services/
│   │       ├── analytics.py
│   │       ├── applications.py
│   │       ├── profile.py
│   │       ├── questions.py
│   │       └── skills.py
│   └── uploads/.gitkeep         # uploaded resumes (git-ignored)
├── frontend/
│   ├── assets/favicon.svg
│   ├── css/styles.css
│   ├── index.html
│   └── js/
│       ├── api.js               # fetch wrapper and API methods
│       ├── app.js               # hash router and app shell
│       ├── application-form.js  # shared create/edit modal
│       ├── charts.js            # Chart.js theme helpers
│       ├── utils.js             # formatting, toasts, modals, states
│       └── pages/
│           ├── analytics.js
│           ├── applications.js
│           ├── dashboard.js
│           ├── interview.js
│           ├── profile.js
│           └── skills.js
├── docs/screenshots/
├── tests/
│   ├── conftest.py
│   ├── test_analytics.py
│   ├── test_applications.py
│   ├── test_health.py
│   ├── test_profile.py
│   ├── test_questions.py
│   └── test_skills.py
├── .env.example
├── .gitignore
├── LICENSE
├── pytest.ini
├── render.yaml
├── README.md
└── requirements.txt
```

---

## Installation

Requirements: Python 3.12 or newer, Git.

```bash
git clone https://github.com/RiteshWebWizard/campusflow.git
cd campusflow

# create and activate a virtual environment
python -m venv .venv

# Windows (Git Bash / PowerShell)
source .venv/Scripts/activate
# macOS / Linux
source .venv/bin/activate

# install dependencies
pip install -r requirements.txt

# create your local configuration
cp .env.example .env      # Windows: copy .env.example .env
```

`requirements.txt` is pinned to tested versions.

---

## Run locally

Start the API and the frontend together:

```bash
cd backend
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

Open:

| URL | Purpose |
| --- | --- |
| `http://127.0.0.1:8000/` | CampusFlow web app |
| `http://127.0.0.1:8000/api/docs` | Swagger UI |
| `http://127.0.0.1:8000/api/redoc` | ReDoc |
| `http://127.0.0.1:8000/api/health` | Health check |

On first start CampusFlow creates the SQLite database at `backend/campusflow.db`, creates the tables and seeds the 80 interview questions. Stop and start the server again: all records remain.

To run the frontend as a separate static site during frontend-only work, serve it with any static server and set `window.CAMPUSFLOW_API_BASE` in `frontend/index.html` to the API origin (for example `http://127.0.0.1:8000/api`). Add that origin to `CORS_ORIGINS` in `.env`. The default single-server setup needs no CORS configuration.

---

## Environment variables

Copy `.env.example` to `.env`. Values are read by `backend/app/config.py`.

| Variable | Default | Description |
| --- | --- | --- |
| `APP_NAME` | `CampusFlow` | Display name used by the API |
| `ENVIRONMENT` | `development` | Environment label |
| `DEBUG` | `false` | Enables debug logging |
| `DATABASE_URL` | `sqlite:///./campusflow.db` | SQLAlchemy database URL (relative SQLite files resolve to `backend/`) |
| `UPLOAD_DIR` | `./uploads` | Folder for uploaded resumes |
| `MAX_RESUME_SIZE_MB` | `2` | Maximum resume size in MB |
| `ALLOWED_RESUME_EXTENSIONS` | `.pdf,.doc,.docx` | Comma-separated allowed extensions |
| `CORS_ORIGINS` | `*` | Comma-separated allowed origins, or `*` |
| `FRONTEND_DIR` | `../frontend` | Folder served by the backend |

Relative paths are resolved against the `backend` directory. Secrets belong in `.env`; that file is git-ignored. No credentials are stored in source code.

---

## API documentation

Base path: `/api`. Request and response bodies are JSON. Resume upload uses `multipart/form-data`. Swagger UI is available at `/api/docs`.

### System

| Method | Path | Description |
| --- | --- | --- |
| GET | `/api/health` | Service and database status |

### Applications

| Method | Path | Description |
| --- | --- | --- |
| GET | `/api/applications` | List applications |
| POST | `/api/applications` | Create an application (`201`) |
| GET | `/api/applications/{id}` | Read one application |
| PUT | `/api/applications/{id}` | Update fields (partial payloads allowed) |
| DELETE | `/api/applications/{id}` | Delete (`204`) |
| GET | `/api/applications/upcoming?days=30&limit=5` | Upcoming interviews |
| GET | `/api/applications/export/csv` | CSV export (filtered) |

`GET /api/applications` query parameters:

| Parameter | Type | Default | Notes |
| --- | --- | --- | --- |
| `q` | string | – | Case-insensitive search on company, role, location |
| `status` | string | – | One of the five statuses |
| `sort_by` | string | `applied_date` | `applied_date`, `company`, `role`, `status`, `created_at`, `interview_date` |
| `order` | string | `desc` | `asc` or `desc` |
| `page` | integer | `1` | 1-based |
| `page_size` | integer | `20` | 1–100 |

Example response:

```json
{
  "items": [
    {
      "id": 1,
      "company": "Infosys",
      "role": "Systems Engineer",
      "location": "Pune",
      "status": "Shortlisted",
      "applied_date": "2026-11-05",
      "interview_date": "2026-12-18T09:30:00Z",
      "notes": "Aptitude round cleared.",
      "created_at": "2026-12-12T12:00:00+00:00",
      "updated_at": "2026-12-12T12:00:00+00:00"
    }
  ],
  "total": 1,
  "page": 1,
  "page_size": 20,
  "pages": 1
}
```

### Skills and goals

| Method | Path | Description |
| --- | --- | --- |
| GET | `/api/skills` | List skills with goals |
| POST | `/api/skills` | Create a skill (`201`, `409` on duplicate name) |
| GET | `/api/skills/{id}` | Read one skill |
| PUT | `/api/skills/{id}` | Update a skill |
| DELETE | `/api/skills/{id}` | Delete a skill and its goals (`204`) |
| POST | `/api/skills/{id}/goals` | Add a learning goal (`201`) |
| PATCH | `/api/skills/{id}/goals/{goal_id}` | Update or complete a goal |
| DELETE | `/api/skills/{id}/goals/{goal_id}` | Delete a goal (`204`) |

### Interview preparation

| Method | Path | Description |
| --- | --- | --- |
| GET | `/api/questions?category=Python&completed=true&search=decorator` | List and filter questions |
| GET | `/api/questions/summary` | Overall and per-category progress |
| PATCH | `/api/questions/{id}` | Set `{"is_completed": true}` |

### Profile and resume

| Method | Path | Description |
| --- | --- | --- |
| GET | `/api/profile` | Get the profile (created on first read) |
| PUT | `/api/profile` | Update profile fields |
| POST | `/api/profile/resume` | Upload a resume (`201`) |
| GET | `/api/profile/resume` | Download the resume |
| DELETE | `/api/profile/resume` | Delete the resume (`204`) |

### Analytics

| Method | Path | Description |
| --- | --- | --- |
| GET | `/api/analytics/overview` | Applications, skills, preparation, readiness, charts data and upcoming interviews |

### Errors

| Status | When |
| --- | --- |
| `400` | Empty file, bad update payload, unsupported resume type |
| `404` | Missing record or resume |
| `409` | Duplicate skill name |
| `413` | Resume larger than the limit |
| `422` | Validation error; body contains `detail` and `errors[]` with `field` and `message` |
| `500` | Unhandled server error; a generic message is returned and the error is logged |

Example validation error:

```json
{
  "detail": "Some fields are invalid. Check your input and try again.",
  "errors": [{ "field": "company", "message": "String should have at least 1 character" }]
}
```

---

## Database schema

SQLite database, five tables, foreign keys enforced with `PRAGMA foreign_keys=ON`.

```
profiles  (single row, id = 1)
  id, full_name, email, phone, location, headline, bio,
  college, degree, branch, graduation_year, cgpa,
  github_url, linkedin_url, portfolio_url,
  resume_filename, resume_stored_name, resume_size, resume_uploaded_at,
  created_at, updated_at

applications
  id (PK), company, role, location, status, applied_date, interview_date,
  notes, created_at, updated_at
  indexes: company, role, status, applied_date, interview_date

skills
  id (PK), name, category, proficiency, progress, notes, created_at, updated_at
  index: name

goals
  id (PK), skill_id (FK -> skills.id ON DELETE CASCADE), title,
  target_date, is_completed, created_at

questions
  id (PK), category, difficulty, prompt, answer_hint,
  is_completed, completed_at, created_at
  indexes: category, is_completed
```

Relationships:

- One skill has many goals. Deleting a skill deletes its goals.
- The profile is a singleton row. Resume files live in `UPLOAD_DIR`; only the file name and metadata are stored in the database.

Readiness score (computed, not stored):

```
readiness = min(100, round(min(total_applications / 10, 1) * 40
                        + average_skill_progress * 0.30
                        + preparation_percent * 0.30))
```

Response rate = (Shortlisted + Interview + Selected + Rejected) / total applications. Selection rate = Selected / total applications.

---

## Database migrations

Alembic is configured for versioned schema changes. The app also creates missing tables at startup, which keeps the first local run simple. For a managed database, run migrations explicitly.

```bash
cd backend
alembic upgrade head          # apply all migrations
alembic current               # show the current revision
alembic revision --autogenerate -m "add new table"
alembic downgrade -1          # roll back one revision
```

If the tables already exist from automatic creation, stamp the baseline once instead of re-running it:

```bash
alembic stamp head
```

Migration files live in `backend/alembic/versions/`. The environment reads `DATABASE_URL` from the app settings.

---

## Testing

The suite uses an isolated temporary SQLite database and cleans data between tests. It does not touch your development database.

```bash
# from the project root
python -m pytest
```

Covered areas: health and OpenAPI routes, application CRUD, validation errors, search/filter/sort/pagination, upcoming interviews, CSV export, skill CRUD, duplicate detection, goals and cascade deletion, the seeded question bank, completion toggles, preparation summary, profile updates and validation, resume upload/download/delete plus rejection of wrong types and oversized files, and analytics aggregation.

Latest local result: `29 passed`.

Useful options:

```bash
python -m pytest -v
python -m pytest tests/test_applications.py
python -m pytest -k resume
```

---

## Deployment

The project is ready for a single-service deployment: FastAPI serves `/api/*` and the static frontend, so there is no CORS or second host to configure. `render.yaml` contains a free-tier Render blueprint.

### Render (free tier)

1. Push the repository to GitHub (commands below).
2. In Render, choose **New → Blueprint**, connect the repository and apply `render.yaml`.
   Or create a **Web Service** manually with:
   - Build command: `pip install -r requirements.txt`
   - Start command: `cd backend && uvicorn app.main:app --host 0.0.0.0 --port $PORT`
   - Health check path: `/api/health`
   - Python version: `3.12.4`
3. Set the environment variables: `ENVIRONMENT=production`, `DEBUG=false`, `DATABASE_URL=sqlite:///./campusflow.db`, `UPLOAD_DIR=./uploads`, `CORS_ORIGINS=*`, `FRONTEND_DIR=../frontend`, `MAX_RESUME_SIZE_MB=2`.
4. Deploy and wait for the health check.
5. Open `https://<service>.onrender.com/` and `/api/docs`.

### Other hosts

- **Railway / Fly.io / PythonAnywhere**: use the same build and start commands. Expose `$PORT` when the platform provides it.
- **Split hosting** (frontend on Netlify/Vercel, API on Render): deploy `frontend/` as a static site and set `window.CAMPUSFLOW_API_BASE` in `frontend/index.html` to the API origin, for example `https://campusflow-api.onrender.com/api`. Add that frontend origin to `CORS_ORIGINS`.

### Important deployment note

This repository was **not deployed to a live cloud account**. The steps above are written from the configuration in `render.yaml` and were not verified against a running Render service.

SQLite on free hosting uses an ephemeral filesystem. Data and uploaded resumes can be lost when the service restarts or redeploys. For lasting data:

- attach a persistent disk on the host (for example `/var/data` on Render), then set
  `DATABASE_URL=sqlite:////var/data/campusflow.db` and `UPLOAD_DIR=/var/data/uploads`; or
- move to a managed PostgreSQL database by changing `DATABASE_URL` and installing a PostgreSQL driver (`psycopg[binary]`). The SQLAlchemy models need no changes for this.

---

## Publish to GitHub

```bash
# from the campusflow folder
git init
git add .
git commit -m "CampusFlow: student career and placement management platform"
git branch -M main
git remote add origin https://github.com/<your-username>/campusflow.git
git push -u origin main
```

`campusflow.db`, `.env`, uploads and virtual environments are excluded by `.gitignore`. Never commit `.env`.

---

## Known limitations

- Single-student workspace: the profile is one row and there is no authentication or multi-user separation. Add auth before hosting personal data publicly.
- SQLite is ideal for one user and small deployments. It has limited write concurrency compared with PostgreSQL.
- Free-tier hosting uses ephemeral storage; see the deployment note for a persistent disk.
- Resume files are stored on the local disk, not object storage. Validation checks the extension and size, not the file contents.
- Chart.js and the web fonts load from public CDNs. Without internet access the charts show a fallback message and system fonts are used.
- Question bank answers are short hints, not full model answers; questions are seeded once and are not editable through the UI (the API exposes only completion updates).
- CSV export has no column selection or date-range filters; it exports the current search and status filter.
- No email or calendar reminders; upcoming interviews are shown in the app only.
- Automated tests cover the API. The UI was checked manually against the running server; there are no browser end-to-end tests.

---

## License

MIT. See [LICENSE](LICENSE).
