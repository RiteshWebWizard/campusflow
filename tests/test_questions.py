"""Interview question bank tests."""

CATEGORIES = ["Python", "Java", "SQL", "DSA", "HTML", "CSS", "JavaScript", "HR"]


def test_question_bank_is_seeded(client):
    questions = client.get("/api/questions").json()
    assert len(questions) >= 70
    assert {question["category"] for question in questions} == set(CATEGORIES)


def test_filter_and_search_questions(client):
    python = client.get("/api/questions", params={"category": "Python"}).json()
    assert python and all(item["category"] == "Python" for item in python)

    search = client.get("/api/questions", params={"search": "decorator"}).json()
    assert any("decorator" in item["prompt"].lower() for item in search)

    assert client.get("/api/questions", params={"category": "COBOL"}).status_code == 422


def test_toggle_question_completion(client):
    question = client.get("/api/questions", params={"category": "SQL"}).json()[0]
    assert question["is_completed"] is False

    completed = client.patch(
        f"/api/questions/{question['id']}", json={"is_completed": True}
    )
    assert completed.status_code == 200
    body = completed.json()
    assert body["is_completed"] is True
    assert body["completed_at"] is not None

    stored = client.get("/api/questions", params={"completed": True}).json()
    assert any(item["id"] == question["id"] for item in stored)

    reopened = client.patch(
        f"/api/questions/{question['id']}", json={"is_completed": False}
    )
    assert reopened.json()["completed_at"] is None


def test_summary_progress(client):
    summary = client.get("/api/questions/summary").json()
    assert summary["total"] > 0
    assert summary["completed"] == 0
    assert summary["percent"] == 0
    assert [item["category"] for item in summary["categories"]] == CATEGORIES

    first = client.get("/api/questions", params={"category": "HR"}).json()[0]
    client.patch(f"/api/questions/{first['id']}", json={"is_completed": True})
    summary = client.get("/api/questions/summary").json()
    assert summary["completed"] == 1
    hr = next(item for item in summary["categories"] if item["category"] == "HR")
    assert hr["completed"] == 1
    assert hr["percent"] > 0


def test_question_404(client):
    assert client.patch("/api/questions/99999", json={"is_completed": True}).status_code == 404
