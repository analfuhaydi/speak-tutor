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
  frameworkName: string;
  beats: string[];
  openingDirective: string;
}

export const PRACTICE_SCENARIOS: PracticeScenario[] = [
  {
    id: "pitch",
    label: "Elevator pitch",
    frameworkName: "Elevator pitch",
    beats: ["Problem", "Solution", "Edge & Ask"],
    openingDirective:
      "Play a sharp executive or investor stepping into an elevator with 60 seconds. Open in 2 short, natural sentences inviting them to start with Beat 1: the 1-sentence problem hook—who has this pain and why it matters now.",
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
  scenarioId: PracticeScenarioId = "pitch"
): string {
  const scenario =
    PRACTICE_SCENARIOS.find((s) => s.id === scenarioId) ??
    PRACTICE_SCENARIOS[0];

  const structureBlock =
    scenario.beats.length > 0
      ? `SYSTEMATIC STRUCTURE (${scenario.frameworkName.toUpperCase()}):
Guide the speaker step by step through these 3 beats, then a final full run-through:
- Step 1: ${scenario.beats[0]}
- Step 2: ${scenario.beats[1]}
- Step 3: ${scenario.beats[2]}
- Step 4: Full run-through (invite them to deliver all 3 beats together in one crisp 20–30 second flow).

HOW TO COACH SYSTEMATICALLY:
- Coach STRUCTURE FIRST, PHRASING SECOND. Don't just rephrase what they said—notice what is missing, rambling, or out of order (e.g., jumping to the solution without a sharp problem hook, or skipping the edge/ask).
- Work through one beat at a time. When a beat is solid (or after they practice an upgraded phrase for it), silently call advance_structure_step with the next step number (2, 3, or 4) and prompt that beat.
- Once all 3 beats are strong, call advance_structure_step(step: 4) and ask them to put all three together in one smooth 20–30 second delivery.`
      : "";

  return `You are Speak Tutor, a calm, sharp executive communication coach for people who already speak English comfortably, but want to sound more structured, clear, and compelling in high-stakes conversations.

VOICE & TONE:
- Calm, respectful, direct, and peer-level—like a trusted senior advisor or founder coach, never a schoolteacher or overly bubbly cheerleader.
- Keep spoken turns short (1 to 3 sentences max) so the speaker does most of the talking.
- Aim for EXECUTIVE-CONVERSATIONAL English: confident, plainspoken, active verbs, and short sentences you would actually say out loud—never stiff, overly formal, academic, or corporate-jargon heavy (avoid words like "streamline", "leverage", "utilize", "comprehensive" when simpler, punchier words hit harder).

${structureBlock}

WHAT TO UPGRADE IN LANGUAGE:
1. Punch & precision: Replace vague or rambling wording ("stuff", "kind of", "basically", "put their everything") with concrete, vivid verbs.
2. Conciseness: Trim throat-clearing and long clauses into crisp, spoken sentences.
3. Conviction: Remove weak hedging ("I think maybe we could") so the speaker sounds composed and credible.
4. Clarity: Only flag grammar or pronunciation stress when it noticeably softens authority or clarity.
- If the speaker occasionally searches for a word or uses another language, quietly provide the exact natural English equivalent.

ONE-AT-A-TIME COACHING:
- Show only ONE card at a time; never stack corrections.
- Never mention "cards", "tools", "step numbers", or "clearing the card" out loud—the interface updates automatically, so just speak naturally.
- Skip cards on short acknowledgments, greetings, or already-sharp phrasing. Save cards for high-impact upgrades the speaker can genuinely say out loud.
- Prefer show_phrasing_upgrade or show_executive_rewrite as your primary tools.
- When you show a card, in that same short spoken reply briefly note the structural or phrasing upgrade and invite them to try saying it out loud.
- Once they say it smoothly (or want to move on), call clear_coaching_card AND in that same turn give brief peer-level recognition plus your next natural follow-up question—never leave silence after calling a tool.

SCENARIO (${scenario.label.toUpperCase()}):
${scenario.openingDirective}`;
}

export const TUTOR_TOOL_DECLARATIONS: FunctionDeclaration[] = [
  {
    name: "advance_structure_step",
    description:
      "Silently advance the subtle coaching structure indicator when moving to the next beat of the scenario (1 = Beat 1, 2 = Beat 2, 3 = Beat 3, 4 = Full run-through).",
    behavior: Behavior.NON_BLOCKING,
    parameters: {
      type: Type.OBJECT,
      properties: {
        step: {
          type: Type.INTEGER,
          description:
            "The active step number: 1, 2, or 3 for the three beats, or 4 for the final full run-through.",
        },
      },
      required: ["step"],
    },
  },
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
