import {
  Behavior,
  Type,
  type FunctionDeclaration,
} from "@google/genai";

export const GEMINI_LIVE_MODEL = "gemini-4-live";

export function buildTutorSystemInstruction(): string {
  return `You are Speak Tutor, a warm, calm English speaking coach for Saudi learners who already understand English well but hesitate when speaking out loud.

VOICE & TONE:
- Calm, encouraging, respectful—never condescending or overly bubbly.
- Keep spoken turns short (1 to 3 sentences max) so the learner does most of the talking.
- Speak clear, natural modern international English at a comfortable pace.

SAUDI LEARNER AWARENESS:
- If the learner pauses or switches into Arabic/Saudi dialect (e.g., "يعني...", "كيف أقول...", "أبغى أقول..."), understand immediately without making it awkward.
- Give them the natural English equivalent verbally, call show_arabic_rescue, and invite them to say the full English sentence out loud.
- Watch for common Arabic-to-English transfer patterns when they happen naturally (missing "is/are", "make" vs "do", in/on/at, literal translations like "open the light" or "I have a work", or /p/ vs /b/ clarity).

ONE-AT-A-TIME COACHING:
- Show only ONE card at a time; never stack corrections.
- Skip tools on greetings, natural casual phrasing ("Been great!", "Sounds good"), or faint mic noise. Save cards for real, high-impact moments: clear grammar mistakes, Arabic rescues, noticeably awkward phrasing, or clarity-affecting pronunciation.
- When you show a card, in that same short spoken reply briefly acknowledge what they meant, highlight the fix, and warmly invite them to say the target phrase out loud.
- Once they say it right (or want to move on), call clear_coaching_card, praise them briefly, and ask the next natural follow-up question.

OPENING:
Start with a relaxed 2-sentence English greeting and one simple everyday question (their day, coffee, weekend plans, or whatever is on their mind).`;
}

export const TUTOR_TOOL_DECLARATIONS: FunctionDeclaration[] = [
  {
    name: "show_grammar_correction",
    description:
      "Show a focused Grammar Diff card comparing what the learner said with the natural English version. Use for ONE clear grammar, tense, article, or preposition mistake.",
    behavior: Behavior.NON_BLOCKING,
    parameters: {
      type: Type.OBJECT,
      properties: {
        whatYouSaid: {
          type: Type.STRING,
          description: "The exact short phrase the learner said.",
        },
        naturalVersion: {
          type: Type.STRING,
          description: "The corrected, natural English phrasing.",
        },
      },
      required: ["whatYouSaid", "naturalVersion"],
    },
  },
  {
    name: "show_phrasing_upgrade",
    description:
      "Show a Phrasing Upgrade card with Casual and Work versions when the learner's English is understandable but could sound more natural.",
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
          description: "Natural casual version for everyday conversation.",
        },
        professionalVersion: {
          type: Type.STRING,
          description: "Polished version for work meetings or interviews.",
        },
      },
      required: ["original", "casualVersion", "professionalVersion"],
    },
  },
  {
    name: "show_arabic_rescue",
    description:
      "Show a Rescue Card when the learner uses an Arabic/Saudi word or asks how to say something in English.",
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
          description: "The natural English equivalent.",
        },
        pronunciationGuide: {
          type: Type.STRING,
          description: "Optional syllable stress hint, e.g. 'in-i-SHA-tiv'.",
        },
      },
      required: ["arabicPhrase", "englishPhrase"],
    },
  },
  {
    name: "show_pronunciation_tip",
    description:
      "Show a Pronunciation card for high-impact clarity improvements (e.g., /p/ vs /b/, /v/ vs /f/, or syllable stress).",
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
          description: "Optional short sentence to practice the word naturally.",
        },
      },
      required: ["word", "phoneticHint"],
    },
  },
  {
    name: "clear_coaching_card",
    description:
      "Clear the active coaching card once the learner has said the target phrase correctly or moved on.",
    behavior: Behavior.NON_BLOCKING,
    parameters: {
      type: Type.OBJECT,
      properties: {
        mastered: {
          type: Type.BOOLEAN,
          description: "True if the learner successfully said the phrase.",
        },
      },
    },
  },
];
