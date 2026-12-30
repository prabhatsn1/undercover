import { useCallback, useEffect, useState } from "react";
import "./App.css";
import { ClaimPanel } from "./ClaimPanel";
import { QueueList } from "./QueueList";
import type { ClaimDetail, QueueClaim } from "./types";

interface InstructionsResponse {
  instructions: string;
}

interface WordingResponse {
  readonly wording: string;
}

interface InstructionsDialogProps {
  readonly instructions: string;
  readonly onClose: () => void;
}

async function getJson<T>(url: string): Promise<T> {
  const response = await fetch(url);
  if (!response.ok)
    throw new Error(`Request failed: ${String(response.status)}`);
  return (await response.json()) as T;
}

function InstructionsDialog({
  instructions,
  onClose,
}: InstructionsDialogProps) {
  return (
    <div className="modal-backdrop" role="presentation">
      <section
        className="instructions-modal panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="instructions-title"
      >
        <div className="panel-heading">
          <h2 id="instructions-title">Agent instructions</h2>
          <button className="quiet-button" onClick={onClose}>
            Close
          </button>
        </div>
        <pre>{instructions}</pre>
      </section>
    </div>
  );
}

export function App() {
  const [claims, setClaims] = useState<QueueClaim[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<ClaimDetail | null>(null);
  const [instructions, setInstructions] = useState<string | null>(null);
  const [wording, setWording] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      const queue = await getJson<QueueClaim[]>("/api/claims");
      setClaims(queue);
      if (!selectedId && queue.length) setSelectedId(queue[0].claim_id);
      if (selectedId) {
        const [claim, policy] = await Promise.all([
          getJson<ClaimDetail>(`/api/claims/${selectedId}`),
          getJson<WordingResponse>("/api/policy-wording"),
        ]);
        setDetail(claim);
        setWording(policy.wording);
      }
      setError(null);
    } catch {
      setError("The claims service is unavailable.");
    }
  }, [selectedId]);

  useEffect(() => {
    const firstRefresh = window.setTimeout(() => {
      void refresh();
    }, 0);
    const timer = window.setInterval(() => {
      void refresh();
    }, 2000);
    return () => {
      window.clearTimeout(firstRefresh);
      window.clearInterval(timer);
    };
  }, [refresh]);

  async function showInstructions() {
    try {
      const result = await getJson<InstructionsResponse>("/api/instructions");
      setInstructions(result.instructions);
    } catch {
      setError("Agent instructions could not be loaded.");
    }
  }

  async function signOff() {
    if (!detail) return;
    const response = await fetch(
      `/api/claims/${detail.claim.claim_id}/sign-off`,
      {
        method: "POST",
      },
    );
    if (response.ok) {
      await refresh();
    } else {
      setError("Handler sign-off could not be recorded.");
    }
  }

  return (
    <main className="shell">
      <header className="topbar">
        <a className="wordmark" href="#queue" aria-label="UnderCover claims">
          <span className="mark" aria-hidden="true">
            U
          </span>
          <span>
            UnderCover <small>CLAIMS</small>
          </span>
        </a>
        <div className="top-actions">
          <span className="service-state">
            <i /> Pilot workspace
          </span>
          <button
            className="quiet-button"
            onClick={() => {
              void showInstructions();
            }}
          >
            Agent instructions
          </button>
        </div>
      </header>

      <section className="intro">
        <div>
          <p className="eyebrow">CLAIMS OPERATIONS</p>
          <h1>Claims queue</h1>
          <p className="subheading">
            Review claim decisions and agent activity.
          </p>
        </div>
        <div className="queue-count">
          <strong>{claims.length}</strong>
          <span>claims in queue</span>
        </div>
      </section>

      {error && (
        <p className="error-banner" role="alert">
          {error}
        </p>
      )}

      <div className="workspace" id="queue">
        <QueueList
          claims={claims}
          selectedId={selectedId}
          onSelect={setSelectedId}
        />
        <ClaimPanel
          detail={detail}
          wording={wording}
          onSignOff={() => {
            void signOff();
          }}
        />
      </div>

      {instructions !== null && (
        <InstructionsDialog
          instructions={instructions}
          onClose={() => {
            setInstructions(null);
          }}
        />
      )}
    </main>
  );
}
