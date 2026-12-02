export type CoachingIntensity = "gentle" | "active";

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
