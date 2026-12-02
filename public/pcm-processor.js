/**
 * AudioWorkletProcessor for capturing microphone audio and downsampling
 * to 16 kHz, 16-bit mono PCM for Gemini 3.8 Live API.
 */
class PcmCaptureProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this._targetSampleRate = 16000;
    this._buffer = [];
    // Send ~100ms chunks (1600 samples at 16 kHz)
    this._chunkSize = 1600;
  }

  process(inputs) {
    const input = inputs[0];
    if (!input || !input[0] || input[0].length === 0) {
      return true;
    }

    const channelData = input[0];
    const ratio = sampleRate / this._targetSampleRate;

    // Simple linear-interpolation downsample to 16 kHz
    const outLength = Math.floor(channelData.length / ratio);
    let rmsSum = 0;

    for (let i = 0; i < outLength; i++) {
      const srcIndex = i * ratio;
      const idx0 = Math.floor(srcIndex);
      const idx1 = Math.min(idx0 + 1, channelData.length - 1);
      const frac = srcIndex - idx0;
      const sample = channelData[idx0] * (1 - frac) + channelData[idx1] * frac;
      const clamped = Math.max(-1, Math.min(1, sample));
      rmsSum += clamped * clamped;
      // Convert float32 [-1, 1] to int16 [-32768, 32767]
      this._buffer.push(clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff);
    }

    if (this._buffer.length >= this._chunkSize) {
      const chunk = new Int16Array(this._buffer.splice(0, this._chunkSize));
      const rms = outLength > 0 ? Math.sqrt(rmsSum / outLength) : 0;
      this.port.postMessage(
        { pcm: chunk.buffer, level: Math.min(1, rms * 4.5) },
        [chunk.buffer]
      );
    }

    return true;
  }
}

registerProcessor("pcm-capture-processor", PcmCaptureProcessor);
