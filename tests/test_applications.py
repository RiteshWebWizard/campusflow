"""Job application CRUD, filtering and export tests."""

from datetime import datetime, timedelta, timezone

from conftest import make_application


def test_create_and_get_application(client):
    created = make_application(client)
    assert created["id"] > 0
    assert created["status"] == "Applied"
    assert created["company"] == "Acme Corp"

    response = client.get(f"/api/applications/{created['id']}")
    assert response.status_code == 200
    assert response.json()["role"] == "Backend Developer"


def test_create_application_validation(client):
    response = client.post(
        "/api/applications",
        json={"company": "", "role": "Dev", "applied_date": "2026-01-01"},
    )
    assert response.status_code == 422
    body = response.json()
    assert "detail" in body
    assert any(item["field"] == "company" for item in body["errors"])

    bad_status = client.post(
        "/api/applications",
        json={
            "company": "X",
            "role": "Y",
            "status": "Hired",
            "applied_date": "2026-01-01",
        },
    )
    assert bad_status.status_code == 422


def test_list_search_filter_sort_and_pagination(client):
    make_application(client, company="Zeta Labs", role="Data Analyst", status="Interview")
    make_application(client, company="Acme Corp", role="Backend Developer", status="Applied")
    make_application(client, company="Nova Systems", role="Frontend Developer", status="Selected")

    listing = client.get("/api/applications")
    assert listing.status_code == 200
    body = listing.json()
    assert body["total"] == 3
    assert len(body["items"]) == 3

    search = client.get("/api/applications", params={"q": "nova"}).json()
    assert search["total"] == 1
    assert search["items"][0]["company"] == "Nova Systems"

    filtered = client.get("/api/applications", params={"status": "Interview"}).json()
    assert filtered["total"] == 1
    assert filtered["items"][0]["status"] == "Interview"

    sorted_asc = client.get(
        "/api/applications", params={"sort_by": "company", "order": "asc"}
    ).json()
    assert [item["company"] for item in sorted_asc["items"]] == [
        "Acme Corp",
        "Nova Systems",
        "Zeta Labs",
    ]

    paged = client.get("/api/applications", params={"page": 2, "page_size": 2}).json()
    assert paged["total"] == 3
    assert paged["pages"] == 2
    assert len(paged["items"]) == 1

    invalid_filter = client.get("/api/applications", params={"status": "Hired"})
    assert invalid_filter.status_code == 422


def test_update_application_persists(client):
    created = make_application(client)
    response = client.put(
        f"/api/applications/{created['id']}",
        json={
            "status": "Shortlisted",
            "interview_date": "2026-03-01T10:30:00Z",
            "notes": "Round 1 scheduled.",
        },
    )
    assert response.status_code == 200
    updated = response.json()
    assert updated["status"] == "Shortlisted"
    assert updated["interview_date"].startswith("2026-03-01T10:30:00")
    assert client.get(f"/api/applications/{created['id']}").json()["status"] == "Shortlisted"


def test_update_missing_application_returns_404(client):
    response = client.put("/api/applications/9999", json={"status": "Selected"})
    assert response.status_code == 404


def test_delete_application(client):
    created = make_application(client)
    assert client.delete(f"/api/applications/{created['id']}").status_code == 204
    assert client.get(f"/api/applications/{created['id']}").status_code == 404
    assert client.delete(f"/api/applications/{created['id']}").status_code == 404


def test_upcoming_interviews(client):
    soon = datetime.now(timezone.utc) + timedelta(days=10)
    make_application(
        client,
        company="Soon Ltd",
        status="Interview",
        interview_date=soon.isoformat(),
    )
    make_application(client, company="No Interview Ltd")
    response = client.get("/api/applications/upcoming", params={"days": 365})
    assert response.status_code == 200
    companies = [item["company"] for item in response.json()]
    assert companies == ["Soon Ltd"]


def test_csv_export(client):
    make_application(client, company="Export Inc")
    response = client.get("/api/applications/export/csv")
    assert response.status_code == 200
    assert response.headers["content-type"].startswith("text/csv")
    assert "attachment" in response.headers["content-disposition"]
    lines = response.text.strip().splitlines()
    assert lines[0].startswith("ID,Company,Role,Location,Status")
    assert "Export Inc" in response.text
