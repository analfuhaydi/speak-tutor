"use client";

import { useState } from "react";
import { Check, Copy, RotateCcw } from "lucide-react";
import type { CoachingCard } from "@/lib/types";

interface SessionSummaryProps {
  elapsedSeconds: number;
  cards: CoachingCard[];
  turnCount: number;
  hasTrace: boolean;
  onCopyTrace: () => Promise<boolean>;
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
  turnCount,
  hasTrace,
  onCopyTrace,
  onStartNew,
}: SessionSummaryProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    const ok = await onCopyTrace();
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <section className="summary-shell" aria-label="Session recap">
      <div className="summary-head">
        <h1 className="summary-title">Good session.</h1>
        <p className="summary-subtitle">
          Every minute you speak out loud makes the next conversation easier.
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
          <span className="summary-stat-value">{turnCount}</span>
          <span className="summary-stat-label">Turns spoken</span>
        </div>
        <div className="summary-stat">
          <span className="summary-stat-value">{cards.length}</span>
          <span className="summary-stat-label">Phrases saved</span>
        </div>
      </div>

      {cards.length > 0 && (
        <div className="summary-phrases">
          <h2 className="summary-section-title">Phrases to keep</h2>
          <ul className="summary-phrase-list">
            {cards.map((card) => {
              const phrase =
                card.type === "grammar_correction"
                  ? card.naturalVersion
                  : card.type === "phrasing_upgrade"
                    ? card.professionalVersion
                    : card.type === "arabic_rescue"
                      ? card.englishPhrase
                      : card.word;

              const context =
                card.type === "grammar_correction"
                  ? card.whatYouSaid
                  : card.type === "arabic_rescue"
                    ? card.arabicPhrase
                    : card.type === "phrasing_upgrade"
                      ? card.original
                      : card.phoneticHint;

              return (
                <li key={card.id} className="summary-phrase-item">
                  <span className="summary-phrase-main">{phrase}</span>
                  {context && (
                    <span
                      className="summary-phrase-context"
                      dir={card.type === "arabic_rescue" ? "rtl" : "ltr"}
                    >
                      {context}
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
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

        {hasTrace && (
          <button
            id="btn-copy-trace"
            type="button"
            className="btn-trace-copy"
            onClick={() => void handleCopy()}
          >
            {copied ? <Check size={13} /> : <Copy size={13} />}
            <span>{copied ? "Call trace copied" : "Copy call trace"}</span>
          </button>
        )}
      </div>
    </section>
  );
}
