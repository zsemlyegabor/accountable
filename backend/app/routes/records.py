from datetime import UTC, datetime
from uuid import uuid4

from fastapi import APIRouter, HTTPException, Request
from fastapi.responses import Response
from sqlalchemy import case, func, or_, select

from ..domain.dates import local_today
from ..domain.stages import CLOSED, PROBABILITIES
from ..schema import activities, contacts, deals, organizations, stage_events
from ..services.stages import UNSET, next_position, resequence, stage_change, stage_lock
from .models import (
    Contact,
    ContactPatch,
    Deal,
    DealPatch,
    Organization,
    OrganizationPatch,
)

router = APIRouter(prefix="/api")


def invalid(message):
    raise HTTPException(422, message)


def now():
    return datetime.now(UTC)


def identifier():
    return str(uuid4())


def row_or_404(conn, table, record_id):
    row = conn.execute(select(table).where(table.c.id == record_id)).mappings().first()
    if row is None:
        raise HTTPException(404, "Record not found")
    return dict(row)


def require_reference(conn, table, record_id, field):
    if (
        not record_id
        or conn.scalar(select(table.c.id).where(table.c.id == record_id)) is None
    ):
        invalid(f"{field} must identify an existing record")


def list_records(request, table, searchable, filters):
    params = request.query_params
    source = table
    selected = list(table.c)
    search_columns = [table.c[key] for key in searchable]
    sortable = {
        column.name: column
        for column in table.columns
        if column.name not in ("notes", "id", "created_at", "updated_at", "position")
    }
    if table is organizations:
        contact_count = (
            select(func.count())
            .select_from(contacts)
            .where(contacts.c.organization_id == organizations.c.id)
            .correlate(organizations)
            .scalar_subquery()
        )
        deal_count = (
            select(func.count())
            .select_from(deals)
            .where(deals.c.organization_id == organizations.c.id)
            .correlate(organizations)
            .scalar_subquery()
        )
        selected += [
            contact_count.label("contact_count"),
            deal_count.label("deal_count"),
        ]
        sortable.update(contact_count=contact_count, deal_count=deal_count)
    elif table is contacts:
        source = contacts.outerjoin(
            organizations, contacts.c.organization_id == organizations.c.id
        )
        selected.append(organizations.c.name.label("organization_name"))
        search_columns.append(organizations.c.name)
        sortable["organization_name"] = organizations.c.name
    elif table is deals:
        source = deals.outerjoin(
            organizations, deals.c.organization_id == organizations.c.id
        ).join(contacts, deals.c.main_contact_id == contacts.c.id)
        display_date = case(
            (deals.c.stage.in_(("Won", "Lost")), deals.c.actual_close_date),
            else_=deals.c.expected_close_date,
        )
        selected += [
            organizations.c.name.label("organization_name"),
            contacts.c.name.label("main_contact_name"),
            display_date.label("displayed_close_date"),
        ]
        search_columns += [organizations.c.name, contacts.c.name]
        sortable.update(
            organization_name=organizations.c.name,
            main_contact_name=contacts.c.name,
            displayed_close_date=display_date,
        )
    sort = params.get("sort", "displayed_close_date" if table is deals else "name")
    if sort not in sortable:
        invalid("Invalid sort field")
    direction = params.get("direction", "asc")
    if direction not in ("asc", "desc"):
        invalid("Invalid sort direction")
    try:
        page, page_size = int(params.get("page", 1)), int(params.get("page_size", 25))
        if page < 1 or not 1 <= page_size <= 100:
            raise ValueError()
    except ValueError:
        invalid("Invalid pagination")
    predicates = []
    q = params.get("q", "").strip()
    if q:
        escaped = q.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
        predicates.append(
            or_(
                *(
                    column.ilike(f"%{escaped}%", escape="\\")
                    for column in search_columns
                )
            )
        )
    for key in filters:
        if key in params:
            predicates.append(table.c[key] == params[key])
    col = sortable[sort]
    with request.app.state.engine.connect() as conn:
        total = conn.scalar(select(func.count()).select_from(source).where(*predicates))
        order = col.desc() if direction == "desc" else col.asc()
        rows = conn.execute(
            select(*selected)
            .select_from(source)
            .where(*predicates)
            .order_by(col.is_(None), order, table.c.id.asc())
            .offset((page - 1) * page_size)
            .limit(page_size)
        ).mappings()
        items = [dict(row) for row in rows]
    return {"items": items, "total": total, "page": page, "page_size": page_size}


