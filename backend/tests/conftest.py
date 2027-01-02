import pytest


@pytest.fixture(autouse=True)
def isolated_database(monkeypatch, tmp_path):
    monkeypatch.setenv("ACCOUNTABLE_TESTING", "1")
    monkeypatch.setenv("ACCOUNTABLE_DB", str(tmp_path / "test.sqlite3"))
