"use client";

interface SawtMascotProps {
  tutorSpeaking: boolean;
  connecting?: boolean;
  compact?: boolean;
  mastered?: boolean;
}

export function SawtMascot({
  tutorSpeaking,
  connecting = false,
  compact = false,
  mastered = false,
}: SawtMascotProps) {
  const stateClass = [
    "sawt-stack",
    connecting ? "is-connecting" : "",
    tutorSpeaking ? "is-speaking" : "",
    compact ? "is-compact" : "",
    mastered ? "is-mastered" : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div className={stateClass} aria-label="Sawt tutor mascot">
      <div className="sawt-head">
        <div className="sawt-eyes" aria-hidden="true">
          <span className="sawt-eye" />
          <span className="sawt-eye" />
        </div>
      </div>
    </div>
  );
}
