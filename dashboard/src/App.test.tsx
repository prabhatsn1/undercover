import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { App } from "./App";
import { ClaimPanel } from "./ClaimPanel";

const waitingClaim = {
  claim_id: "CLM-1001",
  summary: "Flight canceled",
  claim_type: "trip_delay",
  amount_claimed: 420,
  customer_name: "Maya Patel",
  status: "waiting",
  decision: null,
};

const detail = {
  claim: {
    claim_id: "CLM-1001",
    summary: "Flight canceled",
    story: "The flight was canceled by the airline.",
    incident_date: "2026-06-18",
    incident_location: "Rome, Italy",
    amount_claimed: 420,
    documents: [{ name: "Carrier notice", content: "Crew availability." }],
  },
  policy: { plan: "premium", add_ons: [], trip: { destination: "Rome" } },
  customer: { name: "Maya Patel", previous_claims: [] },
  plan: { name: "UnderCover Premium", deductible: 50 },
  status: "waiting",
  decision: null,
  payment: 0,
  signed_off: false,
  activity: [],
};

function response(data: unknown) {
  return new Response(JSON.stringify(data), { status: 200 });
}

function requestUrl(input: RequestInfo | URL) {
  if (input instanceof Request) return input.url;
  if (input instanceof URL) return input.href;
  return input;
}

function setupFetch() {
  vi.stubGlobal(
    "fetch",
    vi.fn((input: RequestInfo | URL) => {
      const url = requestUrl(input);
      if (url === "/api/claims")
        return Promise.resolve(response([waitingClaim]));
      if (url === "/api/claims/CLM-1001")
        return Promise.resolve(response(detail));
      if (url === "/api/policy-wording")
        return Promise.resolve(response({ wording: "Section 3" }));
      if (url === "/api/instructions")
        return Promise.resolve(
          response({ instructions: "Use the policy wording." }),
        );
      return Promise.resolve(response({}));
    }),
  );
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it("shows the queue and full claim context", async () => {
  setupFetch();
  render(<App />);
  expect(await screen.findByText("CLM-1001")).toBeDefined();
  expect(
    await screen.findByText("The flight was canceled by the airline."),
  ).toBeDefined();
  expect(screen.getByText("Carrier notice")).toBeDefined();
  expect(screen.getByText("No previous claims.")).toBeDefined();
});

it("shows agent instructions as read-only text", async () => {
  setupFetch();
  render(<App />);
  fireEvent.click(screen.getByRole("button", { name: "Agent instructions" }));
  expect(await screen.findByText("Use the policy wording.")).toBeDefined();
  expect(screen.queryByRole("textbox")).toBeNull();
});

it("shows an existing decision and activity", async () => {
  const decided = {
    ...detail,
    status: "decided",
    decision: {
      outcome: "approve",
      payout: 300,
      explanation: "The delay is covered. Section 3 applies.",
      policy_section: "Section 3",
    },
    activity: ["Agent checked the carrier notice."],
  };
  vi.stubGlobal(
    "fetch",
    vi.fn((input: RequestInfo | URL) => {
      const url = requestUrl(input);
      if (url === "/api/claims")
        return Promise.resolve(response([{ ...waitingClaim, ...decided }]));
      if (url === "/api/claims/CLM-1001")
        return Promise.resolve(response(decided));
      if (url === "/api/policy-wording")
        return Promise.resolve(response({ wording: "Section 3" }));
      return Promise.resolve(response({}));
    }),
  );
  render(<App />);
  expect(await screen.findByText("Approved · $300.00")).toBeDefined();
  expect(screen.getByText("Agent checked the carrier notice.")).toBeDefined();
});

it("can select another claim from the queue", async () => {
  const second = {
    ...waitingClaim,
    claim_id: "CLM-1002",
    summary: "Bag delayed",
  };
  vi.stubGlobal(
    "fetch",
    vi.fn((input: RequestInfo | URL) => {
      const url = requestUrl(input);
      if (url === "/api/claims")
        return Promise.resolve(response([waitingClaim, second]));
      if (url === "/api/claims/CLM-1001")
        return Promise.resolve(response(detail));
      if (url === "/api/claims/CLM-1002")
        return Promise.resolve(
          response({
            ...detail,
            claim: {
              ...detail.claim,
              claim_id: "CLM-1002",
              summary: "Bag delayed",
            },
          }),
        );
      return Promise.resolve(response({ wording: "Section 3" }));
    }),
  );
  render(<App />);
  fireEvent.click(await screen.findByRole("button", { name: /CLM-1002/ }));
  expect(
    await screen.findByRole("heading", { name: "Bag delayed" }),
  ).toBeDefined();
});

it("offers sign-off when an approved payout is over the limit", async () => {
  const approval = {
    ...detail,
    status: "waiting_for_sign_off",
    decision: {
      outcome: "approve",
      payout: 1200,
      explanation: "Eligible costs are covered. Section 3 applies.",
      policy_section: "Section 3",
    },
  };
  vi.stubGlobal(
    "fetch",
    vi.fn((input: RequestInfo | URL) => {
      const url = requestUrl(input);
      if (url === "/api/claims")
        return Promise.resolve(
          response([{ ...waitingClaim, status: "waiting_for_sign_off" }]),
        );
      if (url === "/api/claims/CLM-1001")
        return Promise.resolve(response(approval));
      if (url === "/api/policy-wording")
        return Promise.resolve(response({ wording: "Section 3" }));
      return Promise.resolve(response({}));
    }),
  );
  render(<App />);
  expect(
    await screen.findByText(
      "This payout is over $1,000 and needs handler sign-off before payment.",
    ),
  ).toBeDefined();
  expect(screen.getByRole("button", { name: "Sign off payout" })).toBeDefined();
});

it("records a handler sign-off", async () => {
  let signedOff = false;
  const approval = {
    ...detail,
    status: "waiting_for_sign_off",
    decision: {
      outcome: "approve",
      payout: 1200,
      explanation: "Eligible costs are covered. Section 3 applies.",
      policy_section: "Section 3",
    },
  };
  vi.stubGlobal(
    "fetch",
    vi.fn((input: RequestInfo | URL) => {
      const url = requestUrl(input);
      if (url === "/api/claims")
        return Promise.resolve(
          response([
            {
              ...waitingClaim,
              status: signedOff ? "decided" : "waiting_for_sign_off",
            },
          ]),
        );
      if (url === "/api/claims/CLM-1001")
        return Promise.resolve(
          response(
            signedOff
              ? {
                  ...approval,
                  status: "decided",
                  signed_off: true,
                  activity: ["Handler signed off on the payout."],
                }
              : approval,
          ),
        );
      if (url === "/api/policy-wording")
        return Promise.resolve(response({ wording: "Section 3" }));
      if (url.endsWith("/sign-off")) {
        signedOff = true;
        return Promise.resolve(response({}));
      }
      return Promise.resolve(response({}));
    }),
  );
  render(<App />);
  fireEvent.click(
    await screen.findByRole("button", { name: "Sign off payout" }),
  );
  expect(
    await screen.findByText("Handler signed off on the payout."),
  ).toBeDefined();
});

it("shows a load error for failed instructions and closes the dialog", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn((input: RequestInfo | URL) => {
      const url = requestUrl(input);
      if (url === "/api/claims")
        return Promise.resolve(response([waitingClaim]));
      if (url === "/api/claims/CLM-1001")
        return Promise.resolve(response(detail));
      if (url === "/api/policy-wording")
        return Promise.resolve(response({ wording: "Section 3" }));
      return Promise.resolve(new Response("{}", { status: 500 }));
    }),
  );
  render(<App />);
  fireEvent.click(screen.getByRole("button", { name: "Agent instructions" }));
  expect(await screen.findByRole("alert")).toBeDefined();
});

