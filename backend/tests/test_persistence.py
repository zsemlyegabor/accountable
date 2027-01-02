from datetime import date

import pytest
from app import db
from app.schema import activities, contacts, deals, organizations, stage_events, version
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError

TODAY = date(2026, 12, 22)


def count(conn, table):
    return conn.scalar(select(func.count()).select_from(table))


def test_first_run_and_restart_preserve_empty_database(tmp_path):
    path = tmp_path / "crm.sqlite3"
    engine = db.initialize(path, TODAY)
    with engine.begin() as conn:
        assert count(conn, organizations) == 12
        for table in (stage_events, activities, deals, contacts, organizations):
            conn.execute(table.delete())
    engine.dispose()
    engine = db.initialize(path, TODAY)
    with engine.connect() as conn:
        assert count(conn, organizations) == 0
    engine.dispose()


def test_existing_unknown_and_empty_files_are_never_overwritten(tmp_path):
    path = tmp_path / "unknown.sqlite3"
    path.write_bytes(b"")
    with pytest.raises(db.UnsupportedDatabase):
        db.initialize(path, TODAY)
    assert path.read_bytes() == b""


def test_unsupported_version_rejected_without_reset(tmp_path):
    path = tmp_path / "crm.sqlite3"
    engine = db.initialize(path, TODAY)
    with engine.begin() as conn:
        conn.execute(version.update().values(version=99))
    engine.dispose()
    with pytest.raises(db.UnsupportedDatabase):
        db.reset(path, TODAY)
    engine = db.engine_for(path)
    with engine.connect() as conn:
        assert count(conn, organizations) == 12
    engine.dispose()


def test_foreign_keys_and_transaction_rollback(tmp_path):
    path = tmp_path / "crm.sqlite3"
    engine = db.initialize(path, TODAY)
    with pytest.raises(IntegrityError), engine.begin() as conn:
        conn.execute(deals.update().values(main_contact_id="missing"))
    with engine.connect() as conn:
        assert count(conn, deals) == 36
    engine.dispose()


def test_reset_failure_rolls_back(tmp_path, monkeypatch):
    path = tmp_path / "crm.sqlite3"
    engine = db.initialize(path, TODAY)
    with engine.begin() as conn:
        conn.execute(
            organizations.update()
            .where(organizations.c.id == "org-000")
            .values(name="My change")
        )
    engine.dispose()

    def failure(conn, today):
        conn.execute(organizations.delete())
        raise RuntimeError("injected failure")

    monkeypatch.setattr(db, "reset_connection", failure)
    with pytest.raises(RuntimeError, match="injected"):
        db.reset(path, TODAY)
    engine = db.engine_for(path)
    with engine.connect() as conn:
        assert (
            conn.scalar(
                select(organizations.c.name).where(organizations.c.id == "org-000")
            )
            == "My change"
        )
    engine.dispose()


def test_restart_in_another_process_keeps_changes(tmp_path):
    import os
    import subprocess
    import sys

    path = tmp_path / "restart.sqlite3"
    engine = db.initialize(path, TODAY)
    with engine.begin() as conn:
        conn.execute(
            organizations.update()
            .where(organizations.c.id == "org-000")
            .values(name="Persistent change")
        )
    engine.dispose()
    script = "from app.db import initialize; from app.schema import organizations; from sqlalchemy import select; import sys; e=initialize(sys.argv[1]); c=e.connect(); print(c.scalar(select(organizations.c.name).where(organizations.c.id == 'org-000'))); c.close(); e.dispose()"
    env = dict(
        os.environ,
        PYTHONPATH="backend",
        ACCOUNTABLE_TESTING="1",
        ACCOUNTABLE_DB=str(path),
    )
    result = subprocess.run(
        [sys.executable, "-c", script, str(path)],
        env=env,
        text=True,
        capture_output=True,
        check=True,
    )
    assert result.stdout.strip() == "Persistent change"


def test_failed_first_initialization_removes_partial_file(tmp_path, monkeypatch):
    path = tmp_path / "failed.sqlite3"

    def failure(connection, today):
        raise RuntimeError("write failed")

    monkeypatch.setattr(db, "reset_connection", failure)
    with pytest.raises(RuntimeError, match="write failed"):
        db.initialize(path, TODAY)
    assert not path.exists()
