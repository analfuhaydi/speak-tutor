"use client";

interface VoiceRingProps {
  userLevel: number;
  tutorLevel: number;
  tutorSpeaking: boolean;
  muted: boolean;
  connecting?: boolean;
  compact?: boolean;
}

export function VoiceRing({
  userLevel,
  tutorLevel,
  tutorSpeaking,
  muted,
  connecting = false,
  compact = false,
}: VoiceRingProps) {
  const activeLevel = tutorSpeaking ? tutorLevel : muted ? 0 : userLevel;
  const outerScale = 1 + activeLevel * 0.22;
  const midScale = 1 + activeLevel * 0.13;
  const coreScale = 1 + activeLevel * 0.05;
  const barScale = compact ? 0.55 : 1;

  return (
    <div
      className={`voice-ring-stage ${connecting ? "is-connecting" : ""} ${
        tutorSpeaking ? "is-tutor" : ""
      } ${muted ? "is-muted" : ""} ${compact ? "is-compact" : ""}`}
      aria-label="Voice activity"
    >
      <div
        className="voice-ring-outer"
        style={{ transform: `scale(${outerScale.toFixed(3)})` }}
      />
      <div
        className="voice-ring-mid"
        style={{ transform: `scale(${midScale.toFixed(3)})` }}
      />
      <div
        className="voice-ring-core"
        style={{ transform: `scale(${coreScale.toFixed(3)})` }}
      >
        <div className="voice-bars" aria-hidden="true">
          {[0.55, 0.95, 1, 0.85, 0.5].map((weight, idx) => {
            const height = connecting
              ? Math.round(9 * barScale)
              : Math.max(
                  compact ? 4 : 6,
                  Math.round((8 + activeLevel * 28 * weight) * barScale)
                );
            return (
              <span
                key={idx}
                className="voice-bar"
                style={{ height: `${height}px` }}
              />
            );
          })}
        </div>
      </div>
    </div>
  );
}
