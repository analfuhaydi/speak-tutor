"use client";

import { AlertCircle, Info, Mic, MicOff, PhoneOff } from "lucide-react";
import { GEMINI_LIVE_MODEL, PITCH_BEATS } from "@/lib/tutor-config";
import { useLiveTutor } from "@/lib/use-live-tutor";
import { GenUiCard } from "./GenUiCard";
import { SawtMascot } from "./SawtMascot";

const CALL_TITLE = "Elevator Pitch";

function formatClock(seconds: number): string {
  const m = Math.floor(seconds / 60)
    .toString()
    .padStart(2, "0");
  const s = (seconds % 60).toString().padStart(2, "0");
  return `${m}:${s}`;
}

function BeatCheckIcon({ animated = false }: { animated?: boolean }) {
  return (
    <svg
      width="10"
      height="10"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path
        className={animated ? "beat-check-path is-drawing" : "beat-check-path"}
        d="M5 13l4.5 4.5L19 7"
      />
    </svg>
  );
}

export function SpeakTutorApp() {
  const tutor = useLiveTutor();

  const isSessionActive =
    tutor.status === "connecting" || tutor.status === "live";
  const hasCard = Boolean(tutor.activeCard);

  return (
    <div className="app-frame">
      <header className={`top-bar ${!isSessionActive ? "is-idle" : ""}`}>
        <div className="wordmark">
          {!isSessionActive ? (
            <>
              <span className="wordmark-mascot" aria-hidden="true">
                <span className="wordmark-eye" />
                <span className="wordmark-eye" />
              </span>
              <span>Speak Tutor</span>
            </>
          ) : (
            <span className="wordmark-session">
              <span className="wordmark-brand">
                Speak Tutor
                <span className="wordmark-colon">:</span>
              </span>{" "}
              <span className="wordmark-call">{CALL_TITLE}</span>
            </span>
          )}
        </div>

        {isSessionActive && (
          <span className="session-clock" aria-label="Session duration">
            {formatClock(tutor.elapsedSeconds)}
          </span>
        )}
      </header>

      {isSessionActive && (
        <nav className="beat-rail" aria-label="Speaking structure progress">
          {tutor.structureStep >= 4 ? (
            <div className="beat-live-banner">
              <div className="beat-live-bar">
                {tutor.justCompletedBeat === 3 && (
                  <span className="beat-track-sheen" aria-hidden="true" />
                )}
              </div>
              <div className="beat-live-meta">
                <span className="beat-live-title" aria-current="step">
                  Live Pitch
                </span>
                <span className="beat-live-done-list">
                  {PITCH_BEATS.map((beat) => (
                    <span key={beat} className="beat-live-done-item">
                      <BeatCheckIcon animated={tutor.justCompletedBeat === 3} />
                      <span>{beat}</span>
                    </span>
                  ))}
                </span>
                <span className="beat-live-done-compact">
                  <BeatCheckIcon animated={tutor.justCompletedBeat === 3} />
                  <span>All 3 beats ready</span>
                </span>
              </div>
            </div>
          ) : (
            <div className="beat-segments">
              {PITCH_BEATS.map((beat, idx) => {
                const stepNum = idx + 1;
                const isDone = tutor.structureStep > stepNum;
                const isCurrent = tutor.structureStep === stepNum;
                const isFresh = tutor.justCompletedBeat === stepNum;

                return (
                  <div
                    key={beat}
                    className={`beat-segment ${isCurrent ? "is-current" : ""} ${isDone ? "is-done" : ""} ${isFresh ? "is-fresh" : ""}`}
                    aria-current={isCurrent ? "step" : undefined}
                  >
                    <div className="beat-track" aria-hidden="true">
                      <span className="beat-track-fill" />
                      {isFresh && <span className="beat-track-sheen" />}
                    </div>

                    <div className="beat-row">
                      <span className="beat-label-group">
                        <span className="beat-index">0{stepNum}</span>
                        <span className="beat-label">{beat}</span>
                      </span>

                      {isDone && (
                        <span className="beat-check-badge" aria-label="Completed">
                          {isFresh && (
                            <span
                              className="beat-check-ripple"
                              aria-hidden="true"
                            />
                          )}
                          <BeatCheckIcon animated={isFresh} />
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </nav>
      )}

      <main className="main-stage">
        {!isSessionActive && (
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
            <div className="voice-anchor">
              <SawtMascot
                tutorSpeaking={tutor.tutorSpeaking}
                connecting={tutor.status === "connecting"}
                compact={hasCard}
                mastered={tutor.justMastered}
                getAudioLevel={tutor.getAudioLevel}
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
      </main>
    </div>
  );
}
