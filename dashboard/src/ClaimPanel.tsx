import type { ClaimDetail } from "./types";

interface ClaimPanelProps {
  readonly detail: ClaimDetail | null;
  readonly wording: string | null;
  readonly onSignOff: () => void;
}

interface DetailProps {
  readonly detail: ClaimDetail;
}

function money(amount: number) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(amount);
}

function statusLabel(status: string) {
  return status.replaceAll("_", " ");
}

function decisionLabel(detail: ClaimDetail) {
  const decision = detail.decision;
  if (!decision) return null;
  if (decision.outcome === "approve")
    return `Approved · ${money(decision.payout)}`;
  if (decision.outcome === "decline") return "Declined";
  return "Referred for review";
}

function DecisionBanner({ detail }: DetailProps) {
  if (!detail.decision) {
    return (
      <p className="pending-decision">
        Decision pending · {money(detail.claim.amount_claimed)} claimed
      </p>
    );
  }
  return (
    <>
      <span className={`decision-icon ${detail.decision.outcome}`}>
        {detail.decision.outcome === "approve" ? "✓" : "•"}
      </span>
      <div>
        <p className="eyebrow">
          AGENT DECISION · {detail.decision.policy_section}
        </p>
        <strong>{decisionLabel(detail)}</strong>
        <p>{detail.decision.explanation}</p>
      </div>
    </>
  );
}

function Documents({ detail }: DetailProps) {
  return (
    <section className="detail-block documents">
      <h3>Supporting documents</h3>
      {detail.claim.documents.map((document) => (
        <article key={document.name}>
          <strong>{document.name}</strong>
          <p>{document.content}</p>
        </article>
      ))}
    </section>
  );
}

function ClaimHistory({ detail }: DetailProps) {
  return (
    <section className="detail-block history">
      <h3>Claim history</h3>
      {detail.customer.previous_claims.length ? (
        detail.customer.previous_claims.map((claim) => (
          <p key={claim.filed_on}>
            <strong>{claim.filed_on}</strong> · {claim.summary} ·{" "}
            {claim.outcome}
          </p>
        ))
      ) : (
        <p>No previous claims.</p>
      )}
    </section>
  );
}

export function ClaimPanel({ detail, wording, onSignOff }: ClaimPanelProps) {
  if (!detail)
    return (
      <section className="claim-view panel empty">
        Select a claim to review.
      </section>
    );

  return (
    <section className="claim-view panel" aria-label="Claim details">
      <div className="claim-heading">
        <div>
          <p className="eyebrow">
            {detail.claim.claim_id} · {detail.claim.incident_date}
          </p>
          <h2>{detail.claim.summary}</h2>
          <p className="claim-meta">
            {detail.customer.name} <span>·</span>{" "}
            {detail.claim.incident_location}
          </p>
        </div>
        <span className={`badge large ${detail.status}`}>
          {statusLabel(detail.status)}
        </span>
      </div>

      <div className="decision-banner">
        <DecisionBanner detail={detail} />
      </div>

      {detail.status === "waiting_for_sign_off" && (
        <div className="signoff-row">
          <p>
            This payout is over $1,000 and needs handler sign-off before
            payment.
          </p>
          <button className="primary-button" onClick={onSignOff}>
            Sign off payout
          </button>
        </div>
      )}

      <div className="details-grid">
        <section className="detail-block">
          <h3>Customer story</h3>
          <p>{detail.claim.story}</p>
        </section>
        <section className="detail-block">
          <h3>Policy</h3>
          <p>
            {detail.plan.name} · {detail.policy.trip.destination}
          </p>
          <p>Deductible: {money(detail.plan.deductible)}</p>
          <p>
            Add-ons:{" "}
            {detail.policy.add_ons.length
              ? detail.policy.add_ons.join(", ")
              : "None"}
          </p>
        </section>
      </div>

      <Documents detail={detail} />
      <ClaimHistory detail={detail} />

      <section className="activity-block">
        <div className="panel-heading">
          <h3>Agent activity</h3>
          <span>Updates automatically</span>
        </div>
        {detail.activity.length ? (
          <ol>
            {detail.activity.map((item, index) => (
              <li key={`${String(index)}-${item}`}>
                <i />
                {item}
              </li>
            ))}
          </ol>
        ) : (
          <p className="muted">The agent has not started this claim.</p>
        )}
      </section>

      <details className="wording">
        <summary>Policy wording</summary>
        <pre>{wording ?? "Loading policy wording…"}</pre>
      </details>
    </section>
  );
}
