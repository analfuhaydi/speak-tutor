"use client";

import { useState } from "react";
import { Check, Copy, RotateCcw } from "lucide-react";
import type { PhraseCard } from "@/lib/types";

interface SessionSummaryProps {
  elapsedSeconds: number;
  cards: PhraseCard[];
  onStartNew: () => void;
}

function formatDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  if (mins === 0) return `${secs}s`;
  return `${mins}m ${secs.toString().padStart(2, "0")}s`;
}

export function SessionSummary({
  elapsedSeconds,
  cards,
  onStartNew,
}: SessionSummaryProps) {
  const [copiedPhrases, setCopiedPhrases] = useState(false);

  const handleCopyPhrases = async () => {
    if (cards.length === 0 || !navigator.clipboard) return;
    const text = cards.map((card) => `- ${card.phrase}`).join("\n");
    try {
      await navigator.clipboard.writeText(text);
      setCopiedPhrases(true);
      window.setTimeout(() => setCopiedPhrases(false), 2000);
    } catch {
      // Clipboard access denied
    }
  };

  return (
    <section className="summary-shell" aria-label="Session recap">
      <div className="summary-head">
        <h1 className="summary-title">Good session.</h1>
        <p className="summary-subtitle">
          Every crisp, well-framed answer builds executive presence.
        </p>
      </div>

      <div className="summary-stats">
        <div className="summary-stat">
          <span className="summary-stat-value">
            {formatDuration(elapsedSeconds)}
          </span>
          <span className="summary-stat-label">Time speaking</span>
        </div>
        <div className="summary-stat">
          <span className="summary-stat-value">{cards.length}</span>
          <span className="summary-stat-label">Upgrades saved</span>
        </div>
      </div>

      {cards.length > 0 ? (
        <div className="summary-phrases">
          <div className="summary-section-header">
            <h2 className="summary-section-title">Phrases to keep</h2>
            <button
              id="btn-copy-phrases"
              type="button"
              className="btn-copy-phrases"
              onClick={() => void handleCopyPhrases()}
            >
              {copiedPhrases ? <Check size={13} /> : <Copy size={13} />}
              <span>{copiedPhrases ? "Copied" : "Copy phrases"}</span>
            </button>
          </div>
          <ul className="summary-phrase-list">
            {cards.map((card) => (
              <li key={card.id} className="summary-phrase-item">
                <span className="summary-phrase-main">{card.phrase}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <div className="summary-empty-card">
          Clean, composed delivery — no upgrades needed this time.
        </div>
      )}

      <div className="summary-actions">
        <button
          id="btn-new-session"
          type="button"
          className="btn-primary"
          onClick={onStartNew}
        >
          <RotateCcw size={16} />
          <span>Start another session</span>
        </button>
      </div>
    </section>
  );
}
