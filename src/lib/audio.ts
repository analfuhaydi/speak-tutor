/**
 * Browser audio utilities for Gemini 4 Live API:
 * - PcmRecorder: captures microphone at 16 kHz, 16-bit mono PCM via AudioWorklet.
 * - PcmPlayer: plays incoming 24 kHz, 16-bit mono PCM chunks smoothly with barge-in support.
 */

export function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

export function base64ToInt16Array(base64: string): Int16Array {
  const binary = atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Int16Array(bytes.buffer);
}

export class PcmRecorder {
  private stream: MediaStream | null = null;
  private context: AudioContext | null = null;
  private source: MediaStreamAudioSourceNode | null = null;
  private worklet: AudioWorkletNode | null = null;
  private muted = false;

  async start(onChunk: (base64Pcm: string) => void): Promise<void> {
    this.stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        channelCount: 1,
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      },
    });

    this.context = new AudioContext();
    await this.context.audioWorklet.addModule("/pcm-processor.js");

    this.source = this.context.createMediaStreamSource(this.stream);
    this.worklet = new AudioWorkletNode(this.context, "pcm-capture-processor");

    this.worklet.port.onmessage = (
      event: MessageEvent<{ pcm: ArrayBuffer }>
    ) => {
      if (this.muted) return;
      onChunk(arrayBufferToBase64(event.data.pcm));
    };

    this.source.connect(this.worklet);
    const silentGain = this.context.createGain();
    silentGain.gain.value = 0;
    this.worklet.connect(silentGain);
    silentGain.connect(this.context.destination);
  }

  setMuted(muted: boolean) {
    this.muted = muted;
  }

  stop() {
    this.worklet?.disconnect();
    this.source?.disconnect();
    this.stream?.getTracks().forEach((track) => track.stop());
    if (this.context && this.context.state !== "closed") {
      void this.context.close();
    }
    this.worklet = null;
    this.source = null;
    this.stream = null;
    this.context = null;
  }
}

export class PcmPlayer {
  private context: AudioContext | null = null;
  private nextStartTime = 0;
  private activeSources = new Set<AudioBufferSourceNode>();
  private speaking = false;
  private onSpeakingChange?: (speaking: boolean) => void;
  private readonly sampleRate = 24000;

  constructor(onSpeakingChange?: (speaking: boolean) => void) {
    this.onSpeakingChange = onSpeakingChange;
  }

  private setSpeaking(next: boolean) {
    if (this.speaking === next) return;
    this.speaking = next;
    this.onSpeakingChange?.(next);
  }

  private createAudioContext(): AudioContext {
    try {
      return new AudioContext({ sampleRate: this.sampleRate });
    } catch {
      return new AudioContext();
    }
  }

  private ensureContext(): AudioContext {
    if (!this.context || this.context.state === "closed") {
      this.context = this.createAudioContext();
      this.nextStartTime = this.context.currentTime;
    }
    if (this.context.state === "suspended") {
      void this.context.resume();
    }
    return this.context;
  }

  /** Call synchronously inside a user gesture so Safari/iOS allows immediate playback. */
  unlock() {
    this.ensureContext();
  }

  enqueue(base64Pcm: string) {
    const ctx = this.ensureContext();
    const int16 = base64ToInt16Array(base64Pcm);
    if (int16.length === 0) return;

    const float32 = new Float32Array(int16.length);
    for (let i = 0; i < int16.length; i++) {
      float32[i] = int16[i] / 0x8000;
    }

    this.setSpeaking(true);

    const buffer = ctx.createBuffer(1, float32.length, this.sampleRate);
    buffer.getChannelData(0).set(float32);

    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(ctx.destination);

    const startAt = Math.max(ctx.currentTime + 0.02, this.nextStartTime);
    source.start(startAt);
    this.nextStartTime = startAt + buffer.duration;

    this.activeSources.add(source);
    source.onended = () => {
      this.activeSources.delete(source);
      if (this.activeSources.size === 0) {
        this.setSpeaking(false);
      }
    };
  }

  interrupt() {
    for (const src of this.activeSources) {
      try {
        src.stop();
      } catch {
        // Ignore already-stopped nodes
      }
    }
    this.activeSources.clear();
    if (this.context) {
      this.nextStartTime = this.context.currentTime;
    }
    this.setSpeaking(false);
  }

  close() {
    this.interrupt();
    if (this.context && this.context.state !== "closed") {
      void this.context.close();
    }
    this.context = null;
  }
}
