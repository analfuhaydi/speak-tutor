"use client";

import type { CoachingCard } from "@/lib/types";

interface GenUiCardProps {
  card: CoachingCard;
}

export function GenUiCard({ card }: GenUiCardProps) {
  if (card.type === "grammar_correction") {
    return (
      <article className="gen-card" aria-label="Language polish">
        <span className="card-eyebrow">Try saying</span>
        <p className="grammar-after">{card.naturalVersion}</p>
      </article>
    );
  }

  if (card.type === "phrasing_upgrade") {
    return (
      <article className="gen-card" aria-label="Phrasing upgrade">
        <span className="card-eyebrow">Try saying</span>
        <p className="upgrade-target">{card.polishedVersion}</p>
      </article>
    );
  }

  if (card.type === "executive_rewrite") {
    return (
      <article className="gen-card" aria-label="Executive phrasing">
        <span className="card-eyebrow">Try saying</span>
        <p className="rescue-english">{card.executivePhrase}</p>
      </article>
    );
  }

  return (
    <article className="gen-card" aria-label="Clarity focus">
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
