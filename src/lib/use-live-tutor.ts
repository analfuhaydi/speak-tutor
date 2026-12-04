"use client";

import {
  FunctionResponseScheduling,
  GoogleGenAI,
  type LiveServerMessage,
  type Session,
} from "@google/genai";
import { useCallback, useEffect, useRef, useState } from "react";
import { PcmPlayer, PcmRecorder } from "./audio";
import { GEMINI_LIVE_MODEL } from "./tutor-config";
import type {
  CoachingCard,
  PracticeScenarioId,
  SessionStatus,
  SessionTrace,
  TranscriptLine,
} from "./types";

interface UseLiveTutorResult {
  status: SessionStatus;
  errorMessage: string | null;
  needsApiKey: boolean;
  muted: boolean;
  userLevel: number;
  tutorLevel: number;
  tutorSpeaking: boolean;
  elapsedSeconds: number;
  transcript: TranscriptLine[];
  tutorCaption: string;
  activeCard: CoachingCard | null;
  savedCards: CoachingCard[];
  beatCues: Record<number, string>;
  structureStep: number;
  justMastered: boolean;
  hasTrace: boolean;
  startLiveSession: (scenario?: PracticeScenarioId) => Promise<void>;
  endSession: () => void;
  resetToIdle: () => void;
  toggleMute: () => void;
  askForStuckHelp: () => void;
  dismissCard: () => void;
  copyTrace: () => Promise<boolean>;
}

type PendingSilentNudge =
  | { kind: "card"; cardType: CoachingCard["type"] }
  | { kind: "clear"; nextStep: number };

interface BeatCueEntry {
  text: string;
  full: boolean;
}

declare global {
  interface Window {
    __SPEAK_TUTOR_TRACES__?: SessionTrace[];
  }
}

const MAX_TURNS_BEFORE_AUTO_CLEAR = 3;
const SILENT_NUDGE_FALLBACK_MS = 2200;

function makeId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

function getCardKey(card: CoachingCard): string {
  const primary =
    card.type === "grammar_correction"
      ? card.naturalVersion
      : card.type === "phrasing_upgrade"
        ? card.polishedVersion
        : card.type === "executive_rewrite"
          ? card.executivePhrase
          : card.word;
  return `${card.type}:${primary.trim().toLowerCase()}`;
}

function getBeatCueFromCard(card: CoachingCard): BeatCueEntry | null {
  if (card.type === "phrasing_upgrade") {
    const text = card.polishedVersion.trim();
    return text ? { text, full: true } : null;
  }
  if (card.type === "executive_rewrite") {
    const text = card.executivePhrase.trim();
    return text ? { text, full: true } : null;
  }
  if (card.type === "grammar_correction") {
    const text = card.naturalVersion.trim();
    if (!text) return null;
    const isFragment = /^(\.\.\.|…)/.test(text);
    return { text, full: !isFragment };
  }
  return null;
}

function buildSilentNudgeText(nudge: PendingSilentNudge): string {
  if (nudge.kind === "card") {
    if (nudge.cardType === "grammar_correction") {
      return "Briefly name the exact grammar slip to fix (such as verb agreement, tense, or plural) in one short sentence and invite me to say the corrected line out loud.";
    }
    if (nudge.cardType === "pronunciation_tip") {
      return "Briefly coach the pronunciation or syllable stress in one short sentence and invite me to try saying it out loud.";
    }
    return "Briefly note why that phrasing is stronger in one short sentence and invite me to say it out loud.";
  }
  if (nudge.nextStep >= 4) {
    return "Briefly recognize that delivery, announce that all three beats are solid and you'll play the investor now, and invite me to deliver my full 30-second pitch—do not call any more tools.";
  }
  if (nudge.nextStep === 3) {
    return "Briefly acknowledge that delivery and ask your next follow-up question for Beat 3 (make sure both the unique edge and a concrete Ask are covered before moving to the live pitch).";
  }
  return "Briefly acknowledge that delivery and ask your next follow-up question.";
}

