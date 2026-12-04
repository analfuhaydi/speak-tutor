"use client";

import { useEffect, useRef } from "react";

interface SawtMascotProps {
  tutorSpeaking: boolean;
  connecting?: boolean;
  compact?: boolean;
  mastered?: boolean;
  getAudioLevel?: () => { user: number; tutor: number };
}

export function SawtMascot({
  tutorSpeaking,
  connecting = false,
  compact = false,
  mastered = false,
  getAudioLevel,
}: SawtMascotProps) {
  const headRef = useRef<HTMLDivElement | null>(null);
  const ring1Ref = useRef<HTMLDivElement | null>(null);
  const ring2Ref = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!getAudioLevel) return;
    if (
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }

    const headEl = headRef.current;
    const r1El = ring1Ref.current;
    const r2El = ring2Ref.current;
    let rafId = 0;
    let smoothLevel = 0;

    const tick = () => {
      const { user, tutor } = getAudioLevel();
      const active = !connecting && !mastered;
      const target = active ? Math.max(user, tutor) : 0;
      smoothLevel += (target - smoothLevel) * 0.16;

      if (headEl) {
        if (!active || smoothLevel < 0.015) {
          headEl.style.transform = "";
        } else if (tutor >= user && tutor > 0.02) {
          const sx = 1 + smoothLevel * 0.045;
          const sy = 1 + smoothLevel * 0.072;
          headEl.style.transform = `scale(${sx.toFixed(4)}, ${sy.toFixed(4)})`;
        } else {
          const s = 1 + smoothLevel * 0.025;
          headEl.style.transform = `scale(${s.toFixed(4)})`;
        }
      }

      if (r1El && r2El) {
        if (active && smoothLevel > 0.025) {
          const s1 = 0.94 + smoothLevel * 0.16;
          const s2 = 0.92 + smoothLevel * 0.25;
          r1El.style.opacity = Math.min(0.85, smoothLevel * 0.9).toFixed(3);
          r1El.style.transform = `scale(${s1.toFixed(3)})`;
          r2El.style.opacity = Math.min(0.45, smoothLevel * 0.48).toFixed(3);
          r2El.style.transform = `scale(${s2.toFixed(3)})`;
        } else {
          r1El.style.opacity = "0";
          r2El.style.opacity = "0";
        }
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(rafId);
      if (headEl) headEl.style.transform = "";
      if (r1El) r1El.style.opacity = "0";
      if (r2El) r2El.style.opacity = "0";
    };
  }, [connecting, mastered, getAudioLevel]);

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
      <div className="sawt-ring sawt-ring-2" ref={ring2Ref} aria-hidden="true" />
      <div className="sawt-ring sawt-ring-1" ref={ring1Ref} aria-hidden="true" />
      {mastered && <div className="sawt-celebrate-ring" aria-hidden="true" />}
      <div className="sawt-head" ref={headRef}>
        <div className="sawt-eyes" aria-hidden="true">
          <span className="sawt-eye" />
          <span className="sawt-eye" />
        </div>
      </div>
    </div>
  );
}
