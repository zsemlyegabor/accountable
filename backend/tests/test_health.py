import pytest
from app.config import database_path
from app.main import app
from fastapi.testclient import TestClient


def test_health_and_safe_error():
    with TestClient(app) as client:
        assert client.get("/api/health").json() == {"status": "ok"}
        response = client.get("/api/missing")
        assert response.status_code == 404
        assert response.json()["error"]["message"] == "Not Found"


def test_test_mode_never_uses_default_database(monkeypatch):
    monkeypatch.delenv("ACCOUNTABLE_DB")
    with pytest.raises(RuntimeError, match="explicitly"):
        database_path()


def test_unexpected_error_is_safe(tmp_path, monkeypatch):
    from app.main import app
    from app.routes import records
    from fastapi.testclient import TestClient

    monkeypatch.setenv("ACCOUNTABLE_TESTING", "1")
    monkeypatch.setenv("ACCOUNTABLE_DB", str(tmp_path / "error.sqlite3"))

    def fail(*args, **kwargs):
        raise RuntimeError("private internal detail")

    monkeypatch.setattr(records, "list_records", fail)
    with TestClient(app, raise_server_exceptions=False) as client:
        result = client.get("/api/organizations")
    assert result.status_code == 500
    assert result.json()["error"]["code"] == "internal_error"
    assert "private internal detail" not in result.text