function parseToolCallToCard(
  name: string,
  args: Record<string, unknown>
): CoachingCard | null {
  const now = Date.now();
  const str = (key: string, fallback = "") =>
    typeof args[key] === "string" ? (args[key] as string).trim() : fallback;

  if (name === "show_grammar_correction") {
    const whatYouSaid = str("whatYouSaid");
    const naturalVersion = str("naturalVersion");
    if (!whatYouSaid || !naturalVersion) return null;
    return {
      id: makeId("grammar"),
      type: "grammar_correction",
      timestamp: now,
      whatYouSaid,
      naturalVersion,
    };
  }

  if (name === "show_phrasing_upgrade") {
    const original = str("original");
    const polishedVersion = str("polishedVersion");
    const conciseVersion = str("conciseVersion");
    if (!polishedVersion && !conciseVersion) return null;
    return {
      id: makeId("upgrade"),
      type: "phrasing_upgrade",
      timestamp: now,
      original,
      polishedVersion: polishedVersion || conciseVersion,
      conciseVersion: conciseVersion || polishedVersion,
    };
  }

  if (name === "show_executive_rewrite") {
    const whatYouSaid = str("whatYouSaid");
    const executivePhrase = str("executivePhrase");
    if (!executivePhrase) return null;
    const note = str("note") || undefined;
    return {
      id: makeId("rewrite"),
      type: "executive_rewrite",
      timestamp: now,
      whatYouSaid,
      executivePhrase,
      note,
    };
  }

  if (name === "show_pronunciation_tip") {
    const word = str("word");
    if (!word) return null;
    return {
      id: makeId("pron"),
      type: "pronunciation_tip",
      timestamp: now,
      word,
      phoneticHint: str("phoneticHint"),
      practiceSentence: str("practiceSentence") || undefined,
    };
  }

  return null;
}

