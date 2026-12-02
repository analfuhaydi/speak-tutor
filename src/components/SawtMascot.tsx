"use client";

interface SawtMascotProps {
  tutorLevel: number;
  tutorSpeaking: boolean;
  connecting?: boolean;
  compact?: boolean;
  mastered?: boolean;
}

export function SawtMascot({
  tutorLevel,
  tutorSpeaking,
  connecting = false,
  compact = false,
  mastered = false,
}: SawtMascotProps) {
  const headScale = tutorSpeaking ? 1 + tutorLevel * 0.08 : 1;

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
      <div
        className="sawt-head"
        style={
          tutorSpeaking
            ? { transform: `scale(${headScale.toFixed(3)})` }
            : undefined
        }
      >
        <div className="sawt-eyes" aria-hidden="true">
          <span className="sawt-eye" />
          <span className="sawt-eye" />
        </div>
      </div>
    </div>
  );
}
