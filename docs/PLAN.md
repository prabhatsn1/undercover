# Pilot plan

Build the pilot as five phases. The backend owns claims, decisions, workflow state and payment gating; the agent uses only backend API tools; the dashboard presents the queue and claim work. SQLite is the pilot store, seeded from `data/`. Keep `data/evals/` out of agent inputs and runtime APIs.

## Phase 1: Claims API and SQLite seed

Create the SQLite schema and startup seed for the queue, policies, customers, plans, handlers and policy wording. Add backend operations to list claims with their workflow state, retrieve a claim with its related records, read the agent instructions, and read the claim activity. Keep the claims manual and all evaluation files out of the agent-facing API. Use explicit operation IDs, concise docstrings and required inputs for every operation.

- [x] `uv run pytest -q` passes the seeded-data and claim-context tests, including queue order, related policy/customer context and unknown claim handling; repository coverage stays above 80%.
- [x] FastAPI `TestClient` returns 25 claims in source order, a full `CLM-1001` detail, and read-only instructions.
- [x] API response tests confirm that claim context and queue data contain no evaluation decisions or claims-manual content.
- [x] `uv run ruff check` and `pyright` pass.

## Phase 2: Decision workflow and protected payments

Add a decision operation that records approve, decline or refer, payout where relevant, a two or three sentence explanation, and the policy section used. Move claims through waiting, in progress, waiting for sign-off and decided, recording readable activity steps. Add a separate payment operation that takes the amount and refuses payment above $1,000 until a handler signs off. Support the sign-off action for an approved claim over the limit. Persist state in SQLite across app restarts.

- [x] `uv run pytest -q` passes approval, decline, referral, activity, database persistence and sign-off cases.
- [x] API tests verify waiting to in progress to decided or waiting for sign-off transitions and read activity in recorded order.
- [x] Tests confirm a payment over $1,000 is blocked before sign-off, succeeds after sign-off, and a payment at or below $1,000 succeeds without sign-off.
- [x] `uv run ruff check` and `pyright` pass.

## Phase 3: UnderCover Agent

Replace the hello-world tool with backend API tools for reading the claim context and policy wording, recording activity, submitting the decision and requesting payment. Keep the decision rules grounded in the wording, have the agent cite the relevant section and explain in two or three sentences, and do not give the agent direct file access. Use the configured OpenRouter model and keep model calls replaceable by the existing stub-model test pattern.

- [x] `uv run pytest -q` passes agent tests using stub models and mocked backend clients; no test calls a live model.
- [x] A scripted approve flow reads claim context, wording and instructions through API tools, records progress and decision, then requests payment through the backend operation.
- [x] A scripted referral records the outcome and does not request payment.
- [x] The agent tool set exposes no eval, manual, direct filesystem or direct database access.
- [x] `uv run ruff check` and `pyright` pass.

## Phase 4: Claims dashboard

Replace the health page with the claims queue and claim detail. Show the four workflow states, the claim and supporting information, decision and reasons, and the agent's activity as it works. Add a read-only view of the agent instructions. Follow the UnderCover brand colors, type guidance, surfaces and plain US business tone.

- [x] `npm run check:ts` passes, including TypeScript, lint, formatting and unit coverage.
- [x] Dashboard tests cover queue selection, claim detail, decision and reasons, activity, instructions, sign-off, empty state and request errors.
- [x] Playwright opens the populated queue and full claim detail, verifies agent activity, and opens the read-only instructions dialog.
- [x] The dashboard displays waiting, in progress, waiting for sign-off and decided with the specified brand palette.

## Phase 5: Pilot integration and end-to-end checks

Add the command-line entry point so `uv run -m agent` works waiting claims in queue order and `uv run -m agent CLM-1001` works one claim. Finish integration coverage for API, agent and dashboard; ensure the dashboard reflects workflow updates and payment gating. Update status and run the full repository check.

- [x] `uv run -m agent --help` shows the single-claim and queue command usage without making a model call.
- [x] `npm run e2e` passes browser flows for queue/detail navigation, claim activity and decision, and an over-limit claim waiting for handler sign-off.
- [x] `npm run check` passes all Python, TypeScript, unit, coverage and Playwright checks.
- [x] `docs/STATUS.md` documents the pilot features, startup commands, and both agent CLI modes.
- [x] The agent reaches claims and instructions only through backend API tools; the backend seed and API code do not read `data/evals/`.
