from datetime import datetime
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError


def local_today(now: datetime, timezone: str):
    if now.tzinfo is None:
        raise ValueError("Clock must be timezone aware")
    try:
        return now.astimezone(ZoneInfo(timezone)).date()
    except (ZoneInfoNotFoundError, ValueError) as exc:
        raise ValueError("Invalid timezone") from exc


def is_late(stage, expected_date, today):
    return stage not in ("Won", "Lost") and expected_date < today
