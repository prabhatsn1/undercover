"""Tests for agent API tools and scripted model interactions."""

import json

import pytest
from fastapi.testclient import TestClient
from langchain_core.language_models.fake_chat_models import GenericFakeChatModel
from langchain_core.messages import AIMessage

from agent import main as agent
from backend import main as backend_main
from backend.main import app


class StubModel(GenericFakeChatModel):
    """A chat model that gives scripted replies in place of a real model."""

    def bind_tools(self, tools, **kwargs):
        return self


@pytest.fixture
def client(tmp_path, monkeypatch):
    monkeypatch.setattr(backend_main, "DB_PATH", tmp_path / "agent.sqlite3")
    monkeypatch.setattr(agent, "backend", lambda: TestClient(app))


def call(name, args, identifier):
    return AIMessage(
        content="",
        tool_calls=[{"name": name, "args": args, "id": identifier}],
    )


def test_approve_flow_uses_backend_tools(client):
    messages = [
        call("read_claim", {"claim_id": "CLM-1001"}, "1"),
        call("read_policy_wording", {}, "2"),
        call("read_agent_instructions", {}, "3"),
        call(
            "record_progress",
            {"claim_id": "CLM-1001", "message": "Checking the carrier evidence."},
            "4",
        ),
        call(
            "record_decision",
            {
                "claim_id": "CLM-1001",
                "outcome": "approve",
                "payout": 420,
                "explanation": "The crew cancellation is covered. "
                "Section 3 covers reasonable expenses.",
                "policy_section": "Section 3",
            },
            "5",
        ),
        call("request_payment", {"claim_id": "CLM-1001", "amount": 420}, "6"),
        AIMessage(content="Approved for $420 under Section 3."),
    ]

    assert agent.run("CLM-1001", "one", StubModel(messages=iter(messages)))
    detail = json.loads(agent.read_claim.invoke({"claim_id": "CLM-1001"}))
    assert detail["payment"] == 420
    assert detail["status"] == "decided"
    assert any("carrier evidence" in line for line in detail["activity"])


def test_refer_flow_does_not_request_payment(client):
    messages = [
        call("read_claim", {"claim_id": "CLM-1002"}, "1"),
        call("read_policy_wording", {}, "2"),
        call(
            "record_decision",
            {
                "claim_id": "CLM-1002",
                "outcome": "refer",
                "payout": 0,
                "explanation": "The loss needs further review. Section 5 applies.",
                "policy_section": "Section 5",
            },
            "3",
        ),
        AIMessage(content="Referred for review under Section 5."),
    ]

    assert "Referred" in agent.run(
        "CLM-1002", "two", StubModel(messages=iter(messages))
    )
    detail = json.loads(agent.read_claim.invoke({"claim_id": "CLM-1002"}))
    assert detail["decision"]["outcome"] == "refer"
    assert detail["payment"] == 0


def test_tools_do_not_expose_local_data_or_database():
    assert {tool.name for tool in agent.TOOLS} == {
        "read_claim",
        "read_policy_wording",
        "read_agent_instructions",
        "record_progress",
        "record_decision",
        "request_payment",
    }


def test_model_name(monkeypatch):
    monkeypatch.setenv("OPENROUTER_API_KEY", "test-key")
    monkeypatch.delenv("MODEL_NAME", raising=False)
    assert agent.model().model_name == "openai/gpt-6-luna"
    monkeypatch.setenv("MODEL_NAME", "openrouter/free")
    assert agent.model().model_name == "openrouter/free"
