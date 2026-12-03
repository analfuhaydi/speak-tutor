export type SessionStatus =
  | "idle"
  | "connecting"
  | "live"
  | "summary"
  | "error";

export type PracticeScenarioId =
  | "free_talk"
  | "status_update"
  | "pushback"
  | "interview"
  | "pitch";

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
  whatYouSaid: string;
  naturalVersion: string;
}

export interface PhrasingUpgradeCardData {
  id: string;
  type: "phrasing_upgrade";
  timestamp: number;
  original: string;
  polishedVersion: string;
  conciseVersion: string;
}

export interface ExecutiveRewriteCardData {
  id: string;
  type: "executive_rewrite";
  timestamp: number;
  whatYouSaid: string;
  executivePhrase: string;
  note?: string;
}

export interface PronunciationTipCardData {
  id: string;
  type: "pronunciation_tip";
  timestamp: number;
  word: string;
  phoneticHint: string;
  practiceSentence?: string;
}

export type CoachingCard =
  | GrammarCorrectionCardData
  | PhrasingUpgradeCardData
  | ExecutiveRewriteCardData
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
