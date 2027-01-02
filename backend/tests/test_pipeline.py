from datetime import UTC

import pytest
from app.main import app
from app.schema import deals
from fastapi.testclient import TestClient


@pytest.fixture
def client():
    with TestClient(app) as client:
        with app.state.engine.begin() as conn:
            conn.execute(deals.delete())
        yield client


def new_deal(client, name, stage="New", value=101, probability=None):
    data = {
        "name": name,
        "organization_id": "org-000",
        "main_contact_id": "contact-000",
        "stage": stage,
        "value_cents": value,
        "expected_close_date": "2030-01-01",
    }
    if probability is not None:
        data["probability"] = probability
    response = client.post("/api/deals", json=data)
    assert response.status_code == 201
    return response.json()


def ids(board, stage):
    return [
        row["id"]
        for row in next(col for col in board["columns"] if col["stage"] == stage)[
            "deals"
        ]
    ]


def test_order_moves_totals_and_event_counts(client):
    a, b, c = [new_deal(client, name) for name in ("A", "B", "C")]
    board = client.get("/api/pipeline").json()
    assert ids(board, "New") == [a["id"], b["id"], c["id"]]
    assert board["open_value_cents"] == 303 and board["open_expected_cents"] == 30
    result = client.post(
        f"/api/deals/{c['id']}/position",
        json={"stage": "New", "before_deal_id": a["id"]},
    )
    assert ids(result.json(), "New") == [c["id"], a["id"], b["id"]]
    assert client.get(f"/api/deals/{c['id']}/counts").json()["events"] == 0
    moved = client.post(
        f"/api/deals/{a['id']}/position", json={"stage": "Proposal"}
    ).json()
    assert ids(moved, "Proposal") == [a["id"]]
    assert ids(moved, "New") == [c["id"], b["id"]]
    assert moved["open_expected_cents"] == 71
    assert client.get(f"/api/deals/{a['id']}").json()["probability"] == 50
    assert client.get(f"/api/deals/{a['id']}/counts").json()["events"] == 1
    client.post(
        f"/api/deals/{b['id']}/position",
        json={"stage": "Proposal", "before_deal_id": a["id"]},
    )
    assert ids(client.get("/api/pipeline").json(), "Proposal") == [b["id"], a["id"]]
    assert client.delete(f"/api/deals/{b['id']}").status_code == 204
    assert client.get(f"/api/deals/{a['id']}").json()["position"] == 0


def test_invalid_anchor_rolls_back_and_closed_dates(client):
    deal = new_deal(client, "A", probability=42)
    other = new_deal(client, "B")
    url = f"/api/deals/{deal['id']}/position"
    before = client.get("/api/pipeline").json()
    assert (
        client.post(
            url, json={"stage": "Won", "before_deal_id": other["id"]}
        ).status_code
        == 409
    )
    assert (
        client.post(
            url, json={"stage": "New", "before_deal_id": deal["id"]}
        ).status_code
        == 409
    )
    assert client.get("/api/pipeline").json() == before
    assert client.get(f"/api/deals/{deal['id']}/counts").json()["events"] == 0
    assert client.post(url, json={"stage": "Won"}).status_code == 200
    won = client.get(f"/api/deals/{deal['id']}").json()
    assert won["probability"] == 100 and won["actual_close_date"]
    client.patch(f"/api/deals/{deal['id']}", json={"actual_close_date": "2020-05-01"})
    client.post(url, json={"stage": "Lost"})
    assert (
        client.get(f"/api/deals/{deal['id']}").json()["actual_close_date"]
        == "2020-05-01"
    )
    client.post(url, json={"stage": "Qualified"})
    assert client.get(f"/api/deals/{deal['id']}").json()["actual_close_date"] is None
    assert client.get(f"/api/deals/{deal['id']}/counts").json()["events"] == 3


def test_stage_transition_failure_rolls_back_event_and_deal(client, monkeypatch):
    from app.routes import pipeline

    deal = new_deal(client, "Rollback")
    original = pipeline.stage_change

    def fail_after_event(*args, **kwargs):
        original(*args, **kwargs)
        raise RuntimeError("Injected write failure")

    monkeypatch.setattr(pipeline, "stage_change", fail_after_event)
    with pytest.raises(RuntimeError, match="Injected"):
        client.post(f"/api/deals/{deal['id']}/position", json={"stage": "Won"})
    assert client.get(f"/api/deals/{deal['id']}").json()["stage"] == "New"
    assert client.get(f"/api/deals/{deal['id']}/counts").json()["events"] == 0


def test_every_stage_transition_applies_default_and_date_rules(client, monkeypatch):
    from datetime import datetime

    from app.domain.stages import PROBABILITIES
    from app.routes import records

    monkeypatch.setattr(records, "now", lambda: datetime(2026, 5, 1, 12, 0, tzinfo=UTC))
    closed = {"Won", "Lost"}
    for source in PROBABILITIES:
        for destination, probability in PROBABILITIES.items():
            if source == destination:
                continue
            payload = {
                "name": f"{source}-{destination}",
                "organization_id": "org-000",
                "main_contact_id": "contact-000",
                "stage": source,
                "value_cents": 1,
                "probability": 42,
                "expected_close_date": "2026-04-30",
            }
            if source in closed:
                payload["actual_close_date"] = "2020-01-02"
            deal = client.post("/api/deals", json=payload).json()
            response = client.patch(
                f"/api/deals/{deal['id']}",
                json={"stage": destination, "probability": 12},
            )
            assert response.status_code == 200
            result = response.json()
            assert result["probability"] == probability
            expected = (
                None
                if destination not in closed
                else ("2020-01-02" if source in closed else "2026-05-01")
            )
            assert result["actual_close_date"] == expected
            assert result["expected_close_date"] == "2026-04-30"
            assert client.get(f"/api/deals/{deal['id']}/counts").json()["events"] == 1
