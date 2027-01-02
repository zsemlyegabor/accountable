from datetime import UTC, datetime

from fastapi import APIRouter, HTTPException, Request
from sqlalchemy import select

from ..domain.dates import local_today
from ..domain.money import weighted_cents
from ..domain.stages import CLOSED, STAGES
from ..schema import activities, deals, stage_events
from ..seed import previous_month

router = APIRouter(prefix="/api")


def now():
    return datetime.now(UTC)


def aggregate(conn, today):
    all_deals = [dict(row) for row in conn.execute(select(deals)).mappings()]
    all_activities = [dict(row) for row in conn.execute(select(activities)).mappings()]
    events = [dict(row) for row in conn.execute(select(stage_events)).mappings()]
    months = [previous_month(today, offset) for offset in range(11, -1, -1)]
    monthly = []
    for month in months:
        won = [
            deal
            for deal in all_deals
            if deal["stage"] == "Won"
            and deal["actual_close_date"].year == month.year
            and deal["actual_close_date"].month == month.month
        ]
        monthly.append(
            {
                "month": month.strftime("%Y-%m"),
                "revenue_cents": sum(row["value_cents"] for row in won),
                "wins": len(won),
            }
        )
    open_deals = [deal for deal in all_deals if deal["stage"] not in CLOSED]
    stages = [
        {
            "stage": stage,
            "count": sum(1 for row in all_deals if row["stage"] == stage),
            "value_cents": sum(
                row["value_cents"] for row in all_deals if row["stage"] == stage
            ),
        }
        for stage in STAGES
    ]
    recent = [dict(row, entry_type="activity") for row in all_activities] + [
        dict(row, entry_type="stage_event") for row in events
    ]
    recent.sort(key=lambda row: (row["occurred_at"], row["id"]), reverse=True)
    followups = [
        row
        for row in all_activities
        if row["follow_up_date"] and not row["follow_up_done"]
    ]
    followups.sort(key=lambda row: (row["follow_up_date"], row["id"]))
    return {
        "today": today,
        "open_value_cents": sum(row["value_cents"] for row in open_deals),
        "open_expected_cents": sum(
            weighted_cents(row["value_cents"], row["probability"]) for row in open_deals
        ),
        "won_revenue_cents": monthly[-1]["revenue_cents"],
        "won_count": monthly[-1]["wins"],
        "months": monthly,
        "stages": stages,
        "recent": recent[:10],
        "followups": followups,
    }


@router.get("/dashboard")
def dashboard(request: Request, timezone: str = "UTC"):
    try:
        today = local_today(now(), timezone)
    except ValueError as exc:
        raise HTTPException(422, "Invalid timezone") from exc
    with request.app.state.engine.connect() as conn:
        return aggregate(conn, today)
