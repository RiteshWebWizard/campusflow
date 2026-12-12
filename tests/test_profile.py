"""Profile and resume upload tests."""

PDF_BYTES = b"%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\ntrailer\n<< /Root 1 0 R >>\n%%EOF\n"


def test_profile_defaults_and_update(client):
    profile = client.get("/api/profile").json()
    assert profile["id"] == 1
    assert profile["resume_filename"] is None

    response = client.put(
        "/api/profile",
        json={
            "full_name": "Riya Sharma",
            "email": "riya@example.com",
            "college": "National Institute of Technology",
            "degree": "B.Tech",
            "branch": "Computer Science",
            "graduation_year": 2027,
            "cgpa": 8.7,
            "headline": "Final year CSE student",
        },
    )
    assert response.status_code == 200
    updated = response.json()
    assert updated["full_name"] == "Riya Sharma"
    assert updated["graduation_year"] == 2027
    assert client.get("/api/profile").json()["email"] == "riya@example.com"


def test_profile_validation(client):
    bad_email = client.put("/api/profile", json={"email": "not-an-email"})
    assert bad_email.status_code == 422

    bad_cgpa = client.put("/api/profile", json={"cgpa": 14})
    assert bad_cgpa.status_code == 422


def test_resume_upload_download_delete(client):
    upload = client.post(
        "/api/profile/resume",
        files={"file": ("Riya_Resume.pdf", PDF_BYTES, "application/pdf")},
    )
    assert upload.status_code == 201, upload.text
    profile = upload.json()
    assert profile["resume_filename"] == "Riya_Resume.pdf"
    assert profile["resume_size"] == len(PDF_BYTES)

    download = client.get("/api/profile/resume")
    assert download.status_code == 200
    assert download.content == PDF_BYTES

    assert client.delete("/api/profile/resume").status_code == 204
    assert client.get("/api/profile/resume").status_code == 404
    assert client.get("/api/profile").json()["resume_filename"] is None


def test_resume_rejects_bad_type_and_oversized_file(client):
    bad_type = client.post(
        "/api/profile/resume",
        files={"file": ("malware.exe", b"MZ", "application/octet-stream")},
    )
    assert bad_type.status_code == 400

    oversized = client.post(
        "/api/profile/resume",
        files={"file": ("big.pdf", b"0" * (2 * 1024 * 1024 + 10), "application/pdf")},
    )
    assert oversized.status_code == 413

    empty = client.post(
        "/api/profile/resume", files={"file": ("empty.pdf", b"", "application/pdf")}
    )
    assert empty.status_code == 400


def test_download_without_resume_returns_404(client):
    client.delete("/api/profile/resume")
    assert client.get("/api/profile/resume").status_code == 404
