# Speak Tutor

A calm, real-time English speaking tutor powered by **Gemini 4 Live** (`gemini-4-live`), built with Next.js for Saudi learners who already understand English and want a low-pressure space to speak it fluently.

## Features
- **Real-time Voice Coaching (`gemini-4-live`)**: Low-latency 40ms 16 kHz PCM capture + 24 kHz PCM playback with polite barge-in, sliding-window context compression for long sessions, and seamless Arabic ↔ English code-switching.
- **Ultra-Clean Gen-UI Cards**: Non-blocking function calls surface one focused phrase card at a time without interrupting your speaking flow:
  - **Grammar Correction Diff** (what you said → natural version)
  - **Natural Phrasing Upgrade** (with live Casual / Work register switcher)
  - **Arabic-to-English Rescue** (when you pause or drop a Saudi/Arabic word)
  - **Pronunciation Focus** (stress breakdown and short practice sentence)

## Deploy to Vercel

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fanalfuhaydi%2Fspeak-tutor&env=GEMINI_API_KEY&envDescription=Get%20a%20Gemini%20API%20key%20from%20Google%20AI%20Studio&envLink=https%3A%2F%2Faistudio.google.com%2Fapikey)

## Getting Started

1. Copy the environment template and add your Gemini API key from [Google AI Studio](https://aistudio.google.com/apikey):
   ```bash
   cp .env.example .env.local
   ```
   Set `GEMINI_API_KEY=your_key_here` in `.env.local`.

2. Install dependencies and run the development server:
   ```bash
   npm install
   npm run dev
   ```
