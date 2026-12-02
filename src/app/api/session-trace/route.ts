import { NextResponse } from "next/server";
import type { SessionTrace } from "@/lib/types";

export async function POST(request: Request) {
  try {
    const trace = (await request.json()) as Partial<SessionTrace>;

    if (!trace || !trace.sessionId || !Array.isArray(trace.events)) {
      return NextResponse.json(
        { ok: false, error: "Invalid trace payload" },
        { status: 400 }
      );
    }

    // Structured log visible in Vercel Function Logs for debugging call issues
    console.log(
      "[SPEAK_TUTOR_TRACE]",
      JSON.stringify({
        sessionId: trace.sessionId,
        model: trace.model,
        outcome: trace.outcome,
        startedAt: trace.startedAt,
        endedAt: trace.endedAt,
        durationMs: trace.durationMs,
        userAgent: trace.userAgent,
        metrics: trace.metrics,
        eventCount: trace.events.length,
        events: trace.events.slice(-200),
      })
    );

    return NextResponse.json(
      { ok: true },
      { status: 200, headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    console.error("[SPEAK_TUTOR_TRACE_ERROR]", err);
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
