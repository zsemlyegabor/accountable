from datetime import UTC, date, datetime, time, timedelta

from .domain.stages import PROBABILITIES, STAGES
from .schema import activities, contacts, deals, organizations, stage_events


def previous_month(today, offset):
    month = today.year * 12 + today.month - 1 - offset
    return date(month // 12, month % 12 + 1, 1)


def sample_rows(today: date):
    now = datetime.combine(today, time(12), tzinfo=UTC)
    stamps = {"created_at": now, "updated_at": now}
    orgs = [
        dict(
            id=f"org-{i:03}",
            name=name,
            website=f"https://example{i}.com",
            industry=industry,
            notes=None,
            **stamps,
        )
        for i, (name, industry) in enumerate(
            [
                (f"{name} {suffix}", industry)
                for name, suffix, industry in [
                    ("Northstar", "Labs", "Technology"),
                    ("Willow", "Health", "Healthcare"),
                    ("Cedar", "Works", "Manufacturing"),
                    ("Harbor", "Supply", "Retail"),
                    ("Atlas", "Energy", "Energy"),
                    ("Bluebird", "Media", "Media"),
                    ("Summit", "Finance", "Finance"),
                    ("Bright", "Foods", "Food"),
                    ("Mosaic", "Design", "Design"),
                    ("Evergreen", "Logistics", "Logistics"),
                    ("Pioneer", "Systems", "Technology"),
                    ("Meridian", "Group", "Consulting"),
                ]
            ]
        )
    ]
    people = [
        dict(
            id=f"contact-{i:03}",
            name=f"{first} {last}",
            email=f"person{i}@example.com",
            phone=None,
            job_title="Director",
            organization_id=None if i == 0 else f"org-{i % 12:03}",
            status=("Lead", "Qualified", "Customer")[i % 3],
            **stamps,
        )
        for i, (first, last) in enumerate(
            (a, b)
            for a in ("Alice", "Bob", "Casey", "Drew", "Emery", "Finley")
            for b in ("Adams", "Brown", "Chen", "Diaz")
        )
    ]
    rows = []
    positions = dict.fromkeys(STAGES, 0)
    for i in range(36):
        stage = "Won" if i < 12 else STAGES[(i - 12) % 6]
        actual = (
            previous_month(today, i)
            if i < 12
            else (today - timedelta(days=i) if stage in ("Won", "Lost") else None)
        )
        rows.append(
            dict(
                id=f"deal-{i:03}",
                name=f"{orgs[i % 12]['name']} opportunity {i + 1}",
                organization_id=f"org-{i % 12:03}",
                main_contact_id=f"contact-{i % 24:03}",
                stage=stage,
                value_cents=(i + 1) * 125000,
                probability=42 if i == 14 else PROBABILITIES[stage],
                expected_close_date=today + timedelta(days=(i % 13 - 5) * 7),
                actual_close_date=actual,
                position=positions[stage],
                **stamps,
            )
        )
        positions[stage] += 1
    acts = []
    for i in range(60):
        deal = rows[i % len(rows)]
        direct = i % 4 == 0
        acts.append(
            dict(
                id=f"activity-{i:03}",
                type=("Note", "Call", "Email")[i % 3],
                description=f"Customer conversation {i + 1}",
                occurred_at=now - timedelta(days=i),
                contact_id=deal["main_contact_id"] if direct else None,
                deal_id=None if direct else deal["id"],
                captured_contact_id=None if direct else deal["main_contact_id"],
                follow_up_date=today + timedelta(days=(i % 7 - 3))
                if i % 3 == 0
                else None,
                follow_up_done=i % 6 == 0,
                **stamps,
            )
        )
    events = [
        {
            "id": f"event-{i:03}",
            "deal_id": rows[i]["id"],
            "from_stage": "Proposal",
            "to_stage": rows[i]["stage"],
            "occurred_at": now - timedelta(days=i),
        }
        for i in range(12)
    ]
    return [
        (organizations, orgs),
        (contacts, people),
        (deals, rows),
        (activities, acts),
        (stage_events, events),
    ]


def reset_connection(connection, today):
    # Delete in dependency order; a single transaction covers both deletion and insertion.
    for table in (stage_events, activities, deals, contacts, organizations):
        connection.execute(table.delete())
    for table, rows in sample_rows(today):
        connection.execute(table.insert(), rows)
