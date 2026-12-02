"use client";

interface SawtMascotProps {
  userLevel: number;
  tutorLevel: number;
  tutorSpeaking: boolean;
  connecting?: boolean;
  compact?: boolean;
  mastered?: boolean;
}

export function SawtMascot({
  userLevel,
  tutorLevel,
  tutorSpeaking,
  connecting = false,
  compact = false,
  mastered = false,
}: SawtMascotProps) {
  const userActive = !tutorSpeaking && userLevel > 0.08;

  // Dynamic live audio scaling for the two lower sound slices
  const midScaleX = tutorSpeaking
    ? 1 + tutorLevel * 0.34
    : userActive
      ? 1 + userLevel * 0.18
      : 1;
  const baseScaleX = tutorSpeaking
    ? 1 + tutorLevel * 0.48
    : userActive
      ? 1 + userLevel * 0.14
      : 1;

  const stateClass = [
    "sawt-stack",
    connecting ? "is-connecting" : "",
    tutorSpeaking ? "is-speaking" : "",
    userActive ? "is-listening" : "",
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
      <div
        className="sawt-mid"
        style={{ transform: `scaleX(${midScaleX.toFixed(3)})` }}
      />
      <div
        className="sawt-base"
        style={{ transform: `scaleX(${baseScaleX.toFixed(3)})` }}
      />
    </div>
  );
}
