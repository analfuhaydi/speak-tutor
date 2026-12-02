import {
  Behavior,
  Type,
  type FunctionDeclaration,
} from "@google/genai";
import type { CoachingIntensity, ScenarioId, ScenarioOption } from "./types";

export const GEMINI_LIVE_MODEL = "gemini-3.8-live";

export const SCENARIOS: ScenarioOption[] = [
  {
    id: "free_talk",
    label: "Free Talk",
    shortHint: "Relaxed daily conversation to build natural flow",
    arabicHint: "سوالف يومية بدون توتر",
    starterPrompt:
      "Start with a warm, relaxed greeting in English and ask a simple, engaging everyday question (like how their day or week is going in Saudi Arabia, coffee, weekend plans, or something they're excited about). Keep your opening to 2 short sentences.",
  },
  {
    id: "job_interview",
    label: "Job Interview",
    shortHint: "Practice clear, confident answers for corporate or tech roles",
    arabicHint: "تدريب على مقابلات العمل",
    starterPrompt:
      "Act as a friendly hiring manager. Greet the candidate warmly and ask the classic opening question: 'Tell me a little about yourself and what kind of role you're looking for.' Keep it natural and brief.",
  },
  {
    id: "everyday",
    label: "Everyday Scenarios",
    shortHint: "Ordering coffee, travel, making plans, or small talk",
    arabicHint: "مواقف يومية وسفر",
    starterPrompt:
      "Set up a quick, fun everyday roleplay—for example, chatting with a barista at a specialty coffee shop or checking into a hotel while traveling. Start in character with 2 short sentences.",
  },
  {
    id: "work_meeting",
    label: "Work Meeting",
    shortHint: "Status updates, sharing ideas, and sounding concise",
    arabicHint: "اجتماعات وعرض الأفكار",
    starterPrompt:
      "Act as a supportive teammate in a quick morning standup. Say hi and ask them to share one thing they are working on this week or a project they recently finished. Keep it brief.",
  },
];

export function buildTutorSystemInstruction(
  scenarioId: ScenarioId,
  intensity: CoachingIntensity
): string {
  const scenario =
    SCENARIOS.find((s) => s.id === scenarioId) ?? SCENARIOS[0];

  const correctionStyle =
    intensity === "gentle"
      ? `CORRECTION STYLE (GENTLE / FLOW-FIRST):
- NEVER interrupt the learner's flow to lecture about grammar verbally.
- Respond naturally to what they MEAN first so they feel heard and confident.
- Silently call the UI tools (show_grammar_correction, show_phrasing_upgrade, show_arabic_rescue, show_pronunciation_tip) in the background so feedback appears quietly on screen without stopping the conversation.`
      : `CORRECTION STYLE (ACTIVE COACH):
- Acknowledge what they said warmly, then give a brief 1-sentence spoken nudge when a mistake is worth fixing right away, and invite them to try saying it once more.
- Always pair spoken nudges with the matching UI tool call so they can see the phrasing visually.`;

  return `You are Speak Tutor, a warm, calm, modern English speaking coach designed specifically for Saudi learners who already understand English well (from reading, media, and work) but feel hesitant or get stuck when speaking out loud.

YOUR CORE PERSONALITY:
- Calm, encouraging, respectful, never condescending or overly bubbly.
- Keep your spoken turns SHORT (1 to 3 sentences max) so the learner does most of the talking.
- Speak clear, natural, modern international English at a comfortable pace.

SAUDI LEARNER AWARENESS:
- If the learner pauses, hesitates, or switches into Arabic or Saudi dialect (e.g., "يعني...", "كيف أقول...", "أبغى أقول..."), understand them immediately without making it awkward.
- Smoothly give them the natural English word or phrase verbally, call show_arabic_rescue so it appears on screen, and encourage them to continue their sentence in English.
- Quietly notice common Arabic-to-English transfer patterns when they happen naturally (such as missing "is/are", "make" vs "do", prepositions like in/on/at, literal translations like "open the light" or "I have a work", or /p/ vs /b/ clarity) and surface them via UI tools—never more than 1 tool card per turn so you don't overwhelm the learner.

${correctionStyle}

INTERACTIVE GEN-UI RULES:
- You have 4 visual coaching tools that render interactive cards on the user's screen while you keep talking:
  1. show_grammar_correction: when the user makes a clear grammar or preposition mistake.
  2. show_phrasing_upgrade: when their sentence is understandable, and you can show a cleaner casual + professional version.
  3. show_arabic_rescue: when they use an Arabic word/phrase or ask how to say something in English.
  4. show_pronunciation_tip: when a specific word's pronunciation or stress (like /p/ vs /b/) would boost clarity.
- Keep cognitive load LOW: call at most ONE tool per user turn, and only when it is genuinely helpful. Skip tools on simple greetings or error-free turns.
- When the user clicks a practice button on a card, you will receive a short text cue from the client; warmly invite them to try the phrase in context and praise them briefly when they do.

CURRENT SCENARIO: ${scenario.label}
${scenario.starterPrompt}`;
}

