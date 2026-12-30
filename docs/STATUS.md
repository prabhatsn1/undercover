# Status

The pilot is built. The backend seeds the 25 claims from `data/` into SQLite and provides the claims queue, claim and policy context, agent instructions, activity, decision, sign-off and simulated payment APIs. It does not load the claims manual or `data/evals/`.

The UnderCover Agent works through backend API tools and the OpenRouter model. The dashboard shows the queue, claim details, decision, activity and read-only agent instructions. Claims refresh while the agent is working. Handler sign-off is available for an approved payout over $1,000.

## Run the product

At the repository root, install dependencies with `uv sync` and `npm install`. Put `OPENROUTER_API_KEY` in `.env` to run the agent.

- `npm run dev` starts the backend and dashboard.
- `uv run -m agent` works waiting claims in queue order.
- `uv run -m agent CLM-1001` works one claim.
- `uv run -m agent --help` shows the agent command usage without calling a model.
- `npm run check` runs Python, TypeScript, unit, coverage and Playwright checks.

SQLite state is stored in `data/undercover.sqlite3`. Set `UNDERCOVER_DB` to use another database path.
