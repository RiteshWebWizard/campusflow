"""Skill tracker and learning goal tests."""


def create_skill(client, **overrides):
    payload = {
        "name": "Python",
        "category": "Programming",
        "proficiency": "Intermediate",
        "progress": 55,
        "notes": "Working through advanced topics.",
    }
    payload.update(overrides)
    response = client.post("/api/skills", json=payload)
    assert response.status_code == 201, response.text
    return response.json()


def test_create_list_update_delete_skill(client):
    skill = create_skill(client)
    assert skill["goals"] == []

    listing = client.get("/api/skills").json()
    assert len(listing) == 1

    updated = client.put(
        f"/api/skills/{skill['id']}",
        json={"progress": 80, "proficiency": "Advanced"},
    )
    assert updated.status_code == 200
    assert updated.json()["progress"] == 80
    assert client.get(f"/api/skills/{skill['id']}").json()["proficiency"] == "Advanced"

    assert client.delete(f"/api/skills/{skill['id']}").status_code == 204
    assert client.get(f"/api/skills/{skill['id']}").status_code == 404


def test_skill_validation_and_duplicates(client):
    create_skill(client)
    duplicate = client.post("/api/skills", json={"name": "python"})
    assert duplicate.status_code == 409

    invalid = client.post("/api/skills", json={"name": "Rust", "progress": 120})
    assert invalid.status_code == 422

    missing = client.post("/api/skills", json={"name": ""})
    assert missing.status_code == 422


def test_learning_goals_workflow(client):
    skill = create_skill(client)
    created = client.post(
        f"/api/skills/{skill['id']}/goals",
        json={"title": "Finish decorators chapter", "target_date": "2026-04-01"},
    )
    assert created.status_code == 201
    goal = created.json()
    assert goal["is_completed"] is False

    completed = client.patch(
        f"/api/skills/{skill['id']}/goals/{goal['id']}",
        json={"is_completed": True},
    )
    assert completed.status_code == 200
    assert completed.json()["is_completed"] is True

    detail = client.get(f"/api/skills/{skill['id']}").json()
    assert len(detail["goals"]) == 1
    assert detail["goals"][0]["is_completed"] is True

    assert (
        client.delete(f"/api/skills/{skill['id']}/goals/{goal['id']}").status_code == 204
    )
    assert client.get(f"/api/skills/{skill['id']}").json()["goals"] == []


def test_goal_requires_existing_skill(client):
    response = client.post("/api/skills/999/goals", json={"title": "Ghost goal"})
    assert response.status_code == 404


def test_deleting_skill_removes_goals(client):
    skill = create_skill(client)
    client.post(f"/api/skills/{skill['id']}/goals", json={"title": "Goal A"})
    client.delete(f"/api/skills/{skill['id']}")
    assert client.patch(
        f"/api/skills/{skill['id']}/goals/1", json={"is_completed": True}
    ).status_code == 404
