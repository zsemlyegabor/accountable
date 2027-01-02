from datetime import UTC, date, datetime
from typing import Literal

from fastapi import APIRouter, HTTPException, Request
from fastapi.responses import Response
from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator
from sqlalchemy import or_, select

from ..schema import activities, contacts, deals, stage_events
from .records import identifier, now, require_reference, row_or_404

router = APIRouter(prefix="/api")


class ActivityCreate(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    type: Literal["Note", "Call", "Email"]
    description: str = Field(min_length=1, max_length=10000)
    contact_id: str | None = Field(default=None, min_length=1)
    deal_id: str | None = Field(default=None, min_length=1)
    occurred_at: datetime | None = None
    follow_up_date: date | None = None
    follow_up_done: bool = False

    @model_validator(mode="after")
    def validate_activity(self):
        if bool(self.contact_id) == bool(self.deal_id):
            raise ValueError("Exactly one parent is required")
        if self.occurred_at and self.occurred_at.utcoffset() is None:
            raise ValueError("Timestamp must include a timezone")
        if not self.follow_up_date and self.follow_up_done:
            raise ValueError("A completed follow-up requires a date")
        return self


class ActivityPatch(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    type: Literal["Note", "Call", "Email"] | None = None
    description: str | None = Field(default=None, min_length=1, max_length=10000)
    occurred_at: datetime | None = None
    follow_up_date: date | None = None
    follow_up_done: bool | None = None

    @field_validator("occurred_at")
    @classmethod
    def timestamp_with_timezone(cls, value):
        if value is not None and value.utcoffset() is None:
            raise ValueError("Timestamp must include a timezone")
        return value


@router.post("/activities", status_code=201)
def create_activity(request: Request, body: ActivityCreate):
    data = body.model_dump()
    stamp = now()
    data["occurred_at"] = (data["occurred_at"] or stamp).astimezone(UTC)
    data.update(
        id=identifier(), captured_contact_id=None, created_at=stamp, updated_at=stamp
    )
    with request.app.state.engine.begin() as conn:
        if data["deal_id"]:
            deal = row_or_404(conn, deals, data["deal_id"])
            data["captured_contact_id"] = deal["main_contact_id"]
        else:
            require_reference(conn, contacts, data["contact_id"], "contact_id")
        conn.execute(activities.insert().values(**data))
        return row_or_404(conn, activities, data["id"])


@router.get("/activities/{record_id}")
def get_activity(request: Request, record_id: str):
    with request.app.state.engine.connect() as conn:
        return row_or_404(conn, activities, record_id)


@router.patch("/activities/{record_id}")
def patch_activity(request: Request, record_id: str, body: ActivityPatch):
    data = body.model_dump(exclude_unset=True)
    for key in ("type", "description", "occurred_at", "follow_up_done"):
        if key in data and data[key] is None:
            raise HTTPException(422, f"{key} cannot be null")
    if "occurred_at" in data:
        data["occurred_at"] = data["occurred_at"].astimezone(UTC)
    with request.app.state.engine.begin() as conn:
        previous = row_or_404(conn, activities, record_id)
        follow_date = data.get("follow_up_date", previous["follow_up_date"])
        if follow_date is None:
            if data.get("follow_up_done"):
                raise HTTPException(422, "A completed follow-up requires a date")
            data["follow_up_done"] = False
        elif previous["follow_up_date"] is None and "follow_up_done" not in data:
            data["follow_up_done"] = False
        data["updated_at"] = now()
        conn.execute(
            activities.update().where(activities.c.id == record_id).values(**data)
        )
        return row_or_404(conn, activities, record_id)


@router.delete("/activities/{record_id}", status_code=204)
def delete_activity(request: Request, record_id: str):
    with request.app.state.engine.begin() as conn:
        row_or_404(conn, activities, record_id)
        conn.execute(activities.delete().where(activities.c.id == record_id))
    return Response(status_code=204)


def timeline(request: Request, kind: str, record_id: str, page: int, page_size: int):
    if page < 1 or not 1 <= page_size <= 100:
        raise HTTPException(422, "Invalid pagination")
    with request.app.state.engine.connect() as conn:
        row_or_404(conn, contacts if kind == "contacts" else deals, record_id)
        condition = (
            or_(
                activities.c.contact_id == record_id,
                activities.c.captured_contact_id == record_id,
            )
            if kind == "contacts"
            else activities.c.deal_id == record_id
        )
        rows = [
            dict(row, entry_type="activity")
            for row in conn.execute(select(activities).where(condition)).mappings()
        ]
        if kind == "deals":
            rows += [
                dict(row, entry_type="stage_event")
                for row in conn.execute(
                    select(stage_events).where(stage_events.c.deal_id == record_id)
                ).mappings()
            ]
    rows.sort(key=lambda row: (row["occurred_at"], row["id"]), reverse=True)
    return {
        "items": rows[(page - 1) * page_size : page * page_size],
        "total": len(rows),
        "page": page,
        "page_size": page_size,
    }


@router.get("/contacts/{record_id}/timeline")
def contact_timeline(
    request: Request, record_id: str, page: int = 1, page_size: int = 25
):
    return timeline(request, "contacts", record_id, page, page_size)


@router.get("/deals/{record_id}/timeline")
def deal_timeline(request: Request, record_id: str, page: int = 1, page_size: int = 25):
    return timeline(request, "deals", record_id, page, page_size)
