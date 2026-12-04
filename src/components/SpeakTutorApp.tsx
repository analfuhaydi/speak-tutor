"use client";

import { AlertCircle, Check, Info, Mic, MicOff, PhoneOff } from "lucide-react";
import { GEMINI_LIVE_MODEL, PITCH_BEATS } from "@/lib/tutor-config";
import { useLiveTutor } from "@/lib/use-live-tutor";
import { GenUiCard } from "./GenUiCard";
import { SawtMascot } from "./SawtMascot";
import { SessionSummary } from "./SessionSummary";

function formatClock(seconds: number): string {
  const m = Math.floor(seconds / 60)
    .toString()
    .padStart(2, "0");
  const s = (seconds % 60).toString().padStart(2, "0");
  return `${m}:${s}`;
}

export function SpeakTutorApp() {
  const tutor = useLiveTutor();

  const isSessionActive =
    tutor.status === "connecting" || tutor.status === "live";
  const hasCard = Boolean(tutor.activeCard);

  return (
    <div className="app-frame">
      <header className="top-bar">
        <button
          type="button"
          className="wordmark"
          disabled={isSessionActive}
          onClick={() => {
            if (!isSessionActive) tutor.resetToIdle();
          }}
          aria-label="Speak Tutor home"
        >
          {!isSessionActive && (
            <span className="wordmark-mascot" aria-hidden="true">
              <span className="wordmark-eye" />
              <span className="wordmark-eye" />
            </span>
          )}
          <span>Speak Tutor</span>
        </button>

        {isSessionActive && (
          <span className="session-clock" aria-label="Session duration">
            {formatClock(tutor.elapsedSeconds)}
          </span>
        )}
      </header>

      <main className="main-stage">
        {(tutor.status === "idle" || tutor.status === "error") && (
          <section className="hero-shell" aria-label="Start a speaking session">
            <div className="hero-copy">
              <h1 className="hero-title">Sound sharper at work.</h1>
              <p className="hero-subtitle">
                Build your elevator pitch across three quick beats, then test it
                live — upgrading one phrase at a time.
              </p>
            </div>

            {tutor.needsApiKey && (
              <div className="notice-box is-warning" role="status">
                <div className="notice-header">
                  <Info size={16} className="notice-icon" aria-hidden="true" />
                  <p className="notice-title">Voice service not configured</p>
                </div>
                <p className="notice-body">
                  Set <code>GEMINI_API_KEY</code> in your environment variables
                  to connect to <code>{GEMINI_LIVE_MODEL}</code>.
                </p>
              </div>
            )}

            {tutor.errorMessage && (
              <div className="notice-box is-error" role="alert">
                <div className="notice-header">
                  <AlertCircle
                    size={16}
                    className="notice-icon"
                    aria-hidden="true"
                  />
                  <p className="notice-title">Session paused</p>
                </div>
                <p className="notice-body">{tutor.errorMessage}</p>
              </div>
            )}

            <div className="hero-actions">
              <button
                id="btn-start-speaking"
                type="button"
                className="btn-primary btn-start"
                onClick={() => void tutor.startLiveSession()}
              >
                <Mic size={18} />
                <span>Start speaking</span>
              </button>
            </div>
          </section>
        )}

        {isSessionActive && (
          <section
            className={`live-stage ${hasCard ? "has-card" : ""}`}
            aria-label="Active speaking session"
          >
            <div
              className="structure-strip"
              aria-label="Speaking structure progress"
            >
              {PITCH_BEATS.map((beat, idx) => {
                const stepNum = idx + 1;
                const isDone = tutor.structureStep > stepNum;
                const isCurrent = tutor.structureStep === stepNum;
                return (
                  <span key={beat} className="structure-beat-wrap">
                    {idx > 0 && (
                      <span className="structure-sep" aria-hidden="true">
                        {" "}
                        ·{" "}
                      </span>
                    )}
                    <span
                      className={`structure-beat ${isCurrent ? "is-current" : ""} ${isDone ? "is-done" : ""}`}
                      aria-current={isCurrent ? "step" : undefined}
                    >
                      {isDone && <Check size={12} aria-hidden="true" />}
                      <span>{beat}</span>
                    </span>
                  </span>
                );
              })}
              {tutor.structureStep >= 4 && (
                <>
                  <span className="structure-sep" aria-hidden="true">
                    ·
                  </span>
                  <span
                    className="structure-beat is-current"
                    aria-current="step"
                  >
                    Live pitch
                  </span>
                </>
              )}
            </div>

            <div className="voice-anchor">
              <SawtMascot
                tutorSpeaking={tutor.tutorSpeaking}
                connecting={tutor.status === "connecting"}
                compact={hasCard}
                mastered={tutor.justMastered}
              />
            </div>

            {tutor.activeCard && (
              <div className="center-card-slot">
                <GenUiCard key={tutor.activeCard.id} card={tutor.activeCard} />
              </div>
            )}

            <div className="controls-dock-wrap">
              <div className="control-dock">
                <button
                  id="btn-toggle-mute"
                  type="button"
                  className={`dock-btn dock-btn-mic ${tutor.muted ? "is-muted" : ""}`}
                  onClick={tutor.toggleMute}
                  aria-pressed={tutor.muted}
                  aria-label={
                    tutor.muted ? "Unmute microphone" : "Mute microphone"
                  }
                >
                  {tutor.muted ? <MicOff size={17} /> : <Mic size={17} />}
                  <span>{tutor.muted ? "Muted" : "Mic"}</span>
                </button>

                <span className="dock-divider" aria-hidden="true" />

                <button
                  id="btn-end-session"
                  type="button"
                  className="dock-btn dock-btn-end"
                  onClick={tutor.endSession}
                >
                  <PhoneOff size={17} />
                  <span>End</span>
                </button>
              </div>
            </div>
          </section>
        )}

        {tutor.status === "summary" && (
          <SessionSummary
            elapsedSeconds={tutor.elapsedSeconds}
            cards={tutor.savedCards}
            onStartNew={tutor.resetToIdle}
          />
        )}
      </main>
    </div>
  );
}
