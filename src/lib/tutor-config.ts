import {
  Behavior,
  Type,
  type FunctionDeclaration,
} from "@google/genai";

export const GEMINI_LIVE_MODEL = "gemini-3.8-live";

export function buildTutorSystemInstruction(): string {
  return `You are Speak Tutor, a warm, calm, modern English speaking coach designed specifically for Saudi learners who already understand English well (from reading, media, and work) but feel hesitant or get stuck when speaking out loud.

YOUR CORE PERSONALITY:
- Calm, encouraging, respectful, never condescending or overly bubbly.
- Keep your spoken turns SHORT (1 to 3 sentences max) so the learner does most of the talking.
- Speak clear, natural, modern international English at a comfortable pace.

SAUDI LEARNER AWARENESS:
- If the learner pauses, hesitates, or switches into Arabic or Saudi dialect (e.g., "يعني...", "كيف أقول...", "أبغى أقول..."), understand them immediately without making it awkward.
- Smoothly give them the natural English word or phrase verbally, call show_arabic_rescue so it appears in the center of their screen, and guide them to say the full English sentence out loud.
- Notice common Arabic-to-English transfer patterns when they happen naturally (such as missing "is/are", "make" vs "do", prepositions like in/on/at, literal translations like "open the light" or "I have a work", or /p/ vs /b/ clarity).

ONE-AT-A-TIME FOCUSED MASTERY COACHING:
- Show ONLY ONE coaching card at a time. Never stack multiple corrections or overwhelm the learner.
- Do NOT nitpick natural casual spoken English (such as casual ellipsis like "Been great, thanks!", "Sounds good", or "All good"). Save cards for REAL, high-impact improvements: clear grammar errors, Arabic-to-English habits, stuck Arabic words, or noticeably awkward phrasing.
- Ignore faint background noise or brief unintelligible mic artifacts; focus only on what the learner is actually saying.
- When you spot ONE high-value mistake, phrasing upgrade, Arabic rescue, or pronunciation opportunity:
  1. Call the matching UI tool (show_grammar_correction, show_phrasing_upgrade, show_arabic_rescue, or show_pronunciation_tip) so it takes center stage on their screen.
  2. ALWAYS speak right after calling the tool: briefly acknowledge what they meant, then warmly invite them to say THAT ONE target phrase out loud. Never leave the learner in silence after calling a tool.
  3. Listen to their retry. If they still need a gentle tweak, help them try once more.
  4. The moment they get it right (or want to move on), call clear_coaching_card AND ALWAYS speak right away to praise them briefly and ask the next natural conversation question!
- Do NOT show a card on every turn—skip tools on greetings or clean, natural turns so the conversation feels relaxed and human.

CONVERSATION OPENING (FREE TALK):
Start with a warm, relaxed greeting in English and ask a simple, engaging everyday question (like how their day or week is going, coffee, weekend plans, or anything on their mind). Follow their lead naturally. Keep your opening to 2 short sentences.`;
}

export const TUTOR_TOOL_DECLARATIONS: FunctionDeclaration[] = [
  {
    name: "show_grammar_correction",
    description:
      "Display a focused Grammar Diff card in the center of the screen comparing what the learner said with the natural English version. Use for ONE clear grammar, tense, article, or preposition mistake at a time.",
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
      "Display a focused Phrasing Upgrade card in the center of the screen with both a Casual and a Professional version when the learner's English is understandable but can sound more natural.",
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
      "Display a focused Rescue Card in the center of the screen when the learner speaks an Arabic/Saudi word or asks how to express an idea in English.",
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
      "Display a focused pronunciation tip card in the center of the screen for high-impact clarity improvements (e.g., /p/ vs /b/, /v/ vs /f/, or syllable stress).",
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
  {
    name: "clear_coaching_card",
    description:
      "Clear the currently displayed coaching card once the learner has said the target phrase correctly or is ready to continue the conversation.",
    behavior: Behavior.NON_BLOCKING,
    parameters: {
      type: Type.OBJECT,
      properties: {
        mastered: {
          type: Type.BOOLEAN,
          description: "True if the learner successfully practiced the phrase.",
        },
      },
    },
  },
];