def create_simple(request, table, model):
    data = model.model_dump()
    stamp = now()
    data.update(id=identifier(), created_at=stamp, updated_at=stamp)
    with request.app.state.engine.begin() as conn:
        if table is contacts and data["organization_id"] is not None:
            require_reference(
                conn, organizations, data["organization_id"], "organization_id"
            )
        conn.execute(table.insert().values(**data))
        return row_or_404(conn, table, data["id"])


def patch_simple(request, table, record_id, model):
    data = model.model_dump(exclude_unset=True)
    for key in ("name", "status"):
        if key in data and data[key] is None:
            invalid(f"{key} cannot be null")
    with request.app.state.engine.begin() as conn:
        row_or_404(conn, table, record_id)
        if table is contacts and data.get("organization_id") is not None:
            require_reference(
                conn, organizations, data["organization_id"], "organization_id"
            )
        data["updated_at"] = now()
        conn.execute(table.update().where(table.c.id == record_id).values(**data))
        return row_or_404(conn, table, record_id)


def get_record(request, table, record_id):
    with request.app.state.engine.connect() as conn:
        return row_or_404(conn, table, record_id)


def today_from(tz):
    try:
        return local_today(now(), tz)
    except ValueError:
        invalid("Invalid timezone")


@router.get("/organizations")
def organizations_list(request: Request):
    return list_records(request, organizations, ("name", "website", "industry"), ())


@router.post("/organizations", status_code=201)
def organizations_create(request: Request, body: Organization):
    return create_simple(request, organizations, body)


@router.get("/organizations/{record_id}/counts")
def organization_counts(request: Request, record_id: str):
    with request.app.state.engine.connect() as conn:
        row_or_404(conn, organizations, record_id)
        return {
            "contacts": conn.scalar(
                select(func.count())
                .select_from(contacts)
                .where(contacts.c.organization_id == record_id)
            ),
            "deals": conn.scalar(
                select(func.count())
                .select_from(deals)
                .where(deals.c.organization_id == record_id)
            ),
        }


@router.get("/organizations/{record_id}")
def organizations_get(request: Request, record_id: str):
    return get_record(request, organizations, record_id)


@router.patch("/organizations/{record_id}")
def organizations_patch(request: Request, record_id: str, body: OrganizationPatch):
    return patch_simple(request, organizations, record_id, body)


@router.delete("/organizations/{record_id}", status_code=204)
def organizations_delete(request: Request, record_id: str):
    with request.app.state.engine.begin() as conn:
        row_or_404(conn, organizations, record_id)
        conn.execute(organizations.delete().where(organizations.c.id == record_id))
    return Response(status_code=204)


@router.get("/contacts")
def contacts_list(request: Request):
    return list_records(
        request,
        contacts,
        ("name", "email", "phone", "job_title"),
        ("status", "organization_id"),
    )


@router.post("/contacts", status_code=201)
def contacts_create(request: Request, body: Contact):
    return create_simple(request, contacts, body)


@router.get("/contacts/{record_id}")
def contacts_get(request: Request, record_id: str):
    return get_record(request, contacts, record_id)


@router.patch("/contacts/{record_id}")
def contacts_patch(request: Request, record_id: str, body: ContactPatch):
    return patch_simple(request, contacts, record_id, body)


@router.get("/deals")
def deals_list(request: Request):
    return list_records(
        request, deals, ("name",), ("stage", "organization_id", "main_contact_id")
    )


