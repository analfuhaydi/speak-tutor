"use client";

import { useState } from "react";
import { X } from "lucide-react";
import type { CoachingCard } from "@/lib/types";

interface GenUiCardProps {
  card: CoachingCard;
  onDismiss?: () => void;
}

export function GenUiCard({ card, onDismiss }: GenUiCardProps) {
  const [register, setRegister] = useState<"polished" | "concise">("polished");

  const dismissButton = onDismiss ? (
    <button
      type="button"
      className="card-dismiss"
      onClick={onDismiss}
      aria-label="Dismiss coaching card"
    >
      <X size={15} />
    </button>
  ) : null;

  if (card.type === "grammar_correction") {
    return (
      <article className="gen-card" aria-label="Language polish">
        {dismissButton}
        <span className="card-eyebrow">Polish</span>
        <div className="grammar-diff">
          <p className="grammar-before">{card.whatYouSaid}</p>
          <p className="grammar-after">{card.naturalVersion}</p>
        </div>
      </article>
    );
  }

  if (card.type === "phrasing_upgrade") {
    const activePhrase =
      register === "polished" ? card.polishedVersion : card.conciseVersion;

    return (
      <article className="gen-card" aria-label="Phrasing upgrade">
        {dismissButton}
        <span className="card-eyebrow">Phrasing upgrade</span>
        <div className="register-toggle" role="tablist" aria-label="Style">
          <button
            type="button"
            role="tab"
            aria-selected={register === "polished"}
            className={register === "polished" ? "is-active" : ""}
            onClick={() => setRegister("polished")}
          >
            Polished
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={register === "concise"}
            className={register === "concise" ? "is-active" : ""}
            onClick={() => setRegister("concise")}
          >
            Concise
          </button>
        </div>

        <div className="grammar-diff">
          {card.original && <p className="grammar-before">{card.original}</p>}
          <p className="upgrade-target">{activePhrase}</p>
        </div>
      </article>
    );
  }

  if (card.type === "executive_rewrite") {
    return (
      <article className="gen-card" aria-label="Executive phrasing">
        {dismissButton}
        <span className="card-eyebrow">Executive phrase</span>
        <div className="rescue-pair">
          {card.whatYouSaid && (
            <p className="grammar-before">{card.whatYouSaid}</p>
          )}
          <p className="rescue-english">{card.executivePhrase}</p>
          {card.note && <p className="rescue-phonetic">{card.note}</p>}
        </div>
      </article>
    );
  }

  return (
    <article className="gen-card" aria-label="Clarity focus">
      {dismissButton}
      <span className="card-eyebrow">Clarity</span>
      <div className="pron-head">
        <span className="pron-word">{card.word}</span>
        {card.phoneticHint && (
          <span className="pron-phonetic">{card.phoneticHint}</span>
        )}
      </div>
      {card.practiceSentence && (
        <p className="pron-sentence">{card.practiceSentence}</p>
      )}
    </article>
  );
}