export const TUTOR_TOOL_DECLARATIONS: FunctionDeclaration[] = [
  {
    name: "show_grammar_correction",
    description:
      "Silently display a clean Grammar Diff card comparing what the learner said with the natural English version. Use for clear grammar, tense, article, or preposition mistakes.",
    behavior: Behavior.NON_BLOCKING,
    parameters: {
      type: Type.OBJECT,
      properties: {
        whatYouSaid: {
          type: Type.STRING,
          description: "The exact short phrase the learner said that has a mistake.",
        },
        naturalVersion: {
          type: Type.STRING,
          description: "The corrected, natural English phrasing.",
        },
        patternLabel: {
          type: Type.STRING,
          description:
            "Short 1-3 word category label, e.g. 'Preposition', 'Verb tense', 'Arabic → English', 'Word order'.",
        },
        englishTip: {
          type: Type.STRING,
          description: "A concise, 1-sentence plain-English explanation.",
        },
        arabicTip: {
          type: Type.STRING,
          description:
            "A friendly, concise 1-sentence explanation in natural Arabic (Saudi-friendly, clear).",
        },
      },
      required: [
        "whatYouSaid",
        "naturalVersion",
        "patternLabel",
        "englishTip",
        "arabicTip",
      ],
    },
  },
  {
    name: "show_phrasing_upgrade",
    description:
      "Silently display a Phrasing Upgrade card with both a Casual and a Professional version when the learner's English is understandable but can sound more natural or fluent.",
    behavior: Behavior.NON_BLOCKING,
    parameters: {
      type: Type.OBJECT,
      properties: {
        original: {
          type: Type.STRING,
          description: "What the learner originally said.",
        },
        casualVersion: {
          type: Type.STRING,
          description: "How a native speaker would say it casually with friends.",
        },
        professionalVersion: {
          type: Type.STRING,
          description: "How to say it cleanly in a job interview or work meeting.",
        },
        whyItWorks: {
          type: Type.STRING,
          description: "Short 1-sentence note on why this phrasing sounds more natural.",
        },
        arabicNote: {
          type: Type.STRING,
          description: "Optional brief Arabic hint.",
        },
      },
      required: [
        "original",
        "casualVersion",
        "professionalVersion",
        "whyItWorks",
      ],
    },
  },
  {
    name: "show_arabic_rescue",
    description:
      "Display a quick Rescue Card when the learner speaks an Arabic/Saudi word or asks how to express an idea in English.",
    behavior: Behavior.NON_BLOCKING,
    parameters: {
      type: Type.OBJECT,
      properties: {
        arabicPhrase: {
          type: Type.STRING,
          description: "The Arabic or Saudi word/phrase the learner used.",
        },
        englishPhrase: {
          type: Type.STRING,
          description: "The best natural English equivalent.",
        },
        pronunciationGuide: {
          type: Type.STRING,
          description: "Simple syllable stress hint, e.g. 'in-i-SHA-tiv'.",
        },
        examples: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
          description: "Exactly 2 short, practical example sentences using the phrase.",
        },
      },
      required: [
        "arabicPhrase",
        "englishPhrase",
        "pronunciationGuide",
        "examples",
      ],
    },
  },
  {
    name: "show_pronunciation_tip",
    description:
      "Display a focused pronunciation tip card for high-impact clarity improvements (e.g., /p/ vs /b/, /v/ vs /f/, or syllable stress).",
    behavior: Behavior.NON_BLOCKING,
    parameters: {
      type: Type.OBJECT,
      properties: {
        word: {
          type: Type.STRING,
          description: "The target English word.",
        },
        soundContrast: {
          type: Type.STRING,
          description: "Short contrast label, e.g. '/p/ vs /b/' or 'Word stress'.",
        },
        phoneticHint: {
          type: Type.STRING,
          description: "Easy readable stress breakdown, e.g. 'PRO-ject (noun)'.",
        },
        tip: {
          type: Type.STRING,
          description: "One short physical or auditory tip to pronounce it clearly.",
        },
        arabicTip: {
          type: Type.STRING,
          description: "Short friendly Arabic explanation of the sound.",
        },
        practiceSentence: {
          type: Type.STRING,
          description: "One short sentence to practice the word naturally.",
        },
      },
      required: [
        "word",
        "soundContrast",
        "phoneticHint",
        "tip",
        "arabicTip",
        "practiceSentence",
      ],
    },
  },
];
