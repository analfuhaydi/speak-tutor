import { EndSensitivity, GoogleGenAI, Modality } from "@google/genai";
import { NextResponse } from "next/server";
import {
  buildTutorSystemInstruction,
  GEMINI_LIVE_MODEL,
  isPracticeScenarioId,
  TUTOR_TOOL_DECLARATIONS,
} from "@/lib/tutor-config";
import type { PracticeScenarioId } from "@/lib/types";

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

  let scenario: PracticeScenarioId = "pitch";
  try {
    const body = (await request.json()) as { scenario?: unknown };
    if (isPracticeScenarioId(body?.scenario)) {
      scenario = body.scenario;
    }
  } catch {
    // Empty or non-JSON body defaults to pitch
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
            realtimeInputConfig: {
              automaticActivityDetection: {
                endOfSpeechSensitivity: EndSensitivity.END_SENSITIVITY_LOW,
                silenceDurationMs: 1200,
              },
            },
            systemInstruction: {
              parts: [{ text: buildTutorSystemInstruction(scenario) }],
            },
            tools: [
              {
                functionDeclarations: TUTOR_TOOL_DECLARATIONS,
              },
            ],
            inputAudioTranscription: {},
            outputAudioTranscription: {},
            contextWindowCompression: {
              slidingWindow: {},
            },
          },
        },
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
          "Could not start a Gemini 4 Live session. Please verify your GEMINI_API_KEY and Live API access.",
      },
      {
        status: 500,
        headers: { "Cache-Control": "no-store" },
      }
    );
  }
}
