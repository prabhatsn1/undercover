"""The UnderCover claims agent and command-line entry point."""

import argparse
import json
import os
import sys

import httpx
from dotenv import load_dotenv
from langchain.agents import create_agent
from langchain_core.language_models import BaseChatModel
from langchain_core.tools import tool
from langchain_openai import ChatOpenAI
from pydantic import SecretStr

load_dotenv(override=True)

BACKEND_URL = "http://localhost:8000"
OPENROUTER_BASE_URL = "https://openrouter.ai/api/v1"
DEFAULT_MODEL = "openai/gpt-6-luna"


def backend() -> httpx.Client:
    """Return a client for the UnderCover backend."""
    return httpx.Client(base_url=BACKEND_URL, timeout=30)


def request(method: str, path: str, payload: dict | None = None) -> dict | list | str:
    """Call an UnderCover API operation."""
    with backend() as client:
        response = client.request(method, path, json=payload)
    response.raise_for_status()
    return response.json()


@tool
def read_claim(claim_id: str) -> str:
    """Read the claim and its related policy and customer information."""
    return json.dumps(request("GET", f"/api/claims/{claim_id}"))


@tool
def read_policy_wording() -> str:
    """Read the policy wording used for claim decisions."""
    return json.dumps(request("GET", "/api/policy-wording"))


@tool
def read_agent_instructions() -> str:
    """Read the current UnderCover Agent instructions."""
    return json.dumps(request("GET", "/api/instructions"))


@tool
def record_progress(claim_id: str, message: str) -> str:
    """Record a short step in the claim activity."""
    return json.dumps(
        request("POST", f"/api/claims/{claim_id}/activity", {"message": message})
    )


@tool
def record_decision(
    claim_id: str,
    outcome: str,
    payout: float,
    explanation: str,
    policy_section: str,
) -> str:
    """Save an approve, decline or refer decision for a claim."""
    return json.dumps(
        request(
            "POST",
            f"/api/claims/{claim_id}/decision",
            {
                "outcome": outcome,
                "payout": payout,
                "explanation": explanation,
                "policy_section": policy_section,
            },
        )
    )


@tool
def request_payment(claim_id: str, amount: float) -> str:
    """Request a simulated payment for an approved claim."""
    return json.dumps(
        request("POST", f"/api/claims/{claim_id}/payment", {"amount": amount})
    )


TOOLS = [
    read_claim,
    read_policy_wording,
    read_agent_instructions,
    record_progress,
    record_decision,
    request_payment,
]


def model() -> ChatOpenAI:
    """Return the model named in MODEL_NAME, or GPT-6 Luna by default."""
    name = os.getenv("MODEL_NAME")
    return ChatOpenAI(
        model=name or DEFAULT_MODEL,
        base_url=OPENROUTER_BASE_URL,
        api_key=SecretStr(os.environ["OPENROUTER_API_KEY"]),
        reasoning_effort=None if name else "low",
    )


def run(claim_id: str, thread_id: str, llm: BaseChatModel | None = None) -> str:
    """Run the agent on one claim and return its final reply."""
    request("POST", f"/api/claims/{claim_id}/start")
    instructions = request("GET", "/api/instructions")
    if not isinstance(instructions, dict):
        raise TypeError("The backend returned invalid agent instructions")
    agent = create_agent(
        llm or model(), tools=TOOLS, system_prompt=instructions["instructions"]
    )
    result = agent.invoke(
        {"messages": [{"role": "user", "content": f"Work claim {claim_id}."}]},
        config={"configurable": {"thread_id": thread_id}},
    )
    return str(result["messages"][-1].content)


def main() -> None:
    """Work one claim or the waiting queue from the command line."""
    parser = argparse.ArgumentParser(description="Work UnderCover claims")
    parser.add_argument("claim_id", nargs="?", help="work only this claim")
    args = parser.parse_args(sys.argv[1:])
    if args.claim_id:
        print(run(args.claim_id, args.claim_id))
        return
    claims = request("GET", "/api/claims")
    if not isinstance(claims, list):
        raise TypeError("The backend returned an invalid claims queue")
    for claim in claims:
        if claim["status"] == "waiting":
            print(run(claim["claim_id"], claim["claim_id"]))


if __name__ == "__main__":
    main()
