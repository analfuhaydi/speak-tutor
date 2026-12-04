"use client";

import type { PhraseCard } from "@/lib/types";

interface GenUiCardProps {
  card: PhraseCard;
}

export function GenUiCard({ card }: GenUiCardProps) {
  return (
    <article className="gen-card" aria-label="Suggested phrasing">
      <span className="card-eyebrow">Try saying</span>
      <p className="card-phrase">{card.phrase}</p>
    </article>
  );
}
