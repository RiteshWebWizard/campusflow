"""System and documentation tests."""


def test_health_endpoint(client):
    response = client.get("/api/health")
    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "ok"
    assert body["database"] == "ok"
    assert "version" in body


def test_openapi_docs_available(client):
    response = client.get("/api/openapi.json")
    assert response.status_code == 200
    schema = response.json()
    assert "/api/applications" in schema["paths"]
    assert "/api/analytics/overview" in schema["paths"]

    docs = client.get("/api/docs")
    assert docs.status_code == 200


def test_unknown_endpoint_returns_404(client):
    assert client.get("/api/does-not-exist").status_code == 404
