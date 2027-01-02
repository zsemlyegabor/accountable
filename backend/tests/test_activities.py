import pytest
from app.main import app
from fastapi.testclient import TestClient


@pytest.fixture
def client():
    with TestClient(app) as client:
        yield client


def make_records(client):
    org = client.post("/api/organizations", json={"name": "Org"}).json()
    alice = client.post("/api/contacts", json={"name": "Alice test"}).json()
    bob = client.post("/api/contacts", json={"name": "Bob test"}).json()
    deal = client.post(
        "/api/deals",
        json={
            "name": "History test",
            "organization_id": org["id"],
            "main_contact_id": alice["id"],
            "expected_close_date": "2030-01-01",
        },
    ).json()
    return alice, bob, deal


def test_captured_contact_history_and_deal_deletion(client):
    alice, bob, deal = make_records(client)
    direct = client.post(
        "/api/activities",
        json={
            "contact_id": alice["id"],
            "type": "Note",
            "description": "Direct",
            "occurred_at": "2026-01-01T10:00:00Z",
        },
    ).json()
    first = client.post(
        "/api/activities",
        json={
            "deal_id": deal["id"],
            "type": "Call",
            "description": "First",
            "follow_up_date": "2026-02-01",
            "occurred_at": "2026-01-02T10:00:00Z",
        },
    ).json()
    assert first["captured_contact_id"] == alice["id"]
    client.patch(
        f"/api/deals/{deal['id']}",
        json={"main_contact_id": bob["id"], "stage": "Proposal"},
    )
    second = client.post(
        "/api/activities",
        json={
            "deal_id": deal["id"],
            "type": "Email",
            "description": "Second",
            "occurred_at": "2026-01-03T10:00:00Z",
        },
    ).json()
    assert second["captured_contact_id"] == bob["id"]
    assert (
        client.patch(
            f"/api/activities/{first['id']}",
            json={"description": "First edited", "follow_up_done": True},
        ).status_code
        == 200
    )
    alice_rows = client.get(f"/api/contacts/{alice['id']}/timeline").json()["items"]
    bob_rows = client.get(f"/api/contacts/{bob['id']}/timeline").json()["items"]
    deal_rows = client.get(f"/api/deals/{deal['id']}/timeline").json()["items"]
    assert {row["id"] for row in alice_rows} == {direct["id"], first["id"]}
    assert (
        alice_rows[0]["description"] == "First edited"
        and alice_rows[0]["follow_up_done"]
    )
    assert {row["id"] for row in bob_rows} == {second["id"]}
    assert {row["id"] for row in deal_rows if row["entry_type"] == "activity"} == {
        first["id"],
        second["id"],
    }
    assert len([row for row in deal_rows if row["entry_type"] == "stage_event"]) == 1
    assert (
        client.patch(
            f"/api/activities/{first['id']}", json={"captured_contact_id": bob["id"]}
        ).status_code
        == 422
    )
    client.delete(f"/api/deals/{deal['id']}")
    assert client.get(f"/api/activities/{first['id']}").status_code == 404
    assert client.get(f"/api/activities/{second['id']}").status_code == 404
    assert [
        row["id"]
        for row in client.get(f"/api/contacts/{alice['id']}/timeline").json()["items"]
    ] == [direct["id"]]
    assert client.get(f"/api/contacts/{bob['id']}/timeline").json()["total"] == 0


def test_follow_up_rules_validation_and_pagination(client):
    alice, _bob, deal = make_records(client)
    assert (
        client.post(
            "/api/activities",
            json={
                "contact_id": alice["id"],
                "deal_id": deal["id"],
                "type": "Call",
                "description": "both",
            },
        ).status_code
        == 422
    )
    assert (
        client.post(
            "/api/activities", json={"type": "Call", "description": "neither"}
        ).status_code
        == 422
    )
    assert (
        client.post(
            "/api/activities",
            json={
                "contact_id": alice["id"],
                "type": "Call",
                "description": "naive",
                "occurred_at": "2026-01-01T00:00:00",
            },
        ).status_code
        == 422
    )
    first = client.post(
        "/api/activities",
        json={
            "contact_id": alice["id"],
            "type": "Call",
            "description": "call",
            "follow_up_date": "2026-02-01",
        },
    ).json()
    url = f"/api/activities/{first['id']}"
    assert (
        client.patch(url, json={"follow_up_done": True}).json()["follow_up_done"]
        is True
    )
    assert (
        client.patch(url, json={"follow_up_date": "2026-03-01"}).json()[
            "follow_up_done"
        ]
        is True
    )
    assert (
        client.patch(url, json={"follow_up_date": None}).json()["follow_up_done"]
        is False
    )
    assert (
        client.patch(url, json={"follow_up_date": "2026-03-02"}).json()[
            "follow_up_done"
        ]
        is False
    )
    assert client.patch(url, json={"follow_up_done": True}).status_code == 200
    assert (
        client.patch(url, json={"follow_up_done": False}).json()["follow_up_done"]
        is False
    )
    client.post(
        "/api/activities",
        json={
            "contact_id": alice["id"],
            "type": "Note",
            "description": "older",
            "occurred_at": "2020-01-01T00:00:00Z",
        },
    )
    page = client.get(f"/api/contacts/{alice['id']}/timeline?page=1&page_size=1").json()
    assert page["total"] == 2 and page["items"][0]["id"] == first["id"]
    assert client.delete(url).status_code == 204
    assert client.get(f"/api/contacts/{alice['id']}/timeline").json()["total"] == 1