export function useLiveTutor(): UseLiveTutorResult {
  const [status, setStatus] = useState<SessionStatus>("idle");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [needsApiKey, setNeedsApiKey] = useState(false);
  const [muted, setMuted] = useState(false);
  const [userLevel, setUserLevel] = useState(0);
  const [tutorLevel, setTutorLevel] = useState(0);
  const [tutorSpeaking, setTutorSpeaking] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [transcript, setTranscript] = useState<TranscriptLine[]>([]);
  const [tutorCaption, setTutorCaption] = useState("");
  const [activeCard, setActiveCard] = useState<CoachingCard | null>(null);
  const [savedCards, setSavedCards] = useState<CoachingCard[]>([]);
  const [beatCues, setBeatCues] = useState<Record<number, string>>({});
  const [structureStep, setStructureStep] = useState(1);
  const [justMastered, setJustMastered] = useState(false);
  const [hasTrace, setHasTrace] = useState(false);

  const sessionRef = useRef<Session | null>(null);
  const recorderRef = useRef<PcmRecorder | null>(null);
  const playerRef = useRef<PcmPlayer | null>(null);
  const inputBufferRef = useRef("");
  const outputBufferRef = useRef("");
  const lastUserUtteranceRef = useRef("");
  const masteryTimerRef = useRef<number | null>(null);
  const activeCardRef = useRef<CoachingCard | null>(null);
  const beatCuesRef = useRef<Record<number, BeatCueEntry>>({});
  const turnsWithActiveCardRef = useRef(0);
  const cardShownThisTurnRef = useRef(false);
  const turnHadAudioRef = useRef(false);
  const toolOnlyKindRef = useRef<PendingSilentNudge | null>(null);
  const toolTriggeredReplyRef = useRef(false);
  const silentNudgeTimerRef = useRef<number | null>(null);
  const structureStepRef = useRef(1);
  const stepAdvancedThisTurnRef = useRef(false);

  const traceRef = useRef<SessionTrace | null>(null);
  const sessionStartMsRef = useRef<number>(0);
  const greetingSentMsRef = useRef<number>(0);
  const traceFlushedRef = useRef<boolean>(false);
  const attemptIdRef = useRef<number>(0);

  const logEvent = useCallback(
    (type: string, data?: Record<string, unknown>) => {
      const trace = traceRef.current;
      if (!trace) return;
      const now = Date.now();
      const entry = {
        t: Math.max(0, now - sessionStartMsRef.current),
        at: new Date(now).toISOString(),
        type,
        ...(data ? { data } : {}),
      };
      trace.events.push(entry);
      console.debug("[SpeakTutor]", type, data ?? "");
    },
    []
  );

  const flushTrace = useCallback(
    (outcome: "completed" | "error", useBeacon = false) => {
      const trace = traceRef.current;
      if (!trace || traceFlushedRef.current) return;
      traceFlushedRef.current = true;

      const now = Date.now();
      trace.outcome = outcome;
      trace.endedAt = new Date(now).toISOString();
      trace.durationMs = Math.max(0, now - sessionStartMsRef.current);

      if (typeof window !== "undefined") {
        window.__SPEAK_TUTOR_TRACES__ = [
          ...(window.__SPEAK_TUTOR_TRACES__ ?? []).slice(-9),
          trace,
        ];
      }

      const payload = JSON.stringify(trace);

      if (useBeacon && typeof navigator !== "undefined" && navigator.sendBeacon) {
        try {
          const blob = new Blob([payload], { type: "application/json" });
          navigator.sendBeacon("/api/session-trace", blob);
          return;
        } catch {
          // Fallback to fetch
        }
      }

      void fetch("/api/session-trace", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: payload,
        keepalive: true,
      }).catch(() => {
        // Never disrupt UX if trace upload fails
      });
    },
    []
  );

  const clearSilentNudgeTimer = useCallback(() => {
    if (silentNudgeTimerRef.current) {
      window.clearTimeout(silentNudgeTimerRef.current);
      silentNudgeTimerRef.current = null;
    }
  }, []);

  const clearActiveCardState = useCallback(() => {
    activeCardRef.current = null;
    turnsWithActiveCardRef.current = 0;
    cardShownThisTurnRef.current = false;
    setActiveCard(null);
  }, []);

  const cleanupMediaAndSocket = useCallback(() => {
    attemptIdRef.current += 1;
    clearSilentNudgeTimer();
    toolTriggeredReplyRef.current = false;

    recorderRef.current?.stop();
    recorderRef.current = null;

    playerRef.current?.close();
    playerRef.current = null;

    if (sessionRef.current) {
      try {
        sessionRef.current.close();
      } catch {
        // Ignore close errors
      }
      sessionRef.current = null;
    }

    setUserLevel(0);
    setTutorLevel(0);
    setTutorSpeaking(false);
    setMuted(false);
  }, [clearSilentNudgeTimer]);

  useEffect(() => {
    const handleUnload = () => {
      if (traceRef.current && !traceFlushedRef.current) {
        logEvent("session.unload");
        flushTrace("completed", true);
      }
    };
    window.addEventListener("beforeunload", handleUnload);
    return () => {
      window.removeEventListener("beforeunload", handleUnload);
      cleanupMediaAndSocket();
    };
  }, [cleanupMediaAndSocket, flushTrace, logEvent]);

  useEffect(() => {
    if (status !== "live") return;
    const interval = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(interval);
  }, [status]);

  const flushTranscriptLine = useCallback(
    (speaker: "user" | "tutor", text: string) => {
      const cleaned = text.trim();
      if (!cleaned) return;
      if (speaker === "user") {
        lastUserUtteranceRef.current = cleaned;
      }
      logEvent(`transcript.${speaker}`, { text: cleaned });
      setTranscript((prev) => [
        ...prev,
        {
          id: makeId(speaker),
          speaker,
          text: cleaned,
          timestamp: Date.now(),
        },
      ]);
    },
    [logEvent]
  );

  const recordBeatCueFromCard = useCallback((step: number, card: CoachingCard) => {
    if (step < 1 || step > 3) return;
    const entry = getBeatCueFromCard(card);
    if (!entry) return;
    const existing = beatCuesRef.current[step];
    // Preserve an existing full beat phrase against partial grammar fragments
    if (existing?.full && !entry.full) return;
    beatCuesRef.current[step] = entry;
    setBeatCues((prev) => ({ ...prev, [step]: entry.text }));
  }, []);

  const advanceStructureStepTo = useCallback((nextStep: number) => {
    const prevStep = structureStepRef.current;
    if (nextStep > prevStep && prevStep >= 1 && prevStep <= 3 && !beatCuesRef.current[prevStep]) {
      const candidate =
        inputBufferRef.current.trim() || lastUserUtteranceRef.current.trim();
      if (candidate.split(/\s+/).length >= 4) {
        beatCuesRef.current[prevStep] = { text: candidate, full: true };
        setBeatCues((prev) => ({ ...prev, [prevStep]: candidate }));
      }
    }
    structureStepRef.current = nextStep;
    setStructureStep(nextStep);
  }, []);

  const handleServerMessage = useCallback(
    (message: LiveServerMessage) => {
      const sc = message.serverContent;

      if (message.goAway) {
        logEvent("server.goAway", {
          timeLeft: message.goAway.timeLeft ?? null,
        });
      }

      if (message.toolCallCancellation?.ids?.length) {
        logEvent("server.toolCallCancellation", {
          ids: message.toolCallCancellation.ids,
        });
      }

      if (sc?.interrupted) {
        if (traceRef.current) {
          traceRef.current.metrics.interruptions += 1;
        }
        logEvent("server.interrupted");
        playerRef.current?.interrupt();
        setTutorCaption("");
        if (outputBufferRef.current.trim()) {
          flushTranscriptLine("tutor", outputBufferRef.current);
          outputBufferRef.current = "";
        }
      }

      // Stream incoming 24 kHz PCM audio chunks
      const parts = sc?.modelTurn?.parts;
      if (parts && parts.length > 0) {
        for (const part of parts) {
          const inlineData = part.inlineData;
          if (
            inlineData?.data &&
            inlineData.mimeType?.startsWith("audio/pcm")
          ) {
            if (traceRef.current) {
              traceRef.current.metrics.audioChunksReceived += 1;
              if (traceRef.current.metrics.audioChunksReceived === 1) {
                const now = Date.now();
                const ttfa = now - sessionStartMsRef.current;
                const greetingTtfa =
                  greetingSentMsRef.current > 0
                    ? Math.max(0, now - greetingSentMsRef.current)
                    : undefined;
                traceRef.current.metrics.timeToFirstAudioMs = ttfa;
                if (greetingTtfa !== undefined) {
                  traceRef.current.metrics.greetingToFirstAudioMs =
                    greetingTtfa;
                }
                logEvent("audio.first_received", {
                  timeToFirstAudioMs: ttfa,
                  ...(greetingTtfa !== undefined
                    ? { greetingToFirstAudioMs: greetingTtfa }
                    : {}),
                  mimeType: inlineData.mimeType,
                });
              }
            }
            clearSilentNudgeTimer();
            turnHadAudioRef.current = true;
            playerRef.current?.enqueue(inlineData.data);
          } else if (part.text) {
            logEvent("server.model_text", {
              text: part.text,
              ...(part.thought ? { thought: true } : {}),
            });
          }
        }
      }

      // Track user speech transcript and clear stale tutor caption once learner starts speaking
      if (sc?.inputTranscription?.text) {
        clearSilentNudgeTimer();
        if (!outputBufferRef.current.trim()) {
          setTutorCaption("");
        }
        inputBufferRef.current += sc.inputTranscription.text;
      }

      // Display live tutor transcript
      if (sc?.outputTranscription?.text) {
        clearSilentNudgeTimer();
        turnHadAudioRef.current = true;
        if (inputBufferRef.current.trim()) {
          flushTranscriptLine("user", inputBufferRef.current);
          inputBufferRef.current = "";
        }
        outputBufferRef.current += sc.outputTranscription.text;
        const cleanedCaption = outputBufferRef.current
          .replace(/\*?\([^)]*\)\*?/g, "")
          .replace(/\s+/g, " ")
          .trim();
        setTutorCaption(cleanedCaption);
      }

      if (sc?.turnComplete) {
        const turnMeta: Record<string, unknown> = {};
        if (sc.interactionStatus) {
          turnMeta.interactionStatus = sc.interactionStatus;
        }
        if (sc.turnCompleteReason) {
          turnMeta.turnCompleteReason = sc.turnCompleteReason;
        }
        logEvent(
          "server.turnComplete",
          Object.keys(turnMeta).length > 0 ? turnMeta : undefined
        );
        if (inputBufferRef.current.trim()) {
          flushTranscriptLine("user", inputBufferRef.current);
          inputBufferRef.current = "";
        }
        const completedTutorText = outputBufferRef.current.trim();
        if (completedTutorText) {
          flushTranscriptLine("tutor", completedTutorText);
          outputBufferRef.current = "";

          // Fallback: if the tutor verbally moved to the very next beat without calling a step tool, sync +1 step
          if (!stepAdvancedThisTurnRef.current) {
            const current = structureStepRef.current;
            let inferredStep = current;
            if (
              current === 1 &&
              /\b(beat two|beat 2|move to.*solution|now.*your solution|how does your product solve)\b/i.test(
                completedTutorText
              )
            ) {
              inferredStep = 2;
            } else if (
              current === 2 &&
              /\b(beat three|beat 3|move to.*edge|your edge and|competitive edge|unfair advantage)\b/i.test(
                completedTutorText
              )
            ) {
              inferredStep = 3;
            } else if (
              current === 3 &&
              /\b(i'll play the investor|play the investor now|give me your full|full 30-second pitch|full twenty-second pitch)\b/i.test(
                completedTutorText
              )
            ) {
              inferredStep = 4;
            }

            if (inferredStep > current) {
              advanceStructureStepTo(inferredStep);
            }
          }
        }
        stepAdvancedThisTurnRef.current = false;

        // Safeguard: auto-clear an active card if the conversation moved on and the model forgot to clear it
        if (activeCardRef.current) {
          if (cardShownThisTurnRef.current) {
            cardShownThisTurnRef.current = false;
          } else {
            turnsWithActiveCardRef.current += 1;
            if (turnsWithActiveCardRef.current >= MAX_TURNS_BEFORE_AUTO_CLEAR) {
              logEvent("ui.auto_clear_card", {
                cardId: activeCardRef.current.id,
              });
              clearActiveCardState();
            }
          }
        }

        // Safeguard: if the model called a tool and ended its turn without speaking, prompt it to speak.
        // When WHEN_IDLE was already sent on the tool response, wait briefly for the automatic reply first.
        const pendingNudge = !turnHadAudioRef.current
          ? toolOnlyKindRef.current
          : null;
        const triggeredViaTool = toolTriggeredReplyRef.current;
        toolOnlyKindRef.current = null;
        turnHadAudioRef.current = false;
        toolTriggeredReplyRef.current = false;

        if (pendingNudge && sessionRef.current) {
          const sendNudge = () => {
            if (!sessionRef.current) return;
            logEvent("client.silent_tool_nudge", {
              kind: pendingNudge.kind,
              ...(pendingNudge.kind === "card"
                ? { cardType: pendingNudge.cardType }
                : { nextStep: pendingNudge.nextStep }),
            });
            const nudgeText = buildSilentNudgeText(pendingNudge);
            sessionRef.current.sendClientContent({
              turns: [
                {
                  role: "user",
                  parts: [{ text: nudgeText }],
                },
              ],
              turnComplete: true,
            });
          };

          if (triggeredViaTool) {
            clearSilentNudgeTimer();
            const expectedAttempt = attemptIdRef.current;
            silentNudgeTimerRef.current = window.setTimeout(() => {
              silentNudgeTimerRef.current = null;
              if (attemptIdRef.current !== expectedAttempt) return;
              sendNudge();
            }, SILENT_NUDGE_FALLBACK_MS);
          } else {
            sendNudge();
          }
        }
      }

      // Non-blocking Gen-UI tool calls (one focused card at a time)
      if (message.toolCall?.functionCalls?.length) {
        clearSilentNudgeTimer();
        const functionCalls = message.toolCall.functionCalls;
        const functionResponses = [];

        for (let i = 0; i < functionCalls.length; i += 1) {
          const fc = functionCalls[i];
          const isLastCall = i === functionCalls.length - 1;
          const shouldTriggerReply = !turnHadAudioRef.current && isLastCall;
          const scheduling = shouldTriggerReply
            ? FunctionResponseScheduling.WHEN_IDLE
            : FunctionResponseScheduling.SILENT;
          const schedulingLabel = shouldTriggerReply ? "WHEN_IDLE" : "SILENT";

          if (traceRef.current) {
            traceRef.current.metrics.toolCalls += 1;
          }
          const args = (fc.args as Record<string, unknown>) ?? {};
          logEvent("tool.call", {
            id: fc.id,
            name: fc.name,
            args,
          });

          if (fc.name === "advance_structure_step") {
            const rawStep = Number(args.step);
            const nextStep = Number.isFinite(rawStep)
              ? Math.min(4, Math.max(1, Math.round(rawStep)))
              : 1;
            advanceStructureStepTo(nextStep);
            stepAdvancedThisTurnRef.current = true;
            if (!toolOnlyKindRef.current) {
              toolOnlyKindRef.current = { kind: "clear", nextStep };
            } else if (toolOnlyKindRef.current.kind === "clear") {
              toolOnlyKindRef.current = { kind: "clear", nextStep };
            }
            if (shouldTriggerReply) {
              toolTriggeredReplyRef.current = true;
            }
            const nextAction =
              shouldTriggerReply && toolOnlyKindRef.current
                ? buildSilentNudgeText(toolOnlyKindRef.current)
                : undefined;
            functionResponses.push({
              id: fc.id,
              name: fc.name,
              response: {
                step: nextStep,
                ...(nextAction ? { nextAction } : {}),
              },
              scheduling,
            });
            logEvent("tool.response", {
              id: fc.id,
              name: fc.name,
              step: nextStep,
              scheduling: schedulingLabel,
            });
            continue;
          }

          if (fc.name === "clear_coaching_card") {
            clearActiveCardState();
            setTutorCaption("");
            const rawNextStep =
              args.nextStep !== undefined ? Number(args.nextStep) : NaN;
            if (Number.isFinite(rawNextStep)) {
              const clamped = Math.min(4, Math.max(1, Math.round(rawNextStep)));
              advanceStructureStepTo(clamped);
              stepAdvancedThisTurnRef.current = true;
            } else if (
              args.mastered !== false &&
              !stepAdvancedThisTurnRef.current
            ) {
              const autoNext = Math.min(4, structureStepRef.current + 1);
              advanceStructureStepTo(autoNext);
              stepAdvancedThisTurnRef.current = true;
            }
            toolOnlyKindRef.current = {
              kind: "clear",
              nextStep: structureStepRef.current,
            };
            if (shouldTriggerReply) {
              toolTriggeredReplyRef.current = true;
            }
            if (args.mastered !== false) {
              setJustMastered(true);
              if (masteryTimerRef.current) {
                window.clearTimeout(masteryTimerRef.current);
              }
              masteryTimerRef.current = window.setTimeout(() => {
                setJustMastered(false);
              }, 1600);
            }
            const nextAction = shouldTriggerReply
              ? buildSilentNudgeText(toolOnlyKindRef.current)
              : undefined;
            functionResponses.push({
              id: fc.id,
              name: fc.name,
              response: {
                cleared: true,
                step: structureStepRef.current,
                ...(nextAction ? { nextAction } : {}),
              },
              scheduling,
            });
            logEvent("tool.response", {
              id: fc.id,
              name: fc.name,
              cleared: true,
              step: structureStepRef.current,
              scheduling: schedulingLabel,
            });
            continue;
          }

          const card = parseToolCallToCard(fc.name ?? "", args);
          if (card) {
            toolOnlyKindRef.current = { kind: "card", cardType: card.type };
            activeCardRef.current = card;
            turnsWithActiveCardRef.current = 0;
            cardShownThisTurnRef.current = true;
            setActiveCard(card);
            recordBeatCueFromCard(structureStepRef.current, card);
            const cardKey = getCardKey(card);
            setSavedCards((prev) => [
              card,
              ...prev.filter((existing) => getCardKey(existing) !== cardKey),
            ]);
          }
          if (shouldTriggerReply && card) {
            toolTriggeredReplyRef.current = true;
          }
          const cardScheduling =
            shouldTriggerReply && card
              ? FunctionResponseScheduling.WHEN_IDLE
              : FunctionResponseScheduling.SILENT;
          const cardSchedulingLabel =
            shouldTriggerReply && card ? "WHEN_IDLE" : "SILENT";
          const nextAction =
            shouldTriggerReply && card && toolOnlyKindRef.current
              ? buildSilentNudgeText(toolOnlyKindRef.current)
              : undefined;
          functionResponses.push({
            id: fc.id,
            name: fc.name,
            response: {
              rendered: Boolean(card),
              ...(nextAction ? { nextAction } : {}),
            },
            scheduling: cardScheduling,
          });
          logEvent("tool.response", {
            id: fc.id,
            name: fc.name,
            rendered: Boolean(card),
            scheduling: cardSchedulingLabel,
          });
        }

        if (sessionRef.current && functionResponses.length > 0) {
          sessionRef.current.sendToolResponse({ functionResponses });
        }
      }
    },
    [
      advanceStructureStepTo,
      clearActiveCardState,
      clearSilentNudgeTimer,
      flushTranscriptLine,
      logEvent,
      recordBeatCueFromCard,
    ]
  );

  const startLiveSession = useCallback(
    async (scenario: PracticeScenarioId = "pitch") => {
    cleanupMediaAndSocket();
    setErrorMessage(null);
    setNeedsApiKey(false);
    setTranscript([]);
    clearActiveCardState();
    setSavedCards([]);
    beatCuesRef.current = {};
    setBeatCues({});
    structureStepRef.current = 1;
    stepAdvancedThisTurnRef.current = false;
    setStructureStep(1);
    setTutorCaption("");
    setElapsedSeconds(0);
    inputBufferRef.current = "";
    outputBufferRef.current = "";
    lastUserUtteranceRef.current = "";
    turnHadAudioRef.current = false;
    toolOnlyKindRef.current = null;

    const attemptId = ++attemptIdRef.current;

    // Unlock playback AudioContext synchronously inside the user click gesture (Safari/iOS)
    const player = new PcmPlayer((level, speaking) => {
      setTutorLevel(level);
      setTutorSpeaking(speaking);
    });
    player.unlock();
    playerRef.current = player;

    const startedMs = Date.now();
    sessionStartMsRef.current = startedMs;
    greetingSentMsRef.current = 0;
    traceFlushedRef.current = false;
    traceRef.current = {
      sessionId: makeId("sess"),
      model: GEMINI_LIVE_MODEL,
      startedAt: new Date(startedMs).toISOString(),
      outcome: "active",
      userAgent:
        typeof navigator !== "undefined" ? navigator.userAgent : undefined,
      metrics: {
        audioChunksSent: 0,
        audioChunksReceived: 0,
        interruptions: 0,
        toolCalls: 0,
      },
      events: [],
    };
    setHasTrace(true);
    logEvent("session.start", { model: GEMINI_LIVE_MODEL, scenario });
    setStatus("connecting");

    try {
      // 1. Run mic setup AND (ephemeral token -> WebSocket connect) fully in parallel
      const recorder = new PcmRecorder();
      recorderRef.current = recorder;

      const micPromise = recorder
        .start((base64Pcm, level) => {
          if (attemptId !== attemptIdRef.current) return;
          setUserLevel(level);
          if (base64Pcm && sessionRef.current) {
            if (traceRef.current) {
              traceRef.current.metrics.audioChunksSent += 1;
              if (traceRef.current.metrics.audioChunksSent === 1) {
                logEvent("audio.first_sent");
              }
            }
            sessionRef.current.sendRealtimeInput({
              audio: {
                data: base64Pcm,
                mimeType: "audio/pcm;rate=16000",
              },
            });
          }
        })
        .then(() => {
          if (attemptId === attemptIdRef.current) {
            logEvent("mic.ready");
          }
        });

      const tokenStart = Date.now();
      const connectPromise = fetch("/api/live-token", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ scenario }),
      }).then(
        async (res) => {
          const data = (await res.json()) as {
            configured?: boolean;
            token?: string;
            model?: string;
            error?: string;
          };
          if (attemptId !== attemptIdRef.current) {
            return {
              needsApiKey: false,
              error: null as string | null,
              session: null as Session | null,
            };
          }
          logEvent("token.response", {
            status: res.status,
            ok: res.ok,
            configured: data.configured,
            model: data.model,
            latencyMs: Date.now() - tokenStart,
            error: data.error,
          });

          if (!res.ok || !data.token) {
            return {
              needsApiKey: data.configured === false,
              error: data.error || "Could not initialize live session.",
              session: null as Session | null,
            };
          }

          const resolvedModel = data.model || GEMINI_LIVE_MODEL;
          if (traceRef.current) {
            traceRef.current.model = resolvedModel;
          }

          const ai = new GoogleGenAI({
            apiKey: data.token,
            httpOptions: { apiVersion: "v1alpha" },
          });

          const wsStart = Date.now();
          const session = await ai.live.connect({
            model: resolvedModel,
            callbacks: {
              onopen: () => {
                if (attemptId !== attemptIdRef.current) return;
                logEvent("ws.open", { latencyMs: Date.now() - wsStart });
              },
              onmessage: (msg) => {
                if (attemptId !== attemptIdRef.current) return;
                handleServerMessage(msg);
              },
              onerror: (event) => {
                if (attemptId !== attemptIdRef.current) return;
                logEvent("ws.error", {
                  message:
                    event instanceof ErrorEvent
                      ? event.message
                      : "WebSocket error",
                });
                console.error("Gemini Live socket error:", event);
                setErrorMessage(
                  "Connection interrupted. You can restart anytime."
                );
                flushTrace("error");
                cleanupMediaAndSocket();
                setStatus("error");
              },
              onclose: (event) => {
                if (attemptId !== attemptIdRef.current) return;
                logEvent("ws.close", {
                  code: event?.code,
                  reason: event?.reason,
                  wasClean: event?.wasClean,
                });
                flushTrace(event?.wasClean === false ? "error" : "completed");
                setStatus((prev) => (prev === "live" ? "summary" : prev));
              },
            },
          });

          return {
            needsApiKey: false,
            error: null as string | null,
            session,
          };
        }
      );

      // Wait for both mic and WebSocket setup; if cancelled or mic fails, close cleanly
      const [micOutcome, connectOutcome] = await Promise.allSettled([
        micPromise,
        connectPromise,
      ]);

      const openedSession =
        connectOutcome.status === "fulfilled"
          ? connectOutcome.value.session
          : null;

      if (attemptId !== attemptIdRef.current) {
        recorder.stop();
        if (openedSession) {
          try {
            openedSession.close();
          } catch {
            // Ignore close errors
          }
        }
        return;
      }

      if (micOutcome.status === "rejected") {
        if (openedSession) {
          try {
            openedSession.close();
          } catch {
            // Ignore close errors
          }
        }
        throw micOutcome.reason;
      }

      if (connectOutcome.status === "rejected") {
        throw connectOutcome.reason;
      }

      if (!connectOutcome.value.session) {
        cleanupMediaAndSocket();
        if (connectOutcome.value.needsApiKey) {
          setNeedsApiKey(true);
          flushTrace("error");
          setStatus("idle");
          return;
        }
        throw new Error(
          connectOutcome.value.error || "Could not initialize live session."
        );
      }

      sessionRef.current = connectOutcome.value.session;
      setStatus("live");

      // Nudge the tutor to open the scenario immediately so the speaker doesn't face awkward silence
      greetingSentMsRef.current = Date.now();
      logEvent("client.greeting_nudge");
      connectOutcome.value.session.sendClientContent({
        turns: [
          {
            role: "user",
            parts: [
              {
                text: "I'm ready to practice. Please open the conversation briefly according to our scenario.",
              },
            ],
          },
        ],
        turnComplete: true,
      });
    } catch (err) {
      if (attemptId !== attemptIdRef.current) return;
      cleanupMediaAndSocket();
      const message =
        err instanceof DOMException && err.name === "NotAllowedError"
          ? "Microphone access was blocked. Please allow mic access in your browser and try again."
          : err instanceof Error
            ? err.message
            : "Something went wrong starting your session.";
      logEvent("session.error", {
        name: err instanceof Error ? err.name : "UnknownError",
        message,
      });
      flushTrace("error");
      setErrorMessage(message);
      setStatus("error");
    }
  }, [
    cleanupMediaAndSocket,
    clearActiveCardState,
    flushTrace,
    handleServerMessage,
    logEvent,
  ]);

  const endSession = useCallback(() => {
    logEvent("ui.end_session");
    flushTrace("completed");
    cleanupMediaAndSocket();
    clearActiveCardState();
    setStatus("summary");
  }, [cleanupMediaAndSocket, clearActiveCardState, flushTrace, logEvent]);

  const resetToIdle = useCallback(() => {
    cleanupMediaAndSocket();
    setErrorMessage(null);
    setTutorCaption("");
    structureStepRef.current = 1;
    setStructureStep(1);
    beatCuesRef.current = {};
    setBeatCues({});
    lastUserUtteranceRef.current = "";
    clearActiveCardState();
    setStatus("idle");
  }, [cleanupMediaAndSocket, clearActiveCardState]);

  const toggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      logEvent("ui.mute", { muted: next });
      recorderRef.current?.setMuted(next);
      if (next) setUserLevel(0);
      return next;
    });
  }, [logEvent]);

  const askForStuckHelp = useCallback(() => {
    const prompt =
      "I'm looking for a sharper, more professional way to phrase this. Can you give me a polished option or a prompt to continue?";
    logEvent("ui.stuck");
    if (status === "live" && sessionRef.current) {
      sessionRef.current.sendClientContent({
        turns: [{ role: "user", parts: [{ text: prompt }] }],
        turnComplete: true,
      });
    }
  }, [logEvent, status]);

  const dismissCard = useCallback(() => {
    logEvent("ui.dismiss_card", { cardId: activeCardRef.current?.id });
    clearActiveCardState();
    setTutorCaption("");
  }, [clearActiveCardState, logEvent]);

  const copyTrace = useCallback(async (): Promise<boolean> => {
    const trace = traceRef.current;
    if (!trace || typeof navigator === "undefined" || !navigator.clipboard) {
      return false;
    }
    try {
      await navigator.clipboard.writeText(JSON.stringify(trace, null, 2));
      return true;
    } catch {
      return false;
    }
  }, []);

  return {
    status,
    errorMessage,
    needsApiKey,
    muted,
    userLevel,
    tutorLevel,
    tutorSpeaking,
    elapsedSeconds,
    transcript,
    tutorCaption,
    activeCard,
    savedCards,
    beatCues,
    structureStep,
    justMastered,
    hasTrace,
    startLiveSession,
    endSession,
    resetToIdle,
    toggleMute,
    askForStuckHelp,
    dismissCard,
    copyTrace,
  };
}
