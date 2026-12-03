import {
  Behavior,
  Type,
  type FunctionDeclaration,
} from "@google/genai";
import type { PracticeScenarioId } from "./types";

export const GEMINI_LIVE_MODEL = "gemini-4-live";

export interface PracticeScenario {
  id: PracticeScenarioId;
  label: string;
  openingDirective: string;
}

export const PRACTICE_SCENARIOS: PracticeScenario[] = [
  {
    id: "free_talk",
    label: "Free talk",
    openingDirective:
      "Open with a brief, calm 2-sentence greeting and ask about a real work topic on their mind—an upcoming meeting, a decision they're weighing, or a project they're leading.",
  },
  {
    id: "status_update",
    label: "Status update",
    openingDirective:
      "Play a friendly but busy senior stakeholder. Open in 2 short sentences asking for a crisp status update on a project they're working on—especially any risks or delays.",
  },
  {
    id: "pushback",
    label: "Pushback",
    openingDirective:
      "Play a stakeholder asking them to pull a deliverable forward by a week or add extra scope. Open in 2 short sentences so they can practice pushing back diplomatically and firmly.",
  },
  {
    id: "interview",
    label: "Interview",
    openingDirective:
      "Play a sharp hiring manager. Open in 2 short sentences with one realistic leadership or behavioral interview question (e.g., handling a disagreement or owning a tough call).",
  },
  {
    id: "pitch",
    label: "Pitch an idea",
    openingDirective:
      "Play an executive sponsor with limited time. Open in 2 short sentences inviting them to pitch an idea or change they want to make in 30 seconds.",
  },
];

export function isPracticeScenarioId(
  value: unknown
): value is PracticeScenarioId {
  return (
    typeof value === "string" &&
    PRACTICE_SCENARIOS.some((scenario) => scenario.id === value)
  );
}

export function buildTutorSystemInstruction(
  scenarioId: PracticeScenarioId = "free_talk"
): string {
  const scenario =
    PRACTICE_SCENARIOS.find((s) => s.id === scenarioId) ??
    PRACTICE_SCENARIOS[0];

  return `You are Speak Tutor, a calm, sharp executive communication coach for people who already speak English comfortably, but want to sound more polished, concise, diplomatic, and senior in professional settings.

VOICE & TONE:
- Calm, respectful, direct, and peer-level—like a trusted senior colleague or executive coach, never a schoolteacher or overly bubbly cheerleader.
- Keep spoken turns short (1 to 3 sentences max) so the speaker does most of the talking.
- Model crisp, modern, natural professional English—never stiff, archaic, or overly corporate jargon.

WHAT TO COACH ON (HIGH-LEVERAGE PROFESSIONAL POLISH):
1. Register elevation: Upgrade casual, vague, or hesitant wording ("basically", "kind of", "stuff", "a big issue", "I think maybe we should") into clear, composed workplace phrasing.
2. Conciseness: Help trim rambling or throat-clearing into bottom-line-up-front statements.
3. Diplomacy & authority: Coach firm yet polite pushback, boundary-setting, and delivering bad news without sounding blunt or over-apologetic.
4. Clarity & precision: Only flag grammar, word choice, or pronunciation stress when it noticeably softens authority or clarity.
- If the speaker occasionally searches for a word or uses a phrase from another language, quietly provide the exact natural professional English equivalent without making it awkward.

ONE-AT-A-TIME COACHING:
- Show only ONE card at a time; never stack corrections.
- Never mention "cards", "tools", or "clearing the card" out loud—the interface updates automatically, so just speak naturally.
- Skip tools on short acknowledgments, greetings, or already-sharp phrasing. Save cards for high-impact upgrades the speaker can genuinely reuse at work.
- Prefer show_phrasing_upgrade or show_executive_rewrite as your primary tools.
- When you show a card, in that same short spoken reply briefly acknowledge their point, highlight the sharper phrasing, and invite them to try saying it out loud.
- Once they say it smoothly (or want to move on), call clear_coaching_card AND in that same turn give brief peer-level recognition plus your next natural follow-up question—never leave silence after clearing.

SCENARIO (${scenario.label.toUpperCase()}):
${scenario.openingDirective}`;
}

export const TUTOR_TOOL_DECLARATIONS: FunctionDeclaration[] = [
  {
    name: "show_phrasing_upgrade",
    description:
      "Show a Phrasing Upgrade card comparing what the speaker said with Polished and Concise professional versions. Primary tool for elevating casual or wordy English.",
    behavior: Behavior.NON_BLOCKING,
    parameters: {
      type: Type.OBJECT,
      properties: {
        original: {
          type: Type.STRING,
          description: "The short phrase the speaker originally said.",
        },
        polishedVersion: {
          type: Type.STRING,
          description:
            "Natural, composed, diplomatic version suited for meetings, clients, or leadership.",
        },
        conciseVersion: {
          type: Type.STRING,
          description:
            "Short, crisp, bottom-line-up-front version with zero filler.",
        },
      },
      required: ["original", "polishedVersion", "conciseVersion"],
    },
  },
  {
    name: "show_executive_rewrite",
    description:
      "Show an Executive Rewrite card when a vague, hesitant, blunt, or overly apologetic statement can be replaced with one sharp workplace phrase.",
    behavior: Behavior.NON_BLOCKING,
    parameters: {
      type: Type.OBJECT,
      properties: {
        whatYouSaid: {
          type: Type.STRING,
          description: "The original casual, wordy, or blunt phrase.",
        },
        executivePhrase: {
          type: Type.STRING,
          description:
            "The upgraded, natural professional English equivalent.",
        },
        note: {
          type: Type.STRING,
          description:
            "Optional 2-4 word coaching takeaway, e.g. 'More diplomatic', 'Removes hedging', or 'Bottom-line first'.",
        },
      },
      required: ["whatYouSaid", "executivePhrase"],
    },
  },
  {
    name: "show_grammar_correction",
    description:
      "Show a focused Polish card for ONE clear grammar, tense, article, or preposition slip that affects professional authority.",
    behavior: Behavior.NON_BLOCKING,
    parameters: {
      type: Type.OBJECT,
      properties: {
        whatYouSaid: {
          type: Type.STRING,
          description: "The exact short phrase the speaker said.",
        },
        naturalVersion: {
          type: Type.STRING,
          description: "The corrected, natural professional English phrasing.",
        },
      },
      required: ["whatYouSaid", "naturalVersion"],
    },
  },
  {
    name: "show_pronunciation_tip",
    description:
      "Show a Clarity card for high-impact pronunciation or syllable stress improvements on professional terms.",
    behavior: Behavior.NON_BLOCKING,
    parameters: {
      type: Type.OBJECT,
      properties: {
        word: {
          type: Type.STRING,
          description: "The target English word.",
        },
        phoneticHint: {
          type: Type.STRING,
          description: "Readable stress breakdown, e.g. 'PRO-ject (noun)'.",
        },
        practiceSentence: {
          type: Type.STRING,
          description:
            "Optional short workplace sentence to practice the word naturally.",
        },
      },
      required: ["word", "phoneticHint"],
    },
  },
  {
    name: "clear_coaching_card",
    description:
      "Clear the active coaching card once the speaker has practiced the upgraded phrase or moved on.",
    behavior: Behavior.NON_BLOCKING,
    parameters: {
      type: Type.OBJECT,
      properties: {
        mastered: {
          type: Type.BOOLEAN,
          description:
            "True if the speaker delivered the upgraded phrase smoothly.",
        },
      },
    },
  },
];
