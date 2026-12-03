"use client";

import { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  Check,
  Copy,
  Info,
  Mic,
  MicOff,
  PhoneOff,
  X,
} from "lucide-react";
import { GEMINI_LIVE_MODEL, PRACTICE_SCENARIOS } from "@/lib/tutor-config";
import type { CoachingCard, PracticeScenarioId } from "@/lib/types";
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

function getCardPrimaryPhrase(card: CoachingCard): string {
  if (card.type === "grammar_correction") return card.naturalVersion;
  if (card.type === "phrasing_upgrade") return card.polishedVersion;
  if (card.type === "executive_rewrite") return card.executivePhrase;
  return card.word;
}

const MIC_BAR_WEIGHTS = [0.45, 0.85, 1, 0.8, 0.45];

export function SpeakTutorApp() {
  const [selectedScenario, setSelectedScenario] =
    useState<PracticeScenarioId>("pitch");
  const [copiedErrorTrace, setCopiedErrorTrace] = useState(false);
  const [confirmEnd, setConfirmEnd] = useState(false);
  const [cueDismissed, setCueDismissed] = useState(false);
  const endConfirmTimerRef = useRef<number | null>(null);

  const tutor = useLiveTutor();

  const isSessionActive =
    tutor.status === "connecting" || tutor.status === "live";
  const hasCard = Boolean(tutor.activeCard);
  const isConfirmingEnd = isSessionActive && confirmEnd;
  const activeScenario = PRACTICE_SCENARIOS.find(
    (s) => s.id === selectedScenario
  );
  const scenarioBeats = activeScenario?.beats ?? [];
  const cueLines = [...tutor.savedCards]
    .reverse()
    .slice(-3)
    .map(getCardPrimaryPhrase);
  const showCueCard =
    isSessionActive &&
    tutor.structureStep >= 4 &&
    !hasCard &&
    !cueDismissed &&
    cueLines.length > 0;
  const hasCenterCard = hasCard || showCueCard;

  useEffect(() => {
    return () => {
      if (endConfirmTimerRef.current) {
        window.clearTimeout(endConfirmTimerRef.current);
      }
    };
  }, []);

  const handleCopyErrorTrace = async () => {
    const ok = await tutor.copyTrace();
    if (ok) {
      setCopiedErrorTrace(true);
      window.setTimeout(() => setCopiedErrorTrace(false), 2000);
    }
  };

  const handleEndSession = () => {
    const shouldConfirm =
      tutor.status === "live" && tutor.elapsedSeconds >= 10 && !isConfirmingEnd;
    if (shouldConfirm) {
      setConfirmEnd(true);
      if (endConfirmTimerRef.current) {
        window.clearTimeout(endConfirmTimerRef.current);
      }
      endConfirmTimerRef.current = window.setTimeout(() => {
        setConfirmEnd(false);
        endConfirmTimerRef.current = null;
      }, 3500);
      return;
    }

    if (endConfirmTimerRef.current) {
      window.clearTimeout(endConfirmTimerRef.current);
      endConfirmTimerRef.current = null;
    }
    setConfirmEnd(false);
    tutor.endSession();
  };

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
                You already speak English. Practice meetings, updates, and tough
                conversations — and upgrade one phrase at a time.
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
                {tutor.hasTrace && (
                  <button
                    type="button"
                    className="btn-trace-copy"
                    onClick={() => void handleCopyErrorTrace()}
                  >
                    {copiedErrorTrace ? <Check size={13} /> : <Copy size={13} />}
                    <span>
                      {copiedErrorTrace ? "Trace copied" : "Copy call trace"}
                    </span>
                  </button>
                )}
              </div>
            )}

            <div className="scenario-picker" role="group" aria-label="Practice scenario">
              {PRACTICE_SCENARIOS.map((scenario) => {
                const isSelected = selectedScenario === scenario.id;
                return (
                  <button
                    key={scenario.id}
                    type="button"
                    className={`scenario-chip ${isSelected ? "is-selected" : ""}`}
                    aria-pressed={isSelected}
                    onClick={() => setSelectedScenario(scenario.id)}
                  >
                    {scenario.label}
                  </button>
                );
              })}
            </div>

            <div className="hero-actions">
              <button
                id="btn-start-speaking"
                type="button"
                className="btn-primary btn-start"
                onClick={() => {
                  setCueDismissed(false);
                  void tutor.startLiveSession(selectedScenario);
                }}
              >
                <Mic size={18} />
                <span>Start speaking</span>
              </button>
            </div>
          </section>
        )}

        {isSessionActive && (
          <section
            className={`live-stage ${hasCenterCard ? "has-card" : ""}`}
            aria-label="Active speaking session"
          >
            {scenarioBeats.length > 0 && (
              <div
                className="structure-strip"
                aria-label="Speaking structure progress"
              >
                {scenarioBeats.map((beat, idx) => {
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
            )}

            <div className="voice-anchor">
              <SawtMascot
                tutorLevel={tutor.tutorLevel}
                tutorSpeaking={tutor.tutorSpeaking}
                connecting={tutor.status === "connecting"}
                compact={hasCenterCard}
                mastered={tutor.justMastered}
              />
            </div>

            {hasCard && tutor.activeCard ? (
              <div className="center-card-slot">
                <GenUiCard
                  key={tutor.activeCard.id}
                  card={tutor.activeCard}
                  onDismiss={tutor.dismissCard}
                />
              </div>
            ) : showCueCard ? (
              <div className="center-card-slot">
                <article
                  className="gen-card cue-card"
                  aria-label="Your pitch beats"
                >
                  <button
                    type="button"
                    className="card-dismiss"
                    onClick={() => setCueDismissed(true)}
                    aria-label="Hide cue card"
                  >
                    <X size={15} />
                  </button>
                  <span className="card-eyebrow">Live pitch cues</span>
                  <ol className="cue-list">
                    {cueLines.map((line, idx) => (
                      <li key={`${idx}-${line}`} className="cue-item">
                        {scenarioBeats[idx] && (
                          <span className="cue-label">
                            {scenarioBeats[idx]}
                          </span>
                        )}
                        <span className="cue-line">{line}</span>
                      </li>
                    ))}
                  </ol>
                </article>
              </div>
            ) : (
              <div className="tutor-transcript" aria-live="polite">
                {tutor.tutorCaption && (
                  <p className="tutor-transcript-text">{tutor.tutorCaption}</p>
                )}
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
                  {tutor.muted ? (
                    <span>Muted</span>
                  ) : (
                    <span className="mic-bars" aria-hidden="true">
                      {MIC_BAR_WEIGHTS.map((w, i) => {
                        const h = Math.max(
                          4,
                          Math.round(5 + tutor.userLevel * 18 * w)
                        );
                        return (
                          <span
                            key={i}
                            className="mic-bar"
                            style={{ height: `${h}px` }}
                          />
                        );
                      })}
                    </span>
                  )}
                </button>

                <span className="dock-divider" aria-hidden="true" />

                <button
                  id="btn-end-session"
                  type="button"
                  className={`dock-btn dock-btn-end ${isConfirmingEnd ? "is-confirming" : ""}`}
                  onClick={handleEndSession}
                >
                  <PhoneOff size={17} />
                  <span>{isConfirmingEnd ? "Tap to end" : "End"}</span>
                </button>
              </div>
            </div>
          </section>
        )}

        {tutor.status === "summary" && (
          <SessionSummary
            elapsedSeconds={tutor.elapsedSeconds}
            cards={tutor.savedCards}
            turnCount={
              tutor.transcript.filter((line) => line.speaker === "user").length
            }
            hasTrace={tutor.hasTrace}
            onCopyTrace={tutor.copyTrace}
            onStartNew={tutor.resetToIdle}
          />
        )}
      </main>
    </div>
  );
}
