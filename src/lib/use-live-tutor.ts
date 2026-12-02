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
  CoachingIntensity,
  ScenarioId,
  SessionStatus,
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
  activeCaption: { speaker: "user" | "tutor"; text: string } | null;
  cards: CoachingCard[];
  startLiveSession: (
    scenario: ScenarioId,
    intensity: CoachingIntensity
  ) => Promise<void>;
  startDemoSession: (scenario: ScenarioId) => void;
  endSession: () => void;
  resetToIdle: () => void;
  toggleMute: () => void;
  sendTextTurn: (text: string) => void;
  practiceCard: (cardId: string, promptText: string) => void;
  dismissCard: (cardId: string) => void;
}

function makeId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

function parseToolCallToCard(
  name: string,
  args: Record<string, unknown>
): CoachingCard | null {
  const now = Date.now();
  const str = (key: string, fallback = "") =>
    typeof args[key] === "string" ? (args[key] as string) : fallback;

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
      patternLabel: str("patternLabel", "Grammar"),
      englishTip: str("englishTip"),
      arabicTip: str("arabicTip"),
    };
  }

  if (name === "show_phrasing_upgrade") {
    const original = str("original");
    const casualVersion = str("casualVersion");
    const professionalVersion = str("professionalVersion");
    if (!casualVersion && !professionalVersion) return null;
    return {
      id: makeId("upgrade"),
      type: "phrasing_upgrade",
      timestamp: now,
      original,
      casualVersion: casualVersion || professionalVersion,
      professionalVersion: professionalVersion || casualVersion,
      whyItWorks: str("whyItWorks"),
      arabicNote: str("arabicNote") || undefined,
    };
  }

  if (name === "show_arabic_rescue") {
    const arabicPhrase = str("arabicPhrase");
    const englishPhrase = str("englishPhrase");
    if (!englishPhrase) return null;
    const rawExamples = Array.isArray(args.examples)
      ? args.examples.filter((item): item is string => typeof item === "string")
      : [];
    return {
      id: makeId("rescue"),
      type: "arabic_rescue",
      timestamp: now,
      arabicPhrase,
      englishPhrase,
      pronunciationGuide: str("pronunciationGuide"),
      examples: rawExamples.slice(0, 2),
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
      soundContrast: str("soundContrast", "Clarity"),
      phoneticHint: str("phoneticHint"),
      tip: str("tip"),
      arabicTip: str("arabicTip"),
      practiceSentence: str("practiceSentence"),
    };
  }

  return null;
}

