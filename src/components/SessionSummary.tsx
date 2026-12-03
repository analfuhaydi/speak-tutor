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
  const [copiedTrace, setCopiedTrace] = useState(false);
  const [copiedPhrases, setCopiedPhrases] = useState(false);

  const handleCopyTrace = async () => {
    const ok = await onCopyTrace();
    if (ok) {
      setCopiedTrace(true);
      window.setTimeout(() => setCopiedTrace(false), 2000);
    }
  };

  const handleCopyPhrases = async () => {
    if (cards.length === 0 || !navigator.clipboard) return;
    const lines = cards.map((card) => {
      if (card.type === "grammar_correction") {
        return `- ${card.naturalVersion} (instead of: ${card.whatYouSaid})`;
      }
      if (card.type === "phrasing_upgrade") {
        const hasBoth =
          card.casualVersion &&
          card.professionalVersion &&
          card.casualVersion !== card.professionalVersion;
        return hasBoth
          ? `- Work: ${card.professionalVersion} | Casual: ${card.casualVersion}`
          : `- ${card.professionalVersion}`;
      }
      if (card.type === "arabic_rescue") {
        return `- ${card.englishPhrase}${card.arabicPhrase ? ` (${card.arabicPhrase})` : ""}`;
      }
      return `- ${card.word}${card.phoneticHint ? ` — ${card.phoneticHint}` : ""}`;
    });

    try {
      await navigator.clipboard.writeText(lines.join("\n"));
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
            {cards.map((card) => {
              const phrase =
                card.type === "grammar_correction"
                  ? card.naturalVersion
                  : card.type === "phrasing_upgrade"
                    ? card.professionalVersion
                    : card.type === "arabic_rescue"
                      ? card.englishPhrase
                      : card.word;

              const altPhrase =
                card.type === "phrasing_upgrade" &&
                card.casualVersion &&
                card.casualVersion !== card.professionalVersion
                  ? `Casual: ${card.casualVersion}`
                  : null;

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
                  {altPhrase && (
                    <span className="summary-phrase-alt">{altPhrase}</span>
                  )}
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
      ) : (
        <div className="summary-empty-card">
          No corrections needed this time — smooth conversation.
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
            onClick={() => void handleCopyTrace()}
          >
            {copiedTrace ? <Check size={13} /> : <Copy size={13} />}
            <span>{copiedTrace ? "Call trace copied" : "Copy call trace"}</span>
          </button>
        )}
      </div>
    </section>
  );
}
