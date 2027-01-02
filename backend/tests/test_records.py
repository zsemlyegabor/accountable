import pytest
from app.main import app
from fastapi.testclient import TestClient


@pytest.fixture
def client():
    with TestClient(app) as client:
        yield client


def test_create_edit_search_and_validation(client):
    org = client.post(
        "/api/organizations",
        json={"name": "  Acme  ", "website": "https://example.com"},
    )
    assert org.status_code == 201 and org.json()["name"] == "Acme"
    assert (
        client.post(
            "/api/organizations", json={"name": " ", "website": "bad"}
        ).status_code
        == 422
    )
    contact = client.post(
        "/api/contacts", json={"name": "  Alice  ", "email": "alice@example.com"}
    )
    assert contact.status_code == 201 and contact.json()["organization_id"] is None
    assert (
        client.patch(
            "/api/contacts/" + contact.json()["id"],
            json={"organization_id": org.json()["id"]},
        ).status_code
        == 200
    )
    assert (
        client.post("/api/contacts", json={"name": "Bad", "email": "bad"}).status_code
        == 422
    )
    assert (
        client.get(
            "/api/contacts", params={"q": "ALICE@EXAMPLE.COM", "status": "Lead"}
        ).json()["total"]
        == 1
    )
    assert client.get("/api/contacts", params={"sort": "name;drop"}).status_code == 422
    assert client.delete("/api/contacts/" + contact.json()["id"]).status_code == 405


def test_deal_relationship_rules_and_deletion(client):
    org = client.post("/api/organizations", json={"name": "Acme"}).json()
    contact = client.post("/api/contacts", json={"name": "Alice"}).json()
    body = {
        "name": "Opportunity",
        "organization_id": org["id"],
        "main_contact_id": contact["id"],
        "expected_close_date": "2030-01-01",
    }
    for key in ("organization_id", "main_contact_id"):
        missing = dict(body)
        missing.pop(key)
        assert client.post("/api/deals", json=missing).status_code == 422
        assert (
            client.post("/api/deals", json={**body, key: "missing"}).status_code == 422
        )
    created = client.post("/api/deals", json=body)
    assert created.status_code == 201
    deal = created.json()
    url = "/api/deals/" + deal["id"]
    assert client.patch(url, json={"organization_id": None}).status_code == 422
    assert client.patch(url, json={"main_contact_id": None}).status_code == 422
    assert client.delete("/api/organizations/" + org["id"]).status_code == 204
    assert client.get(url).json()["organization_id"] is None
    assert client.patch(url, json={"name": "Still editable"}).status_code == 200
    replacement = client.post("/api/organizations", json={"name": "Replacement"}).json()
    assert (
        client.patch(url, json={"organization_id": replacement["id"]}).status_code
        == 200
    )
    assert client.delete(url).status_code == 204
    assert client.get("/api/contacts/" + contact["id"]).status_code == 200
    assert client.get("/api/organizations/" + replacement["id"]).status_code == 200


def test_stage_edit_is_atomic_and_resets_probability(client):
    org = client.post("/api/organizations", json={"name": "Acme"}).json()
    contact = client.post("/api/contacts", json={"name": "Alice"}).json()
    deal = client.post(
        "/api/deals",
        json={
            "name": "Deal",
            "organization_id": org["id"],
            "main_contact_id": contact["id"],
            "expected_close_date": "2030-01-01",
            "probability": 33,
        },
    ).json()
    url = "/api/deals/" + deal["id"]
    result = client.patch(url, json={"stage": "Proposal", "probability": 90})
    assert result.status_code == 200 and result.json()["probability"] == 50
    assert (
        client.patch(url, json={"stage": "Won", "timezone": "Invalid/Zone"}).status_code
        == 422
    )
    assert client.get(url).json()["stage"] == "Proposal"
    won = client.patch(url, json={"stage": "Won"}).json()
    assert won["actual_close_date"] is not None
    assert (
        client.patch(url, json={"actual_close_date": "2020-01-01"}).status_code == 200
    )
    assert (
        client.patch(url, json={"stage": "Lost"}).json()["actual_close_date"]
        == "2020-01-01"
    )
    assert client.patch(url, json={"stage": "New"}).json()["actual_close_date"] is None


