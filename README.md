# Speak Tutor

A voice-first executive communication coach powered by **Gemini 4 Live** (`gemini-4-live`) and Next.js.

## Features
- **Two-phase elevator pitch coaching:** Build your pitch across 3 beats (**Problem**, **Solution**, **Edge & Ask**), then deliver a live 30-second pitch to an investor persona.
- **Voice-first with focused phrase cards:** Real-time 16 kHz PCM capture and 24 kHz PCM playback with barge-in, plus one focused on-screen phrase upgrade card at a time.
- **Session recap:** Review and copy every upgraded phrase after your session.

## Getting Started

1. Set `GEMINI_API_KEY` from [Google AI Studio](https://aistudio.google.com/apikey) in `.env.local`:
   ```bash
   echo "GEMINI_API_KEY=your_key_here" > .env.local
   ```

2. Install dependencies and run the dev server:
   ```bash
   npm install
   npm run dev
   ```
