"""Analytics aggregation tests against real stored data."""

from datetime import date

from conftest import make_application


def test_empty_analytics(client):
    overview = client.get("/api/analytics/overview").json()
    assert overview["applications"]["total"] == 0
    assert overview["applications"]["response_rate"] == 0
    assert len(overview["monthly_applications"]) == 6
    assert overview["skills"]["total"] == 0
    assert overview["preparation"]["total"] > 0
    assert 0 <= overview["readiness_score"] <= 100


def test_analytics_reflects_data(client):
    today = date.today().isoformat()
    make_application(client, company="A", status="Applied", applied_date=today)
    make_application(client, company="B", status="Interview", applied_date=today)
    make_application(client, company="C", status="Selected", applied_date=today)
    make_application(client, company="D", status="Rejected", applied_date=today)

    client.post(
        "/api/skills",
        json={"name": "Python", "proficiency": "Advanced", "progress": 80},
    )
    question = client.get("/api/questions").json()[0]
    client.patch(f"/api/questions/{question['id']}", json={"is_completed": True})

    overview = client.get("/api/analytics/overview").json()
    apps = overview["applications"]
    assert apps["total"] == 4
    assert apps["interview"] == 1
    assert apps["selected"] == 1
    assert apps["active"] == 2
    assert apps["response_rate"] == 75
    assert apps["selection_rate"] == 25

    distribution = {row["status"]: row["count"] for row in overview["status_distribution"]}
    assert distribution["Applied"] == 1
    assert distribution["Rejected"] == 1

    current_month = next(
        row for row in overview["monthly_applications"] if row["month"] == today[:7]
    )
    assert current_month["count"] == 4

    assert overview["skills"]["total"] == 1
    assert overview["skills"]["average_progress"] == 80
    assert overview["skills"]["by_level"]["Advanced"] == 1
    assert overview["preparation"]["completed"] == 1
    assert overview["skill_progress"][0]["name"] == "Python"


def test_upcoming_interviews_in_overview(client):
    make_application(
        client,
        company="Future Corp",
        status="Interview",
        interview_date="2099-06-01T10:00:00Z",
    )
    overview = client.get("/api/analytics/overview").json()
    assert overview["upcoming_interviews"][0]["company"] == "Future Corp"