@router.post("/deals", status_code=201)
def deals_create(request: Request, body: Deal):
    data = body.model_dump()
    today = today_from(data.pop("timezone"))
    stamp = now()
    stage = data["stage"]
    if stage not in CLOSED and data["actual_close_date"] is not None:
        invalid("Open deals cannot have an actual close date")
    if stage in CLOSED and data["actual_close_date"] is None:
        data["actual_close_date"] = today
    if data["probability"] is None:
        data["probability"] = PROBABILITIES[stage]
    data.update(id=identifier(), created_at=stamp, updated_at=stamp)
    with stage_lock, request.app.state.engine.begin() as conn:
        require_reference(
            conn, organizations, data["organization_id"], "organization_id"
        )
        require_reference(conn, contacts, data["main_contact_id"], "main_contact_id")
        data["position"] = next_position(conn, stage)
        conn.execute(deals.insert().values(**data))
        return row_or_404(conn, deals, data["id"])


@router.get("/deals/{record_id}/counts")
def deal_counts(request: Request, record_id: str):
    with request.app.state.engine.connect() as conn:
        row_or_404(conn, deals, record_id)
        return {
            "activities": conn.scalar(
                select(func.count())
                .select_from(activities)
                .where(activities.c.deal_id == record_id)
            ),
            "follow_ups": conn.scalar(
                select(func.count())
                .select_from(activities)
                .where(
                    activities.c.deal_id == record_id,
                    activities.c.follow_up_date.is_not(None),
                )
            ),
            "events": conn.scalar(
                select(func.count())
                .select_from(stage_events)
                .where(stage_events.c.deal_id == record_id)
            ),
        }


@router.get("/deals/{record_id}")
def deals_get(request: Request, record_id: str):
    return get_record(request, deals, record_id)


@router.patch("/deals/{record_id}")
def deals_patch(request: Request, record_id: str, body: DealPatch):
    data = body.model_dump(exclude_unset=True)
    tz = data.pop("timezone", "UTC")
    today = today_from(tz)
    with stage_lock, request.app.state.engine.begin() as conn:
        previous = row_or_404(conn, deals, record_id)
        for field in (
            "name",
            "main_contact_id",
            "stage",
            "value_cents",
            "probability",
            "expected_close_date",
        ):
            if field in data and data[field] is None:
                invalid(f"{field} cannot be null")
        if "main_contact_id" in data:
            require_reference(
                conn, contacts, data["main_contact_id"], "main_contact_id"
            )
        if "organization_id" in data:
            if (
                data["organization_id"] is None
                and previous["organization_id"] is not None
            ):
                invalid("organization_id cannot be cleared")
            if data["organization_id"] is not None:
                require_reference(
                    conn, organizations, data["organization_id"], "organization_id"
                )
        stage = data.get("stage", previous["stage"])
        changed = stage != previous["stage"]
        if changed:
            try:
                data.update(
                    stage_change(
                        conn,
                        previous,
                        stage,
                        today,
                        data.get("actual_close_date", UNSET),
                    )
                )
            except ValueError as exc:
                invalid(str(exc))
        elif "actual_close_date" in data:
            if stage in CLOSED and data["actual_close_date"] is None:
                invalid("Closed deals require an actual close date")
            if stage not in CLOSED and data["actual_close_date"] is not None:
                invalid("Open deals cannot have an actual close date")
        data["updated_at"] = now()
        conn.execute(deals.update().where(deals.c.id == record_id).values(**data))
        if changed:
            resequence(conn, previous["stage"])
        return row_or_404(conn, deals, record_id)


@router.delete("/deals/{record_id}", status_code=204)
def deals_delete(request: Request, record_id: str):
    with stage_lock, request.app.state.engine.begin() as conn:
        previous = row_or_404(conn, deals, record_id)
        conn.execute(deals.delete().where(deals.c.id == record_id))
        resequence(conn, previous["stage"])
    return Response(status_code=204)
