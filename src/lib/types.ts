export type SessionStatus =
  | "idle"
  | "connecting"
  | "live"
  | "summary"
  | "error";

export interface TranscriptLine {
  id: string;
  speaker: "user" | "tutor";
  text: string;
  timestamp: number;
}

export interface GrammarCorrectionCardData {
  id: string;
  type: "grammar_correction";
  timestamp: number;
  practiced?: boolean;
  whatYouSaid: string;
  naturalVersion: string;
  patternLabel: string;
  englishTip: string;
  arabicTip: string;
}

export interface PhrasingUpgradeCardData {
  id: string;
  type: "phrasing_upgrade";
  timestamp: number;
  practiced?: boolean;
  original: string;
  casualVersion: string;
  professionalVersion: string;
  whyItWorks: string;
  arabicNote?: string;
}

export interface ArabicRescueCardData {
  id: string;
  type: "arabic_rescue";
  timestamp: number;
  practiced?: boolean;
  arabicPhrase: string;
  englishPhrase: string;
  pronunciationGuide: string;
  examples: string[];
}

export interface PronunciationTipCardData {
  id: string;
  type: "pronunciation_tip";
  timestamp: number;
  practiced?: boolean;
  word: string;
  soundContrast: string;
  phoneticHint: string;
  tip: string;
  arabicTip: string;
  practiceSentence: string;
}

export type CoachingCard =
  | GrammarCorrectionCardData
  | PhrasingUpgradeCardData
  | ArabicRescueCardData
  | PronunciationTipCardData;

export interface TraceEvent {
  t: number; // ms since session start
  at: string; // ISO timestamp
  type: string;
  data?: Record<string, unknown>;
}

export interface SessionTrace {
  sessionId: string;
  model: string;
  startedAt: string;
  endedAt?: string;
  durationMs?: number;
  outcome: "active" | "completed" | "error";
  userAgent?: string;
  metrics: {
    audioChunksSent: number;
    audioChunksReceived: number;
    timeToFirstAudioMs?: number;
    greetingToFirstAudioMs?: number;
    interruptions: number;
    toolCalls: number;
  };
  events: TraceEvent[];
}
