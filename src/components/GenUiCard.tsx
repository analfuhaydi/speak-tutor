"use client";

import { useState } from "react";
import { ArrowRight, Check, Languages, Mic, X } from "lucide-react";
import type { CoachingCard } from "@/lib/types";

interface GenUiCardProps {
  card: CoachingCard;
  onPractice: (cardId: string, promptText: string) => void;
  onDismiss: (cardId: string) => void;
}

export function GenUiCard({ card, onPractice, onDismiss }: GenUiCardProps) {
  const [showArabic, setShowArabic] = useState(false);
  const [register, setRegister] = useState<"casual" | "professional">("casual");

  if (card.type === "grammar_correction") {
    return (
      <article className="gen-card" aria-label="Grammar correction">
        <div className="gen-card-header">
          <span className="gen-card-tag">{card.patternLabel}</span>
          <button
            type="button"
            className="icon-ghost-btn"
            onClick={() => onDismiss(card.id)}
            aria-label="Dismiss card"
          >
            <X size={14} />
          </button>
        </div>

        <div className="grammar-diff">
          <p className="grammar-before">{card.whatYouSaid}</p>
          <div className="grammar-arrow" aria-hidden="true">
            <ArrowRight size={14} />
          </div>
          <p className="grammar-after">{card.naturalVersion}</p>
        </div>

        <p className="gen-card-note">{card.englishTip}</p>

        {showArabic && card.arabicTip && (
          <p className="gen-card-arabic" dir="rtl" lang="ar">
            {card.arabicTip}
          </p>
        )}

        <div className="gen-card-actions">
          <button
            type="button"
            className={`card-action-primary ${card.practiced ? "is-done" : ""}`}
            onClick={() =>
              onPractice(
                card.id,
                `I'd like to practice saying: "${card.naturalVersion}". Please listen and let me try.`
              )
            }
          >
            {card.practiced ? <Check size={14} /> : <Mic size={14} />}
            <span>{card.practiced ? "Practiced" : "Try saying it"}</span>
          </button>

          {card.arabicTip && (
            <button
              type="button"
              className="card-action-subtle"
              onClick={() => setShowArabic((prev) => !prev)}
            >
              <Languages size={13} />
              <span dir="rtl" lang="ar">
                {showArabic ? "إخفاء العربي" : "بالعربي"}
              </span>
            </button>
          )}
        </div>
      </article>
    );
  }

  if (card.type === "phrasing_upgrade") {
    const activePhrase =
      register === "casual" ? card.casualVersion : card.professionalVersion;

    return (
      <article className="gen-card" aria-label="Natural phrasing upgrade">
        <div className="gen-card-header">
          <span className="gen-card-tag">More Natural</span>
          <div className="gen-card-header-right">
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
            <button
              type="button"
              className="icon-ghost-btn"
              onClick={() => onDismiss(card.id)}
              aria-label="Dismiss card"
            >
              <X size={14} />
            </button>
          </div>
        </div>

        {card.original && (
          <p className="upgrade-original">Instead of: “{card.original}”</p>
        )}

        <p className="upgrade-target">{activePhrase}</p>
        <p className="gen-card-note">{card.whyItWorks}</p>

        {showArabic && card.arabicNote && (
          <p className="gen-card-arabic" dir="rtl" lang="ar">
            {card.arabicNote}
          </p>
        )}

        <div className="gen-card-actions">
          <button
            type="button"
            className={`card-action-primary ${card.practiced ? "is-done" : ""}`}
            onClick={() =>
              onPractice(
                card.id,
                `Let me try using this ${register} phrase in our conversation: "${activePhrase}"`
              )
            }
          >
            {card.practiced ? <Check size={14} /> : <Mic size={14} />}
            <span>{card.practiced ? "Practiced" : "Use this now"}</span>
          </button>

          {card.arabicNote && (
            <button
              type="button"
              className="card-action-subtle"
              onClick={() => setShowArabic((prev) => !prev)}
            >
              <Languages size={13} />
              <span dir="rtl" lang="ar">
                {showArabic ? "إخفاء" : "بالعربي"}
              </span>
            </button>
          )}
        </div>
      </article>
    );
  }

  if (card.type === "arabic_rescue") {
    return (
      <article className="gen-card" aria-label="Arabic to English phrase">
        <div className="gen-card-header">
          <span className="gen-card-tag">Quick Phrase</span>
          <button
            type="button"
            className="icon-ghost-btn"
            onClick={() => onDismiss(card.id)}
            aria-label="Dismiss card"
          >
            <X size={14} />
          </button>
        </div>

        <div className="rescue-pair">
          <p className="rescue-arabic" dir="rtl" lang="ar">
            {card.arabicPhrase}
          </p>
          <p className="rescue-english">{card.englishPhrase}</p>
          {card.pronunciationGuide && (
            <p className="rescue-phonetic">{card.pronunciationGuide}</p>
          )}
        </div>

        {card.examples.length > 0 && (
          <ul className="rescue-examples">
            {card.examples.map((ex, i) => (
              <li key={i}>{ex}</li>
            ))}
          </ul>
        )}

        <div className="gen-card-actions">
          <button
            type="button"
            className={`card-action-primary ${card.practiced ? "is-done" : ""}`}
            onClick={() =>
              onPractice(
                card.id,
                `Let me use the phrase "${card.englishPhrase}" in a sentence right now.`
              )
            }
          >
            {card.practiced ? <Check size={14} /> : <Mic size={14} />}
            <span>{card.practiced ? "Used" : "Say it in context"}</span>
          </button>
        </div>
      </article>
    );
  }

  return (
    <article className="gen-card" aria-label="Pronunciation tip">
      <div className="gen-card-header">
        <span className="gen-card-tag">{card.soundContrast}</span>
        <button
          type="button"
          className="icon-ghost-btn"
          onClick={() => onDismiss(card.id)}
          aria-label="Dismiss card"
        >
          <X size={14} />
        </button>
      </div>

      <div className="pron-head">
        <span className="pron-word">{card.word}</span>
        {card.phoneticHint && (
          <span className="pron-phonetic">{card.phoneticHint}</span>
        )}
      </div>

      <p className="gen-card-note">{card.tip}</p>

      {showArabic && card.arabicTip && (
        <p className="gen-card-arabic" dir="rtl" lang="ar">
          {card.arabicTip}
        </p>
      )}

      {card.practiceSentence && (
        <p className="pron-sentence">“{card.practiceSentence}”</p>
      )}

      <div className="gen-card-actions">
        <button
          type="button"
          className={`card-action-primary ${card.practiced ? "is-done" : ""}`}
          onClick={() =>
            onPractice(
              card.id,
              `Listen to my pronunciation of "${card.word}" in: "${card.practiceSentence || card.word}".`
            )
          }
        >
          {card.practiced ? <Check size={14} /> : <Mic size={14} />}
          <span>{card.practiced ? "Practiced" : "Test pronunciation"}</span>
        </button>

        {card.arabicTip && (
          <button
            type="button"
            className="card-action-subtle"
            onClick={() => setShowArabic((prev) => !prev)}
          >
            <Languages size={13} />
            <span dir="rtl" lang="ar">
              {showArabic ? "إخفاء" : "بالعربي"}
            </span>
          </button>
        )}
      </div>
    </article>
  );
}
