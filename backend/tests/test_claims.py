"""Tests for seeded claim records and the decision workflow."""

import json

import pytest
from fastapi.testclient import TestClient

from backend import main


@pytest.fixture
def client(tmp_path, monkeypatch):
    monkeypatch.setattr(main, "DB_PATH", tmp_path / "claims.sqlite3")
    with TestClient(main.app) as test_client:
        yield test_client


def test_seed_queue_and_claim_context(client):
    claims = client.get("/api/claims").json()
    detail = client.get("/api/claims/CLM-1001").json()
    instructions = client.get("/api/instructions").json()["instructions"]

    assert len(claims) == 25
    assert claims[0]["claim_id"] == "CLM-1001"
    assert claims[0]["status"] == "waiting"
    assert detail["policy"]["policy_id"] == "POL-2001"
    assert detail["customer"]["name"] == "Maya Patel"
    assert detail["plan"]["plan"] == "premium"
    assert "sign-off" in instructions
    assert client.get("/api/claims/unknown").status_code == 404
    assert "manual" not in json.dumps(detail).lower()
    assert "eval" not in json.dumps(claims).lower()


def test_decision_activity_and_payment_gate(client):
    response = client.post("/api/claims/CLM-1001/start")
    assert response.json()["status"] == "in_progress"
    decision = {
        "outcome": "approve",
        "payout": 420,
        "explanation": "The carrier canceled the flight for a crew problem. "
        "Section 3 covers reasonable delay costs.",
        "policy_section": "Section 3",
    }
    result = client.post("/api/claims/CLM-1001/decision", json=decision).json()
    assert result["status"] == "decided"
    assert result["decision"]["outcome"] == "approve"
    assert (
        client.post("/api/claims/CLM-1001/payment", json={"amount": 420}).status_code
        == 200
    )
    assert len(client.get("/api/claims/CLM-1001/activity").json()) == 3


def test_over_limit_needs_sign_off(client):
    client.post(
        "/api/claims/CLM-1001/decision",
        json={
            "outcome": "approve",
            "payout": 1200,
            "explanation": "Covered expenses are eligible. Section 3 sets the limit.",
            "policy_section": "Section 3",
        },
    )
    assert client.get("/api/claims/CLM-1001").json()["status"] == "waiting_for_sign_off"
    assert (
        client.post("/api/claims/CLM-1001/payment", json={"amount": 1200}).status_code
        == 403
    )
    assert client.post("/api/claims/CLM-1001/sign-off").status_code == 200
    assert (
        client.post("/api/claims/CLM-1001/payment", json={"amount": 1200}).status_code
        == 200
    )


def test_decline_and_refer_have_no_payout(client):
    for claim_id, outcome in [("CLM-1001", "decline"), ("CLM-1002", "refer")]:
        response = client.post(
            f"/api/claims/{claim_id}/decision",
            json={
                "outcome": outcome,
                "payout": 0,
                "explanation": "The claim needs review. Section 11 applies.",
                "policy_section": "Section 11",
            },
        )
        assert response.json()["status"] == "decided"


def test_decision_requires_two_or_three_explanation_sentences(client):
    response = client.post(
        "/api/claims/CLM-1001/decision",
        json={
            "outcome": "decline",
            "payout": 0,
            "explanation": "This is one sentence.",
            "policy_section": "Section 5",
        },
    )
    assert response.status_code == 422


def test_state_survives_reinitialization(client):
    client.post(
        "/api/claims/CLM-1001/decision",
        json={
            "outcome": "approve",
            "payout": 100,
            "explanation": "Covered. Section 3 applies.",
            "policy_section": "Section 3",
        },
    )
    main.initialize()
    assert client.get("/api/claims/CLM-1001").json()["decision"]["payout"] == 100
