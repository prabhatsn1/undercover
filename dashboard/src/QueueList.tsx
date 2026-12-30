import type { QueueClaim } from "./types";

interface QueueListProps {
  readonly claims: readonly QueueClaim[];
  readonly selectedId: string | null;
  readonly onSelect: (claimId: string) => void;
}

function statusLabel(status: string) {
  return status.replaceAll("_", " ");
}

export function QueueList({ claims, selectedId, onSelect }: QueueListProps) {
  return (
    <aside className="queue panel" aria-label="Claims queue">
      <div className="panel-heading">
        <h2>Queue</h2>
        <span>{claims.length} claims</span>
      </div>
      <ul>
        {claims.map((claim) => (
          <li key={claim.claim_id}>
            <button
              className={`queue-item ${selectedId === claim.claim_id ? "selected" : ""}`}
              onClick={() => {
                onSelect(claim.claim_id);
              }}
              aria-current={selectedId === claim.claim_id ? "true" : undefined}
            >
              <span className={`status-dot ${claim.status}`} />
              <span className="queue-copy">
                <span className="claim-number">{claim.claim_id}</span>
                <span className="claim-summary">{claim.summary}</span>
                <span className="claim-customer">{claim.customer_name}</span>
              </span>
              <span className={`badge ${claim.status}`}>
                {statusLabel(claim.status)}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </aside>
  );
}
