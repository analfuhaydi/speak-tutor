"use client";

import { useState, type FormEvent } from "react";
import {
  HelpCircle,
  Keyboard,
  Mic,
  MicOff,
  PhoneOff,
  Send,
} from "lucide-react";
import { SCENARIOS } from "@/lib/tutor-config";
import type { CoachingIntensity, ScenarioId } from "@/lib/types";
import { useLiveTutor } from "@/lib/use-live-tutor";
import { GenUiCard } from "./GenUiCard";
import { SessionSummary } from "./SessionSummary";
import { VoiceRing } from "./VoiceRing";

function formatClock(seconds: number): string {
  const m = Math.floor(seconds / 60)
    .toString()
    .padStart(2, "0");
  const s = (seconds % 60).toString().padStart(2, "0");
  return `${m}:${s}`;
}

export function SpeakTutorApp() {
  const [scenario, setScenario] = useState<ScenarioId>("free_talk");
  const [intensity, setIntensity] = useState<CoachingIntensity>("gentle");
  const [showTextInput, setShowTextInput] = useState(false);
  const [draftText, setDraftText] = useState("");

  const tutor = useLiveTutor();

  const isSessionActive =
    tutor.status === "connecting" ||
    tutor.status === "live" ||
    tutor.status === "demo";

  const activeScenario =
    SCENARIOS.find((s) => s.id === scenario) ?? SCENARIOS[0];

  const handleTextSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!draftText.trim()) return;
    tutor.sendTextTurn(draftText);
    setDraftText("");
  };

  const handleStuckHelp = () => {
    tutor.sendTextTurn(
      "I'm a bit stuck on what to say next. Can you give me a simple prompt or helpful phrase?"
    );
  };

  return (
    <div className="app-frame">
      <header className="top-bar">
        <button
          type="button"
          className="wordmark"
          onClick={() => {
            if (!isSessionActive) tutor.resetToIdle();
          }}
          aria-label="Speak Tutor home"
        >
          Speak Tutor
        </button>

        <div className="top-bar-right">
          {isSessionActive && (
            <>
              <span className="session-meta">
                {tutor.status === "demo"
                  ? "Interactive Preview"
                  : activeScenario.label}
              </span>
              <span className="session-clock" aria-label="Session duration">
                {formatClock(tutor.elapsedSeconds)}
              </span>
            </>
          )}
        </div>
      </header>

      <main className="main-stage">
        {(tutor.status === "idle" || tutor.status === "error") && (
          <section className="setup-shell" aria-label="Start a speaking session">
            <div className="setup-intro">
              <h1 className="setup-title">
                Speak English without overthinking.
              </h1>
              <p className="setup-subtitle">
                You already understand English. Practice speaking out loud with
                a calm tutor—switch to Arabic whenever you get stuck, and get
                quiet grammar notes on the side.
              </p>
            </div>

            {tutor.needsApiKey && (
              <div className="notice-box" role="status">
                <p className="notice-title">Add your Gemini API key to go live</p>
                <p className="notice-body">
                  Set <code>GEMINI_API_KEY</code> in <code>.env.local</code> and
                  restart the server to talk live with{" "}
                  <code>gemini-3.8-live</code>. Meanwhile, you can explore the
                  full coaching UI in preview mode.
                </p>
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => tutor.startDemoSession(scenario)}
                >
                  Open interactive preview
                </button>
              </div>
            )}

            {tutor.errorMessage && (
              <div className="notice-box" role="alert">
                <p className="notice-title">Session paused</p>
                <p className="notice-body">{tutor.errorMessage}</p>
              </div>
            )}

            <div className="setup-block">
              <div className="setup-block-label">Choose a topic</div>
              <div
                className="scenario-grid"
                role="radiogroup"
                aria-label="Conversation scenario"
              >
                {SCENARIOS.map((item) => {
                  const selected = item.id === scenario;
                  return (
                    <button
                      key={item.id}
                      id={`scenario-${item.id}`}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      className={`scenario-card ${selected ? "is-selected" : ""}`}
                      onClick={() => setScenario(item.id)}
                    >
                      <span className="scenario-name">{item.label}</span>
                      <span className="scenario-desc">{item.shortHint}</span>
                      <span className="scenario-ar" dir="rtl" lang="ar">
                        {item.arabicHint}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="setup-footer">
              <div
                className="intensity-row"
                role="radiogroup"
                aria-label="Coaching style"
              >
                <span className="intensity-label">Corrections</span>
                <div className="segmented">
                  <button
                    type="button"
                    role="radio"
                    aria-checked={intensity === "gentle"}
                    className={intensity === "gentle" ? "is-active" : ""}
                    onClick={() => setIntensity("gentle")}
                  >
                    Silent cards
                  </button>
                  <button
                    type="button"
                    role="radio"
                    aria-checked={intensity === "active"}
                    className={intensity === "active" ? "is-active" : ""}
                    onClick={() => setIntensity("active")}
                  >
                    Spoken + cards
                  </button>
                </div>
              </div>

              <div className="cta-row">
                <button
                  id="btn-start-speaking"
                  type="button"
                  className="btn-primary"
                  onClick={() => void tutor.startLiveSession(scenario, intensity)}
                >
                  <Mic size={17} />
                  <span>Start speaking</span>
                </button>

                <button
                  id="btn-try-preview"
                  type="button"
                  className="btn-text"
                  onClick={() => tutor.startDemoSession(scenario)}
                >
                  Preview coaching UI
                </button>
              </div>
            </div>
          </section>
        )}

        {isSessionActive && (
          <section className="live-grid" aria-label="Active speaking session">
            <div className="voice-column">
              <div className="voice-center">
                <VoiceRing
                  userLevel={tutor.userLevel}
                  tutorLevel={tutor.tutorLevel}
                  tutorSpeaking={tutor.tutorSpeaking}
                  muted={tutor.muted}
                  connecting={tutor.status === "connecting"}
                />

                <div className="caption-box" aria-live="polite">
                  {tutor.activeCaption ? (
                    <>
                      <span className="caption-speaker">
                        {tutor.activeCaption.speaker === "tutor"
                          ? "Tutor"
                          : "You"}
                      </span>
                      <p className="caption-text">{tutor.activeCaption.text}</p>
                    </>
                  ) : (
                    <p className="caption-placeholder">
                      {tutor.status === "connecting"
                        ? "Preparing your speaking space..."
                        : "Speak naturally in English—or drop an Arabic word if you get stuck."}
                    </p>
                  )}
                </div>
              </div>

              <div className="controls-area">
                {showTextInput && (
                  <form className="quick-input-form" onSubmit={handleTextSubmit}>
                    <input
                      id="input-text-turn"
                      type="text"
                      value={draftText}
                      onChange={(e) => setDraftText(e.target.value)}
                      placeholder="Type a word or sentence in English or Arabic..."
                      autoFocus
                    />
                    <button
                      type="submit"
                      className="icon-solid-btn"
                      aria-label="Send message"
                    >
                      <Send size={15} />
                    </button>
                  </form>
                )}

                <div className="control-dock">
                  <button
                    id="btn-toggle-mute"
                    type="button"
                    className={`dock-btn ${tutor.muted ? "is-muted" : ""}`}
                    onClick={tutor.toggleMute}
                    aria-label={tutor.muted ? "Unmute microphone" : "Mute microphone"}
                    disabled={tutor.status === "demo"}
                  >
                    {tutor.muted ? <MicOff size={18} /> : <Mic size={18} />}
                    <span>{tutor.muted ? "Muted" : "Mic"}</span>
                  </button>

                  <button
                    id="btn-stuck-help"
                    type="button"
                    className="dock-btn"
                    onClick={handleStuckHelp}
                  >
                    <HelpCircle size={18} />
                    <span>I&apos;m stuck</span>
                  </button>

                  <button
                    id="btn-toggle-keyboard"
                    type="button"
                    className={`dock-btn ${showTextInput ? "is-active" : ""}`}
                    onClick={() => setShowTextInput((prev) => !prev)}
                    aria-label="Toggle text input"
                  >
                    <Keyboard size={18} />
                    <span>Type</span>
                  </button>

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
            </div>

            <aside className="coach-rail" aria-label="Live coaching notes">
              <div className="coach-rail-head">
                <h2 className="coach-rail-title">Coaching notes</h2>
                {tutor.cards.length > 0 && (
                  <span className="coach-count">{tutor.cards.length}</span>
                )}
              </div>

              {tutor.cards.length === 0 ? (
                <div className="coach-empty">
                  <p className="coach-empty-title">Quietly listening</p>
                  <p className="coach-empty-body">
                    Grammar fixes, natural phrasing upgrades, and Arabic-to-English
                    rescues will appear here without interrupting you.
                  </p>
                </div>
              ) : (
                <div className="coach-cards-stack">
                  {tutor.cards.map((card) => (
                    <GenUiCard
                      key={card.id}
                      card={card}
                      onPractice={tutor.practiceCard}
                      onDismiss={tutor.dismissCard}
                    />
                  ))}
                </div>
              )}
            </aside>
          </section>
        )}

        {tutor.status === "summary" && (
          <SessionSummary
            elapsedSeconds={tutor.elapsedSeconds}
            cards={tutor.cards}
            turnCount={
              tutor.transcript.filter((line) => line.speaker === "user").length
            }
            onStartNew={tutor.resetToIdle}
          />
        )}
      </main>
    </div>
  );
}
