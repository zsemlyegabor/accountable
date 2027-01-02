from datetime import UTC, datetime

import pytest
from app.main import app
from app.routes import dashboard
from app.schema import activities, deals
from fastapi.testclient import TestClient


@pytest.fixture
def client(monkeypatch):
    monkeypatch.setattr(
        dashboard, "now", lambda: datetime(2026, 12, 31, 23, 30, tzinfo=UTC)
    )
    with TestClient(app) as client:
        with app.state.engine.begin() as conn:
            conn.execute(activities.delete())
            conn.execute(deals.delete())
        yield client


def create(client, name, stage="New", value=1, probability=50, actual=None):
    body = {
        "name": name,
        "organization_id": "org-000",
        "main_contact_id": "contact-000",
        "stage": stage,
        "value_cents": value,
        "probability": probability,
        "expected_close_date": "2027-01-01",
    }
    if actual:
        body["actual_close_date"] = actual
    return client.post("/api/deals", json=body).json()


def test_aggregation_rounding_months_and_mutations(client):
    create(client, "A")
    create(client, "B")
    won = create(client, "Win", "Won", 1001, 0, "2026-12-05")
    create(client, "Zero win", "Won", 0, 0, "2026-12-01")
    older = create(client, "Old win", "Won", 500, 33, "2026-01-03")
    data = client.get("/api/dashboard?timezone=UTC").json()
    assert (data["open_value_cents"], data["open_expected_cents"]) == (2, 2)
    assert (data["won_revenue_cents"], data["won_count"]) == (1001, 2)
    assert len(data["months"]) == 12 and data["months"][0]["month"] == "2026-01"
    assert data["months"][0]["revenue_cents"] == 500
    assert {row["stage"]: row["value_cents"] for row in data["stages"]}["Won"] == 1501
    assert client.get("/api/dashboard?timezone=Bad/Zone").status_code == 422
    assert (
        client.get("/api/dashboard?timezone=Europe/Bratislava").json()["today"]
        == "2027-01-01"
    )
    client.patch(f"/api/deals/{won['id']}", json={"stage": "Qualified"})
    data = client.get("/api/dashboard?timezone=UTC").json()
    assert data["won_revenue_cents"] == 0 and data["won_count"] == 1
    assert data["open_value_cents"] == 1003
    client.delete(f"/api/deals/{older['id']}")
    assert (
        client.get("/api/dashboard?timezone=UTC").json()["months"][0]["revenue_cents"]
        == 0
    )


def test_followups_and_recent_are_unique_and_update(client):
    deal = create(client, "Call deal")
    first = client.post(
        "/api/activities",
        json={
            "deal_id": deal["id"],
            "type": "Call",
            "description": "Shared",
            "follow_up_date": "2026-12-30",
        },
    ).json()
    second = client.post(
        "/api/activities",
        json={
            "contact_id": "contact-000",
            "type": "Note",
            "description": "Today",
            "follow_up_date": "2026-12-31",
        },
    ).json()
    client.patch(f"/api/deals/{deal['id']}", json={"stage": "Proposal"})
    result = client.get("/api/dashboard").json()
    assert [row["id"] for row in result["followups"]] == [first["id"], second["id"]]
    assert (
        len([row for row in result["recent"] if row["entry_type"] == "stage_event"])
        == 1
    )
    assert len([row for row in result["recent"] if row["id"] == first["id"]]) == 1
    client.patch(f"/api/activities/{first['id']}", json={"follow_up_done": True})
    assert [row["id"] for row in client.get("/api/dashboard").json()["followups"]] == [
        second["id"]
    ]
    client.delete(f"/api/deals/{deal['id']}")
    assert all(
        row["id"] != first["id"]
        for row in client.get("/api/dashboard").json()["recent"]
    )


def test_empty_dashboard_and_recent_limit(client):
    empty = client.get("/api/dashboard").json()
    assert (
        empty["open_value_cents"]
        == empty["open_expected_cents"]
        == empty["won_revenue_cents"]
        == empty["won_count"]
        == 0
    )
    assert len(empty["months"]) == 12 and all(
        row["wins"] == row["revenue_cents"] == 0 for row in empty["months"]
    )
    assert len(empty["stages"]) == 6 and all(
        row["value_cents"] == row["count"] == 0 for row in empty["stages"]
    )
    assert empty["recent"] == [] and empty["followups"] == []
    for i in range(12):
        response = client.post(
            "/api/activities",
            json={
                "contact_id": "contact-000",
                "type": "Note",
                "description": f"Recent {i}",
                "occurred_at": f"2026-01-{i + 1:02d}T12:00:00Z",
            },
        )
        assert response.status_code == 201
    recent = client.get("/api/dashboard").json()["recent"]
    assert len(recent) == 10
    assert [row["description"] for row in recent] == [
        f"Recent {i}" for i in range(11, 1, -1)
    ]
    client.get("/api/contacts", params={"q": "nothing will match"})
    assert client.get("/api/dashboard").json()["recent"] == recent