def test_transition_accepts_edited_close_date_and_preserves_history_on_outcome_switch(
    client,
):
    org = client.post("/api/organizations", json={"name": "Deal company"}).json()
    contact = client.post("/api/contacts", json={"name": "Person"}).json()
    deal = client.post(
        "/api/deals",
        json={
            "name": "Deal",
            "organization_id": org["id"],
            "main_contact_id": contact["id"],
            "expected_close_date": "2030-01-01",
        },
    ).json()
    url = "/api/deals/" + deal["id"]
    assert (
        client.patch(
            url, json={"stage": "Won", "actual_close_date": "2020-05-01"}
        ).json()["actual_close_date"]
        == "2020-05-01"
    )
    assert (
        client.patch(
            url, json={"stage": "Lost", "actual_close_date": "2020-06-01"}
        ).json()["actual_close_date"]
        == "2020-06-01"
    )
    assert (
        client.patch(url, json={"stage": "Won", "actual_close_date": None}).status_code
        == 422
    )
    assert client.get(url).json()["stage"] == "Lost"


def test_counts_events_and_cascade_keep_contact_history(client):
    from app.schema import stage_events
    from sqlalchemy import func, select

    org = client.post("/api/organizations", json={"name": "Count Co"}).json()
    contact = client.post(
        "/api/contacts", json={"name": "Person", "organization_id": org["id"]}
    ).json()
    deal = client.post(
        "/api/deals",
        json={
            "name": "Sale",
            "organization_id": org["id"],
            "main_contact_id": contact["id"],
            "expected_close_date": "2030-01-01",
        },
    ).json()
    assert client.get(f"/api/organizations/{org['id']}/counts").json() == {
        "contacts": 1,
        "deals": 1,
    }
    assert client.get(f"/api/deals/{deal['id']}/counts").json()["events"] == 0
    assert (
        client.patch(f"/api/deals/{deal['id']}", json={"stage": "Proposal"}).status_code
        == 200
    )
    assert (
        client.patch(f"/api/deals/{deal['id']}", json={"stage": "Proposal"}).status_code
        == 200
    )
    assert client.get(f"/api/deals/{deal['id']}/counts").json()["events"] == 1
    assert client.delete(f"/api/deals/{deal['id']}").status_code == 204
    with app.state.engine.connect() as conn:
        assert (
            conn.scalar(
                select(func.count())
                .select_from(stage_events)
                .where(stage_events.c.deal_id == deal["id"])
            )
            == 0
        )
    assert client.get(f"/api/contacts/{contact['id']}").status_code == 200


def test_related_search_filters_sort_pagination_and_nulls_last(client):
    org = client.post("/api/organizations", json={"name": "Needle Industries"}).json()
    bob = client.post(
        "/api/contacts",
        json={"name": "Search Bob", "organization_id": org["id"], "status": "Customer"},
    ).json()
    client.post("/api/contacts", json={"name": "Search Unlinked"}).json()
    result = client.get(
        "/api/contacts", params={"q": "needle", "status": "Customer", "page_size": 1}
    ).json()
    assert result["total"] == 1 and result["items"][0]["id"] == bob["id"]
    linked = client.post(
        "/api/deals",
        json={
            "name": "Related opportunity",
            "organization_id": org["id"],
            "main_contact_id": bob["id"],
            "expected_close_date": "2030-01-01",
        },
    ).json()
    assert (
        client.get("/api/deals", params={"q": "needle"}).json()["items"][0]["id"]
        == linked["id"]
    )
    assert (
        client.get("/api/deals", params={"q": "search bob"}).json()["items"][0]["id"]
        == linked["id"]
    )
    client.delete(f"/api/organizations/{org['id']}")
    rows = client.get(
        "/api/contacts",
        params={
            "q": "Search",
            "sort": "organization_name",
            "direction": "desc",
            "page_size": 100,
        },
    ).json()["items"]
    assert all(row["organization_name"] is None for row in rows)
    assert client.get("/api/deals", params={"sort": "made_up"}).status_code == 422


def test_bounds_and_sort_nulls_last(client):
    org = client.post("/api/organizations", json={"name": "Z Sort Org"}).json()
    client.post(
        "/api/contacts", json={"name": "Sort Test Linked", "organization_id": org["id"]}
    )
    client.post("/api/contacts", json={"name": "Sort Test Unlinked"})
    for direction in ("asc", "desc"):
        rows = client.get(
            "/api/contacts",
            params={
                "q": "Sort Test",
                "sort": "organization_name",
                "direction": direction,
            },
        ).json()["items"]
        assert [row["name"] for row in rows] == [
            "Sort Test Linked",
            "Sort Test Unlinked",
        ]
    body = {
        "name": "Bound",
        "organization_id": org["id"],
        "main_contact_id": "contact-000",
        "expected_close_date": "2030-01-01",
    }
    for invalid in [-1, 1.5, 90071992547410]:
        assert (
            client.post("/api/deals", json={**body, "value_cents": invalid}).status_code
            == 422
        )
    for invalid in [-1, 101, 2.5]:
        assert (
            client.post("/api/deals", json={**body, "probability": invalid}).status_code
            == 422
        )
    assert (
        client.post("/api/organizations", json={"name": "x" * 201}).status_code == 422
    )
