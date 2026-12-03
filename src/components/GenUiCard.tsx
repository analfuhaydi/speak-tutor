"use client";

import { useState } from "react";
import { X } from "lucide-react";
import type { CoachingCard } from "@/lib/types";

interface GenUiCardProps {
  card: CoachingCard;
  onDismiss?: () => void;
}

export function GenUiCard({ card, onDismiss }: GenUiCardProps) {
  const [register, setRegister] = useState<"casual" | "professional">("casual");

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
      <article className="gen-card" aria-label="Grammar correction">
        {dismissButton}
        <span className="card-eyebrow">More natural</span>
        <div className="grammar-diff">
          <p className="grammar-before">{card.whatYouSaid}</p>
          <p className="grammar-after">{card.naturalVersion}</p>
        </div>
      </article>
    );
  }

  if (card.type === "phrasing_upgrade") {
    const activePhrase =
      register === "casual" ? card.casualVersion : card.professionalVersion;

    return (
      <article className="gen-card" aria-label="Natural phrasing">
        {dismissButton}
        <span className="card-eyebrow">Phrasing</span>
        <div className="register-toggle" role="tablist" aria-label="Tone">
          <button
            type="button"
            role="tab"
            aria-selected={register === "casual"}
            className={register === "casual" ? "is-active" : ""}
            onClick={() => setRegister("casual")}
          >
            Casual
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={register === "professional"}
            className={register === "professional" ? "is-active" : ""}
            onClick={() => setRegister("professional")}
          >
            Work
          </button>
        </div>

        <p className="upgrade-target">{activePhrase}</p>
      </article>
    );
  }

  if (card.type === "arabic_rescue") {
    return (
      <article className="gen-card" aria-label="Arabic to English phrase">
        {dismissButton}
        <span className="card-eyebrow">Arabic rescue</span>
        <div className="rescue-pair">
          <p className="rescue-arabic" dir="rtl" lang="ar">
            {card.arabicPhrase}
          </p>
          <p className="rescue-english">{card.englishPhrase}</p>
          {card.pronunciationGuide && (
            <p className="rescue-phonetic">{card.pronunciationGuide}</p>
          )}
        </div>
      </article>
    );
  }

  return (
    <article className="gen-card" aria-label="Pronunciation focus">
      {dismissButton}
      <span className="card-eyebrow">Pronunciation</span>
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
