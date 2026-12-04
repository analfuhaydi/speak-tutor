export type SessionStatus =
  | "idle"
  | "connecting"
  | "live"
  | "summary"
  | "error";

export interface PhraseCard {
  id: string;
  phrase: string;
}
