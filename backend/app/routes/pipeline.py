from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel, ConfigDict
from sqlalchemy import select

from ..domain.money import weighted_cents
from ..domain.stages import CLOSED, STAGES
from ..schema import deals
from ..services.stages import stage_change, stage_lock
from .models import Stage
from .records import now, row_or_404, today_from

router = APIRouter(prefix="/api")


class Move(BaseModel):
    model_config = ConfigDict(extra="forbid")
    stage: Stage
    before_deal_id: str | None = None
    timezone: str = "UTC"


def board(engine):
    with engine.connect() as conn:
        rows = [
            dict(row)
            for row in conn.execute(
                select(deals).order_by(deals.c.position, deals.c.id)
            ).mappings()
        ]
    columns = []
    for stage in STAGES:
        cards = [row for row in rows if row["stage"] == stage]
        columns.append(
            {
                "stage": stage,
                "deals": cards,
                "value_cents": sum(row["value_cents"] for row in cards),
                "expected_cents": sum(
                    weighted_cents(row["value_cents"], row["probability"])
                    for row in cards
                ),
            }
        )
    return {
        "columns": columns,
        "open_value_cents": sum(
            col["value_cents"] for col in columns if col["stage"] not in CLOSED
        ),
        "open_expected_cents": sum(
            col["expected_cents"] for col in columns if col["stage"] not in CLOSED
        ),
    }


@router.get("/pipeline")
def get_pipeline(request: Request):
    return board(request.app.state.engine)


@router.post("/deals/{record_id}/position")
def move_deal(request: Request, record_id: str, body: Move):
    today = today_from(body.timezone)
    with stage_lock, request.app.state.engine.begin() as conn:
        previous = row_or_404(conn, deals, record_id)
        if body.before_deal_id == record_id:
            raise HTTPException(409, "Cannot move a deal before itself")
        destination_ids = (
            conn.execute(
                select(deals.c.id)
                .where(deals.c.stage == body.stage, deals.c.id != record_id)
                .order_by(deals.c.position, deals.c.id)
            )
            .scalars()
            .all()
        )
        if (
            body.before_deal_id is not None
            and body.before_deal_id not in destination_ids
        ):
            raise HTTPException(
                409, "Move target is no longer in the destination stage"
            )
        if previous["stage"] != body.stage:
            changes = stage_change(conn, previous, body.stage, today)
            changes["updated_at"] = now()
            conn.execute(
                deals.update().where(deals.c.id == record_id).values(**changes)
            )
        index = (
            len(destination_ids)
            if body.before_deal_id is None
            else destination_ids.index(body.before_deal_id)
        )
        destination_ids.insert(index, record_id)
        for position, deal_id in enumerate(destination_ids):
            conn.execute(
                deals.update().where(deals.c.id == deal_id).values(position=position)
            )
        if previous["stage"] != body.stage:
            old_ids = (
                conn.execute(
                    select(deals.c.id)
                    .where(deals.c.stage == previous["stage"])
                    .order_by(deals.c.position, deals.c.id)
                )
                .scalars()
                .all()
            )
            for position, deal_id in enumerate(old_ids):
                conn.execute(
                    deals.update()
                    .where(deals.c.id == deal_id)
                    .values(position=position)
                )
    return board(request.app.state.engine)
