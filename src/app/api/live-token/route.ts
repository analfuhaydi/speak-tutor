import { GoogleGenAI, Modality } from "@google/genai";
import { NextResponse } from "next/server";
import {
  buildTutorSystemInstruction,
  GEMINI_LIVE_MODEL,
  TUTOR_TOOL_DECLARATIONS,
} from "@/lib/tutor-config";
import type { CoachingIntensity, ScenarioId } from "@/lib/types";

const VALID_SCENARIOS = new Set<ScenarioId>([
  "free_talk",
  "job_interview",
  "everyday",
  "work_meeting",
]);

const VALID_INTENSITIES = new Set<CoachingIntensity>(["gentle", "active"]);

export async function POST(request: Request) {
  const apiKey = process.env.GEMINI_API_KEY?.trim();

  if (!apiKey) {
    return NextResponse.json(
      {
        configured: false,
        error: "GEMINI_API_KEY is not configured on the server.",
      },
      {
        status: 503,
        headers: { "Cache-Control": "no-store" },
      }
    );
  }

  let scenario: ScenarioId = "free_talk";
  let intensity: CoachingIntensity = "gentle";

  try {
    const body = (await request.json()) as {
      scenario?: string;
      intensity?: string;
    };
    if (body.scenario && VALID_SCENARIOS.has(body.scenario as ScenarioId)) {
      scenario = body.scenario as ScenarioId;
    }
    if (
      body.intensity &&
      VALID_INTENSITIES.has(body.intensity as CoachingIntensity)
    ) {
      intensity = body.intensity as CoachingIntensity;
    }
  } catch {
    // Use defaults if body is empty or malformed
  }

  try {
    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: { apiVersion: "v1alpha" },
    });

    const now = Date.now();
    const expireTime = new Date(now + 30 * 60 * 1000).toISOString();
    const newSessionExpireTime = new Date(now + 2 * 60 * 1000).toISOString();

    const token = await ai.authTokens.create({
      config: {
        uses: 1,
        expireTime,
        newSessionExpireTime,
        liveConnectConstraints: {
          model: GEMINI_LIVE_MODEL,
          config: {
            responseModalities: [Modality.AUDIO],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: {
                  voiceName: "Aoede",
                },
              },
            },
            systemInstruction: {
              parts: [
                { text: buildTutorSystemInstruction(scenario, intensity) },
              ],
            },
            tools: [
              {
                functionDeclarations: TUTOR_TOOL_DECLARATIONS,
              },
            ],
            inputAudioTranscription: {},
            outputAudioTranscription: {},
          },
        },
        httpOptions: { apiVersion: "v1alpha" },
      },
    });

    if (!token.name) {
      throw new Error("Gemini API did not return an ephemeral token.");
    }

    return NextResponse.json(
      {
        configured: true,
        token: token.name,
        model: GEMINI_LIVE_MODEL,
        expiresAt: expireTime,
      },
      {
        status: 200,
        headers: { "Cache-Control": "no-store" },
      }
    );
  } catch (err) {
    console.error("Failed to create Gemini Live ephemeral token:", err);
    return NextResponse.json(
      {
        configured: true,
        error:
          "Could not start a Gemini 3.8 Live session. Please verify your GEMINI_API_KEY and Live API access.",
      },
      {
        status: 500,
        headers: { "Cache-Control": "no-store" },
      }
    );
  }
}
