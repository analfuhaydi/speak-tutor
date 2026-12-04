"use client";

import {
  FunctionResponseScheduling,
  GoogleGenAI,
  type LiveServerMessage,
  type Session,
} from "@google/genai";
import { useCallback, useEffect, useRef, useState } from "react";
import { PcmPlayer, PcmRecorder } from "./audio";
import { GEMINI_LIVE_MODEL, OPENING_PROMPT } from "./tutor-config";
import type { PhraseCard, SessionStatus } from "./types";

interface UseLiveTutorResult {
  status: SessionStatus;
  errorMessage: string | null;
  needsApiKey: boolean;
  muted: boolean;
  tutorSpeaking: boolean;
  elapsedSeconds: number;
  activeCard: PhraseCard | null;
  structureStep: number;
  justMastered: boolean;
  justCompletedBeat: number | null;
  getAudioLevel: () => { user: number; tutor: number };
  startLiveSession: () => Promise<void>;
  endSession: () => void;
  toggleMute: () => void;
}

const MAX_TURNS_BEFORE_AUTO_CLEAR = 3;

function makeCardId(): string {
  return `phrase_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

export function useLiveTutor(): UseLiveTutorResult {
  const [status, setStatus] = useState<SessionStatus>("idle");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [needsApiKey, setNeedsApiKey] = useState(false);
  const [muted, setMuted] = useState(false);
  const [tutorSpeaking, setTutorSpeaking] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [activeCard, setActiveCard] = useState<PhraseCard | null>(null);
  const [structureStep, setStructureStep] = useState(1);
  const [justMastered, setJustMastered] = useState(false);
  const [justCompletedBeat, setJustCompletedBeat] = useState<number | null>(
    null
  );

  const sessionRef = useRef<Session | null>(null);
  const recorderRef = useRef<PcmRecorder | null>(null);
  const playerRef = useRef<PcmPlayer | null>(null);
  const activeCardRef = useRef<PhraseCard | null>(null);
  const structureStepRef = useRef(1);
  const userLevelRef = useRef(0);
  const turnsWithActiveCardRef = useRef(0);
  const cardShownThisTurnRef = useRef(false);
  const turnHadAudioRef = useRef(false);
  const masteryTimerRef = useRef<number | null>(null);
  const attemptIdRef = useRef(0);

  const clearActiveCard = useCallback(() => {
    activeCardRef.current = null;
    turnsWithActiveCardRef.current = 0;
    cardShownThisTurnRef.current = false;
    setActiveCard(null);
  }, []);

  const cleanupMediaAndSocket = useCallback(() => {
    attemptIdRef.current += 1;

    if (masteryTimerRef.current) {
      window.clearTimeout(masteryTimerRef.current);
      masteryTimerRef.current = null;
    }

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

    userLevelRef.current = 0;
    setTutorSpeaking(false);
    setJustMastered(false);
    setJustCompletedBeat(null);
    setMuted(false);
  }, []);

  const getAudioLevel = useCallback(() => {
    return {
      user: userLevelRef.current,
      tutor: playerRef.current?.getLevel() ?? 0,
    };
  }, []);

  useEffect(() => cleanupMediaAndSocket, [cleanupMediaAndSocket]);

  useEffect(() => {
    if (status !== "live") return;
    const interval = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(interval);
  }, [status]);

  const handleServerMessage = useCallback(
    (message: LiveServerMessage) => {
      const sc = message.serverContent;

      if (sc?.interrupted) {
        playerRef.current?.interrupt();
        turnHadAudioRef.current = false;
      }

      const parts = sc?.modelTurn?.parts;
      if (parts?.length) {
        for (const part of parts) {
          const inlineData = part.inlineData;
          if (
            inlineData?.data &&
            inlineData.mimeType?.startsWith("audio/pcm")
          ) {
            turnHadAudioRef.current = true;
            playerRef.current?.enqueue(inlineData.data);
          }
        }
      }

      if (sc?.turnComplete) {
        turnHadAudioRef.current = false;

        if (activeCardRef.current) {
          if (cardShownThisTurnRef.current) {
            cardShownThisTurnRef.current = false;
          } else {
            turnsWithActiveCardRef.current += 1;
            if (turnsWithActiveCardRef.current >= MAX_TURNS_BEFORE_AUTO_CLEAR) {
              clearActiveCard();
            }
          }
        }
      }

      if (message.toolCall?.functionCalls?.length) {
        const functionCalls = message.toolCall.functionCalls;
        const functionResponses = functionCalls.map((fc, idx) => {
          const isLastCall = idx === functionCalls.length - 1;
          const shouldReply = !turnHadAudioRef.current && isLastCall;
          const scheduling = shouldReply
            ? FunctionResponseScheduling.WHEN_IDLE
            : FunctionResponseScheduling.SILENT;
          const args = (fc.args as Record<string, unknown>) ?? {};

          if (fc.name === "set_step") {
            clearActiveCard();
            const rawStep = Number(args.step);
            const nextStep = Number.isFinite(rawStep)
              ? Math.min(4, Math.max(1, Math.round(rawStep)))
              : 1;
            const prevStep = structureStepRef.current;
            structureStepRef.current = nextStep;
            setStructureStep(nextStep);

            const completedBeat = nextStep > prevStep ? prevStep : null;
            if (args.mastered === true || completedBeat !== null) {
              setJustMastered(true);
              if (completedBeat !== null) {
                setJustCompletedBeat(completedBeat);
              }
              if (masteryTimerRef.current) {
                window.clearTimeout(masteryTimerRef.current);
              }
              masteryTimerRef.current = window.setTimeout(() => {
                setJustMastered(false);
                setJustCompletedBeat(null);
                masteryTimerRef.current = null;
              }, 1600);
            }

            const instruction =
              nextStep >= 4
                ? "Acknowledge briefly, announce you'll play the investor now, and invite the full 30-second pitch."
                : "Acknowledge briefly and ask your next coaching question.";

            return {
              id: fc.id,
              name: fc.name,
              response: {
                step: nextStep,
                ...(shouldReply ? { instruction } : {}),
              },
              scheduling,
            };
          }

          if (fc.name === "show_phrase") {
            const phrase =
              typeof args.phrase === "string" ? args.phrase.trim() : "";
            if (phrase) {
              const card: PhraseCard = { id: makeCardId(), phrase };
              activeCardRef.current = card;
              turnsWithActiveCardRef.current = 0;
              cardShownThisTurnRef.current = true;
              setActiveCard(card);
            }

            return {
              id: fc.id,
              name: fc.name,
              response: {
                shown: Boolean(phrase),
                ...(shouldReply && phrase
                  ? {
                      instruction:
                        "Briefly note why that phrasing is stronger and invite the speaker to say it out loud.",
                    }
                  : {}),
              },
              scheduling: phrase
                ? scheduling
                : FunctionResponseScheduling.SILENT,
            };
          }

          return {
            id: fc.id,
            name: fc.name,
            response: { ignored: true },
            scheduling: FunctionResponseScheduling.SILENT,
          };
        });

        sessionRef.current?.sendToolResponse({ functionResponses });
      }
    },
    [clearActiveCard]
  );

  const startLiveSession = useCallback(async () => {
    cleanupMediaAndSocket();
    setErrorMessage(null);
    setNeedsApiKey(false);
    clearActiveCard();
    structureStepRef.current = 1;
    setStructureStep(1);
    setElapsedSeconds(0);
    turnHadAudioRef.current = false;

    const attemptId = ++attemptIdRef.current;

    // Unlock playback AudioContext synchronously inside the user click gesture (Safari/iOS)
    const player = new PcmPlayer((speaking) => setTutorSpeaking(speaking));
    player.unlock();
    playerRef.current = player;

    setStatus("connecting");

    try {
      const recorder = new PcmRecorder();
      recorderRef.current = recorder;

      const micPromise = recorder.start(
        (base64Pcm) => {
          if (attemptId !== attemptIdRef.current) return;
          sessionRef.current?.sendRealtimeInput({
            audio: {
              data: base64Pcm,
              mimeType: "audio/pcm;rate=16000",
            },
          });
        },
        (level) => {
          if (attemptId !== attemptIdRef.current) return;
          userLevelRef.current = level;
        }
      );

      const connectPromise = fetch("/api/live-token", { method: "POST" }).then(
        async (res) => {
          const data = (await res.json()) as {
            configured?: boolean;
            token?: string;
            model?: string;
            error?: string;
          };
          if (attemptId !== attemptIdRef.current) {
            return { needsApiKey: false, error: null, session: null };
          }
          if (!res.ok || !data.token) {
            return {
              needsApiKey: data.configured === false,
              error: data.error || "Could not initialize live session.",
              session: null,
            };
          }

          const ai = new GoogleGenAI({
            apiKey: data.token,
            httpOptions: { apiVersion: "v1alpha" },
          });

          const session = await ai.live.connect({
            model: data.model || GEMINI_LIVE_MODEL,
            callbacks: {
              onmessage: (msg) => {
                if (attemptId !== attemptIdRef.current) return;
                handleServerMessage(msg);
              },
              onerror: () => {
                if (attemptId !== attemptIdRef.current) return;
                setErrorMessage(
                  "Connection interrupted. You can restart anytime."
                );
                cleanupMediaAndSocket();
                setStatus("error");
              },
              onclose: () => {
                if (attemptId !== attemptIdRef.current) return;
                cleanupMediaAndSocket();
                clearActiveCard();
                structureStepRef.current = 1;
                setStructureStep(1);
                setStatus((prev) => (prev === "live" ? "idle" : prev));
              },
            },
          });

          return { needsApiKey: false, error: null, session };
        }
      );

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
          setStatus("idle");
          return;
        }
        throw new Error(
          connectOutcome.value.error || "Could not initialize live session."
        );
      }

      sessionRef.current = connectOutcome.value.session;
      setStatus("live");

      connectOutcome.value.session.sendClientContent({
        turns: [{ role: "user", parts: [{ text: OPENING_PROMPT }] }],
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
      setErrorMessage(message);
      setStatus("error");
    }
  }, [cleanupMediaAndSocket, clearActiveCard, handleServerMessage]);

  const endSession = useCallback(() => {
    cleanupMediaAndSocket();
    clearActiveCard();
    structureStepRef.current = 1;
    setStructureStep(1);
    setErrorMessage(null);
    setStatus("idle");
  }, [cleanupMediaAndSocket, clearActiveCard]);

  const toggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      recorderRef.current?.setMuted(next);
      return next;
    });
  }, []);

  return {
    status,
    errorMessage,
    needsApiKey,
    muted,
    tutorSpeaking,
    elapsedSeconds,
    activeCard,
    structureStep,
    justMastered,
    justCompletedBeat,
    getAudioLevel,
    startLiveSession,
    endSession,
    toggleMute,
  };
}