const DEMO_SEQUENCE: Array<{
  delayMs: number;
  caption: { speaker: "user" | "tutor"; text: string };
  card?: Omit<CoachingCard, "id" | "timestamp">;
}> = [
  {
    delayMs: 300,
    caption: {
      speaker: "tutor",
      text: "Hey! Glad you're here. How has your week been going so far?",
    },
  },
  {
    delayMs: 3200,
    caption: {
      speaker: "user",
      text: "Honestly it was busy, I have a lot of work and I make a presentation yesterday for my manager.",
    },
  },
  {
    delayMs: 5200,
    caption: {
      speaker: "tutor",
      text: "Nice—getting a presentation done for your manager is a big win! How did it go?",
    },
    card: {
      type: "grammar_correction",
      whatYouSaid: "I make a presentation yesterday",
      naturalVersion: "I gave a presentation yesterday",
      patternLabel: "Verb + Tense",
      englishTip:
        'In English we "give" or "do" a presentation (not "make"), and use past tense for yesterday.',
      arabicTip:
        'في الإنجليزي نستخدم gave a presentation بدل make، ونخلي الفعل بالماضي عشان yesterday.',
    } as Omit<CoachingCard, "id" | "timestamp">,
  },
  {
    delayMs: 9200,
    caption: {
      speaker: "user",
      text: "It went good, بس يعني كنت متوتر شوي before I started speaking.",
    },
  },
  {
    delayMs: 11200,
    caption: {
      speaker: "tutor",
      text: 'Totally normal to feel "a bit nervous" right before you start. What helped you settle in?',
    },
    card: {
      type: "arabic_rescue",
      arabicPhrase: "كنت متوتر شوي",
      englishPhrase: "I was a bit nervous",
      pronunciationGuide: "a bit NER-vus",
      examples: [
        "I was a bit nervous before the meeting, then it got easier.",
        "Honestly, I always feel a bit nervous in the first minute.",
      ],
    } as Omit<CoachingCard, "id" | "timestamp">,
  },
  {
    delayMs: 15500,
    caption: {
      speaker: "user",
      text: "I think I want to improve my English because I want to be more confident in my job.",
    },
  },
  {
    delayMs: 17500,
    caption: {
      speaker: "tutor",
      text: "That's a great goal—and you're already expressing your ideas clearly. Let's keep going!",
    },
    card: {
      type: "phrasing_upgrade",
      original: "I want to be more confident in my job",
      casualVersion: "I want to feel more comfortable speaking at work",
      professionalVersion:
        "I'm focusing on communicating with more confidence in professional settings",
      whyItWorks:
        "Switching between casual and work-ready phrasing helps you sound natural in any room.",
      arabicNote: "تقدر تبدّل بين الصيغة العادية والمهنية حسب الموقف.",
    } as Omit<CoachingCard, "id" | "timestamp">,
  },
];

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
  const [activeCaption, setActiveCaption] = useState<{
    speaker: "user" | "tutor";
    text: string;
  } | null>(null);
  const [cards, setCards] = useState<CoachingCard[]>([]);

  const sessionRef = useRef<Session | null>(null);
  const recorderRef = useRef<PcmRecorder | null>(null);
  const playerRef = useRef<PcmPlayer | null>(null);
  const demoTimersRef = useRef<number[]>([]);
  const inputBufferRef = useRef("");
  const outputBufferRef = useRef("");

  const cleanupMediaAndSocket = useCallback(() => {
    demoTimersRef.current.forEach((id) => window.clearTimeout(id));
    demoTimersRef.current = [];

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
  }, []);

  useEffect(() => {
    return () => {
      cleanupMediaAndSocket();
    };
  }, [cleanupMediaAndSocket]);

  useEffect(() => {
    if (status !== "live" && status !== "demo") return;
    const interval = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(interval);
  }, [status]);

  const flushTranscriptLine = useCallback(
    (speaker: "user" | "tutor", text: string) => {
      const cleaned = text.trim();
      if (!cleaned) return;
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
    []
  );

  const handleServerMessage = useCallback(
    (message: LiveServerMessage) => {
      const sc = message.serverContent;

      if (sc?.interrupted) {
        playerRef.current?.interrupt();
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
            playerRef.current?.enqueue(inlineData.data);
          }
        }
      }

      // Live captions: user speech transcription
      if (sc?.inputTranscription?.text) {
        inputBufferRef.current += sc.inputTranscription.text;
        setActiveCaption({
          speaker: "user",
          text: inputBufferRef.current.trim(),
        });
      }

      // Live captions: tutor speech transcription
      if (sc?.outputTranscription?.text) {
        if (inputBufferRef.current.trim()) {
          flushTranscriptLine("user", inputBufferRef.current);
          inputBufferRef.current = "";
        }
        outputBufferRef.current += sc.outputTranscription.text;
        setActiveCaption({
          speaker: "tutor",
          text: outputBufferRef.current.trim(),
        });
      }

      if (sc?.turnComplete) {
        if (inputBufferRef.current.trim()) {
          flushTranscriptLine("user", inputBufferRef.current);
          inputBufferRef.current = "";
        }
        if (outputBufferRef.current.trim()) {
          flushTranscriptLine("tutor", outputBufferRef.current);
          outputBufferRef.current = "";
        }
      }

      // Non-blocking Gen-UI tool calls
      if (message.toolCall?.functionCalls?.length) {
        const functionResponses = [];
        for (const fc of message.toolCall.functionCalls) {
          const card = parseToolCallToCard(
            fc.name ?? "",
            (fc.args as Record<string, unknown>) ?? {}
          );
          if (card) {
            setCards((prev) => [card, ...prev]);
          }
          functionResponses.push({
            id: fc.id,
            name: fc.name,
            response: { rendered: Boolean(card) },
            scheduling: FunctionResponseScheduling.SILENT,
          });
        }

        if (sessionRef.current && functionResponses.length > 0) {
          sessionRef.current.sendToolResponse({ functionResponses });
        }
      }
    },
    [flushTranscriptLine]
  );

  const startLiveSession = useCallback(
    async (scenario: ScenarioId, intensity: CoachingIntensity) => {
      cleanupMediaAndSocket();
      setErrorMessage(null);
      setNeedsApiKey(false);
      setTranscript([]);
      setCards([]);
      setActiveCaption(null);
      setElapsedSeconds(0);
      inputBufferRef.current = "";
      outputBufferRef.current = "";
      setStatus("connecting");

      try {
        // 1. Request microphone permission BEFORE minting short-lived token
        const recorder = new PcmRecorder();
        await recorder.start((base64Pcm, level) => {
          setUserLevel(level);
          if (base64Pcm && sessionRef.current) {
            sessionRef.current.sendRealtimeInput({
              audio: {
                data: base64Pcm,
                mimeType: "audio/pcm;rate=16000",
              },
            });
          }
        });
        recorderRef.current = recorder;

        // 2. Mint single-use ephemeral token from Next.js server
        const res = await fetch("/api/live-token", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ scenario, intensity }),
        });

        const data = (await res.json()) as {
          configured?: boolean;
          token?: string;
          model?: string;
          error?: string;
        };

        if (!res.ok || !data.token) {
          recorder.stop();
          recorderRef.current = null;
          if (data.configured === false) {
            setNeedsApiKey(true);
            setStatus("idle");
            return;
          }
          throw new Error(data.error || "Could not initialize live session.");
        }

        // 3. Prepare 24 kHz PCM player
        const player = new PcmPlayer((level, speaking) => {
          setTutorLevel(level);
          setTutorSpeaking(speaking);
        });
        playerRef.current = player;

        // 4. Connect directly from browser to Gemini 3.8 Live using ephemeral token
        const ai = new GoogleGenAI({
          apiKey: data.token,
          httpOptions: { apiVersion: "v1alpha" },
        });

        const session = await ai.live.connect({
          model: data.model || GEMINI_LIVE_MODEL,
          callbacks: {
            onopen: () => {
              setStatus("live");
            },
            onmessage: (msg) => {
              handleServerMessage(msg);
            },
            onerror: (event) => {
              console.error("Gemini Live socket error:", event);
              setErrorMessage(
                "Connection interrupted. You can restart anytime."
              );
              cleanupMediaAndSocket();
              setStatus("error");
            },
            onclose: () => {
              // Normal close handled by endSession; unexpected close transitions calmly
              setStatus((prev) => (prev === "live" ? "summary" : prev));
            },
          },
        });

        sessionRef.current = session;

        // Nudge the tutor to greet the learner first so they don't face awkward silence
        session.sendClientContent({
          turns: [
            {
              role: "user",
              parts: [
                {
                  text: "Hi, I'm ready to start speaking. Please greet me briefly and start our conversation.",
                },
              ],
            },
          ],
          turnComplete: true,
        });
      } catch (err) {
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
    },
    [cleanupMediaAndSocket, handleServerMessage]
  );

  const startDemoSession = useCallback(
    (scenario: ScenarioId) => {
      cleanupMediaAndSocket();
      setErrorMessage(null);
      setNeedsApiKey(false);
      setTranscript([]);
      setCards([]);
      setActiveCaption(null);
      setElapsedSeconds(0);
      setStatus("demo");

      // Subtle scenario greeting customization
      const firstGreeting =
        scenario === "job_interview"
          ? "Welcome! Let's keep this relaxed. Tell me a little about yourself and what you enjoy working on."
          : scenario === "work_meeting"
            ? "Morning! Quick standup—what's one thing you've been working on this week?"
            : scenario === "everyday"
              ? "Hey there, welcome in! What can I get started for you today?"
              : DEMO_SEQUENCE[0].caption.text;

      DEMO_SEQUENCE.forEach((step, index) => {
        const timer = window.setTimeout(() => {
          const caption =
            index === 0
              ? { speaker: "tutor" as const, text: firstGreeting }
              : step.caption;

          setActiveCaption(caption);
          flushTranscriptLine(caption.speaker, caption.text);

          if (caption.speaker === "tutor") {
            setTutorSpeaking(true);
            setTutorLevel(0.65);
            const stopTimer = window.setTimeout(() => {
              setTutorSpeaking(false);
              setTutorLevel(0);
            }, 1900);
            demoTimersRef.current.push(stopTimer);
          } else {
            setUserLevel(0.6);
            const stopTimer = window.setTimeout(() => {
              setUserLevel(0);
            }, 1500);
            demoTimersRef.current.push(stopTimer);
          }

          if (step.card) {
            const fullCard = {
              ...step.card,
              id: makeId("demo_card"),
              timestamp: Date.now(),
            } as CoachingCard;
            setCards((prev) => [fullCard, ...prev]);
          }
        }, step.delayMs);
        demoTimersRef.current.push(timer);
      });
    },
    [cleanupMediaAndSocket, flushTranscriptLine]
  );

  const endSession = useCallback(() => {
    cleanupMediaAndSocket();
    setStatus("summary");
  }, [cleanupMediaAndSocket]);

  const resetToIdle = useCallback(() => {
    cleanupMediaAndSocket();
    setErrorMessage(null);
    setActiveCaption(null);
    setStatus("idle");
  }, [cleanupMediaAndSocket]);

  const toggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      recorderRef.current?.setMuted(next);
      if (next) setUserLevel(0);
      return next;
    });
  }, []);

  const sendTextTurn = useCallback(
    (text: string) => {
      const cleaned = text.trim();
      if (!cleaned) return;

      setActiveCaption({ speaker: "user", text: cleaned });
      flushTranscriptLine("user", cleaned);

      if (status === "live" && sessionRef.current) {
        sessionRef.current.sendClientContent({
          turns: [{ role: "user", parts: [{ text: cleaned }] }],
          turnComplete: true,
        });
      } else if (status === "demo") {
        const replyTimer = window.setTimeout(() => {
          const reply =
            'Great try! In preview mode I\'m showing sample coaching—add GEMINI_API_KEY in .env.local to talk live with Gemini 3.8 Live.';
          setActiveCaption({ speaker: "tutor", text: reply });
          flushTranscriptLine("tutor", reply);
        }, 650);
        demoTimersRef.current.push(replyTimer);
      }
    },
    [flushTranscriptLine, status]
  );

  const practiceCard = useCallback(
    (cardId: string, promptText: string) => {
      setCards((prev) =>
        prev.map((c) => (c.id === cardId ? { ...c, practiced: true } : c))
      );

      if (status === "live" && sessionRef.current) {
        sessionRef.current.sendClientContent({
          turns: [{ role: "user", parts: [{ text: promptText }] }],
          turnComplete: true,
        });
      } else if (status === "demo") {
        setActiveCaption({
          speaker: "tutor",
          text: "Awesome—go ahead and say that sentence out loud, take your time.",
        });
      }
    },
    [status]
  );

  const dismissCard = useCallback((cardId: string) => {
    setCards((prev) => prev.filter((c) => c.id !== cardId));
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
    activeCaption,
    cards,
    startLiveSession,
    startDemoSession,
    endSession,
    resetToIdle,
    toggleMute,
    sendTextTurn,
    practiceCard,
    dismissCard,
  };
}
