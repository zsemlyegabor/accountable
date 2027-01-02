from collections import Counter
from datetime import UTC, date, datetime

from app.db import initialize, reset
from app.domain.dates import is_late, local_today
from app.domain.money import weighted_cents
from app.domain.stages import PROBABILITIES, transition
from app.schema import activities, contacts, deals, organizations, stage_events
from app.seed import previous_month
from sqlalchemy import select

TODAY = date(2026, 12, 22)


def test_seed_is_date_relative_and_deterministic(tmp_path):
    path = tmp_path / "sample.sqlite3"
    engine = initialize(path, TODAY)

    def snapshot():
        with engine.connect() as conn:
            return [
                conn.execute(select(table).order_by(table.c.id)).all()
                for table in (organizations, contacts, deals, activities, stage_events)
            ]

    first = snapshot()
    assert list(map(len, first)) == [12, 24, 36, 60, 12]
    assert {row.status for row in first[1]} == {"Lead", "Qualified", "Customer"}
    assert {row.stage for row in first[2]} == set(PROBABILITIES)
    assert {row.actual_close_date for row in first[2] if row.stage == "Won"} >= {
        previous_month(TODAY, i) for i in range(12)
    }
    assert any(row.probability != PROBABILITIES[row.stage] for row in first[2])
    assert any(is_late(row.stage, row.expected_close_date, TODAY) for row in first[2])
    for stage in PROBABILITIES:
        assert sorted(row.position for row in first[2] if row.stage == stage) == list(
            range(Counter(row.stage for row in first[2])[stage])
        )
    engine.dispose()
    reset(path, TODAY)
    engine = initialize(path, TODAY)
    assert snapshot() == first
    engine.dispose()


def test_money_dates_and_transitions():
    assert weighted_cents(1, 50) == 1
    assert weighted_cents(1, 49) == 0
    assert is_late("New", date(2026, 12, 21), TODAY)
    assert not is_late("New", TODAY, TODAY)
    assert not is_late("Won", date(2020, 1, 1), TODAY)
    assert local_today(datetime(2026, 12, 22, tzinfo=UTC), "UTC") == TODAY
    for old in PROBABILITIES:
        for new, probability in PROBABILITIES.items():
            if old == new:
                continue
            actual = date(2025, 1, 1) if old in ("Won", "Lost") else None
            result = transition(old, new, actual, TODAY)
            expected_date = (
                None
                if new not in ("Won", "Lost")
                else (actual if old in ("Won", "Lost") else TODAY)
            )
            assert result == (probability, expected_date)


def test_sample_followups_and_timezone_boundaries(tmp_path):
    import pytest

    engine = initialize(tmp_path / "sample.sqlite3", TODAY)
    with engine.connect() as conn:
        rows = conn.execute(select(activities)).all()
    pending = [
        row.follow_up_date
        for row in rows
        if row.follow_up_date and not row.follow_up_done
    ]
    assert any(day < TODAY for day in pending)
    assert TODAY in pending
    assert any(day > TODAY for day in pending)
    assert any(row.follow_up_date and row.follow_up_done for row in rows)
    assert local_today(
        datetime(2027, 1, 1, 0, 30, tzinfo=UTC), "America/Los_Angeles"
    ) == date(2026, 12, 31)
    assert local_today(
        datetime(2026, 12, 31, 23, 30, tzinfo=UTC), "Europe/Bratislava"
    ) == date(2027, 1, 1)
    with pytest.raises(ValueError):
        local_today(datetime.now(UTC), "No/Such_Zone")
    engine.dispose()


def test_reset_command_is_isolated_and_restores_changes(tmp_path):
    import os
    import subprocess

    from app.db import engine_for
    from sqlalchemy import update

    path = tmp_path / "reset.sqlite3"
    untouched = tmp_path / "untouched.sqlite3"
    first = initialize(path, TODAY)
    other = initialize(untouched, TODAY)
    with first.begin() as conn:
        conn.execute(
            update(organizations)
            .where(organizations.c.id == "org-000")
            .values(name="Changed")
        )
    with other.begin() as conn:
        conn.execute(
            update(organizations)
            .where(organizations.c.id == "org-000")
            .values(name="Keep me")
        )
    first.dispose()
    other.dispose()
    env = dict(
        os.environ,
        ACCOUNTABLE_TESTING="1",
        ACCOUNTABLE_DB=str(path),
        PYTHONPATH="backend",
    )
    import sys

    subprocess.run(
        [sys.executable, "-m", "app.reset"], env=env, check=True, capture_output=True
    )
    first = engine_for(path)
    other = engine_for(untouched)
    with first.connect() as conn:
        assert (
            conn.scalar(
                select(organizations.c.name).where(organizations.c.id == "org-000")
            )
            == "Northstar Labs"
        )
    with other.connect() as conn:
        assert (
            conn.scalar(
                select(organizations.c.name).where(organizations.c.id == "org-000")
            )
            == "Keep me"
        )
    first.dispose()
    other.dispose()
