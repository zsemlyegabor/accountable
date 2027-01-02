from datetime import UTC, datetime
from threading import RLock
from uuid import uuid4

from sqlalchemy import func, select

from ..domain.stages import CLOSED, transition
from ..schema import deals, stage_events

stage_lock = RLock()
UNSET = object()


def next_position(conn, stage):
    return conn.scalar(
        select(func.count()).select_from(deals).where(deals.c.stage == stage)
    )


def resequence(conn, stage):
    ids = (
        conn.execute(
            select(deals.c.id)
            .where(deals.c.stage == stage)
            .order_by(deals.c.position, deals.c.id)
        )
        .scalars()
        .all()
    )
    for position, deal_id in enumerate(ids):
        conn.execute(
            deals.update().where(deals.c.id == deal_id).values(position=position)
        )


def stage_change(conn, previous, destination, today, actual_override=UNSET):
    probability, actual = transition(
        previous["stage"], destination, previous["actual_close_date"], today
    )
    if destination in CLOSED and actual_override is not UNSET:
        if actual_override is None:
            raise ValueError("Closed deals require an actual close date")
        actual = actual_override
    conn.execute(
        stage_events.insert().values(
            id=str(uuid4()),
            deal_id=previous["id"],
            from_stage=previous["stage"],
            to_stage=destination,
            occurred_at=datetime.now(UTC),
        )
    )
    return {
        "stage": destination,
        "probability": probability,
        "actual_close_date": actual,
        "position": next_position(conn, destination),
    }
