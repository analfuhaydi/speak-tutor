/**
 * AudioWorkletProcessor for capturing microphone audio and downsampling
 * to 16 kHz, 16-bit mono PCM for Gemini 4 Live API.
 * Emits 40ms chunks (640 samples) using a fixed Int16Array buffer to avoid GC jitter.
 */
class PcmCaptureProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this._targetSampleRate = 16000;
    this._chunkSize = 640;
    this._buffer = new Int16Array(this._chunkSize);
    this._offset = 0;
    this._rmsSum = 0;
  }

  process(inputs) {
    const input = inputs[0];
    if (!input || !input[0] || input[0].length === 0) {
      return true;
    }

    const channelData = input[0];
    const ratio = sampleRate / this._targetSampleRate;
    const outLength = Math.floor(channelData.length / ratio);

    for (let i = 0; i < outLength; i++) {
      const srcIndex = i * ratio;
      const idx0 = Math.floor(srcIndex);
      const idx1 = Math.min(idx0 + 1, channelData.length - 1);
      const frac = srcIndex - idx0;
      const sample = channelData[idx0] * (1 - frac) + channelData[idx1] * frac;
      const clamped = Math.max(-1, Math.min(1, sample));

      this._rmsSum += clamped * clamped;
      this._buffer[this._offset++] =
        clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff;

      if (this._offset >= this._chunkSize) {
        const chunk = this._buffer;
        const rms = Math.sqrt(this._rmsSum / this._chunkSize);
        this._buffer = new Int16Array(this._chunkSize);
        this._offset = 0;
        this._rmsSum = 0;

        this.port.postMessage(
          { pcm: chunk.buffer, level: Math.min(1, rms * 4.5) },
          [chunk.buffer]
        );
      }
    }

    return true;
  }
}

registerProcessor("pcm-capture-processor", PcmCaptureProcessor);