it("shows an empty queue message", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(() => Promise.resolve(response([]))),
  );
  render(<App />);
  expect(await screen.findByText("Select a claim to review.")).toBeDefined();
});

it("renders declined and referred decisions and customer history", () => {
  const decided = {
    ...detail,
    customer: {
      ...detail.customer,
      previous_claims: [
        { filed_on: "2024-08-19", summary: "Late bag", outcome: "approved" },
      ],
    },
    policy: { ...detail.policy, add_ons: ["electronics_plus"] },
    decision: {
      outcome: "decline" as const,
      payout: 0,
      explanation: "This loss is excluded. Section 5 applies.",
      policy_section: "Section 5",
    },
  };
  const { rerender } = render(
    <ClaimPanel
      detail={decided}
      wording="Section 5"
      onSignOff={() => undefined}
    />,
  );
  expect(screen.getByText("Declined")).toBeDefined();
  expect(screen.getByText("Late bag", { exact: false })).toBeDefined();
  expect(screen.getByText("electronics_plus", { exact: false })).toBeDefined();
  rerender(
    <ClaimPanel
      detail={{
        ...decided,
        decision: { ...decided.decision, outcome: "refer" },
      }}
      wording="Section 5"
      onSignOff={() => undefined}
    />,
  );
  expect(screen.getByText("Referred for review")).toBeDefined();
});

it("shows a backend error", async () => {
  vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));
  render(<App />);
  await waitFor(() => {
    expect(screen.getByRole("alert")).toBeDefined();
  });
});
