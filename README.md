# Speak Tutor

A calm, real-time English speaking tutor powered by **Gemini 3.8 Live** (`gemini-3.8-live`), built with Next.js for Saudi learners who already understand English and want a low-pressure space to speak it fluently.

## Features
- **Real-time Voice Coaching (`gemini-3.8-live`)**: Low-latency 16 kHz PCM capture + 24 kHz PCM playback with polite barge-in and seamless Arabic ↔ English code-switching.
- **Interactive Gen-UI Coaching Rail**: Non-blocking function calls surface quiet visual cards without interrupting your speaking flow:
  - **Grammar Correction Diff** (with collapsible Arabic explanation and "Try saying it" practice trigger)
  - **Natural Phrasing Upgrade** (with live Casual / Work register switcher)
  - **Arabic-to-English Rescue** (when you pause or drop a Saudi/Arabic word)
  - **Pronunciation Tips** (e.g., `/p/` vs `/b/` clarity and word stress)
- **Interactive Preview Mode**: Explore the full coaching UI before adding an API key.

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
