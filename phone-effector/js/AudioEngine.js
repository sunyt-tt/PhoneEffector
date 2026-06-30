/**
 * 音频引擎：管理实时播放与离线渲染导出
 */
class AudioEngine {
  constructor() {
    this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
    this.loader = new AudioFileLoader(this.audioContext);
    this.processor = new PhoneEffectProcessor(this.audioContext);

    this.source = null;
    this.isPlaying = false;
    this.startTime = 0;
    this.pauseOffset = 0;
    this.onTimeUpdate = null;
    this.onEnded = null;
    this.animationFrameId = null;
  }

  async loadFile(file) {
    this.stop();
    return this.loader.loadFromFile(file);
  }

  setEffectParams(params) {
    this.processor.setParams(params);
  }

  getAnalyser() {
    return this.processor.getAnalyser();
  }

  async ensureRunning() {
    if (this.audioContext.state === "suspended") {
      await this.audioContext.resume();
    }
  }

  async play(fromOffset = null) {
    await this.ensureRunning();

    const buffer = this.loader.getBuffer();
    if (!buffer) {
      throw new Error("没有可播放的音频");
    }

    this.stopSourceOnly();

    const offset = fromOffset !== null ? fromOffset : this.pauseOffset;
    this.source = this.audioContext.createBufferSource();
    this.source.buffer = buffer;
    this.source.connect(this.processor.getInput());
    this.processor.disconnect();
    this.processor.connect(this.audioContext.destination);

    this.source.onended = () => {
      if (this.isPlaying) {
        this.isPlaying = false;
        this.pauseOffset = 0;
        this.stopSourceOnly();
        if (this.onEnded) {
          this.onEnded();
        }
      }
    };

    this.source.start(0, offset);
    this.startTime = this.audioContext.currentTime - offset;
    this.isPlaying = true;
    this.startProgressLoop();
  }

  pause() {
    if (!this.isPlaying || !this.source) {
      return;
    }

    this.pauseOffset = this.audioContext.currentTime - this.startTime;
    this.isPlaying = false;
    this.stopSourceOnly();
    this.stopProgressLoop();

    if (this.onEnded) {
      this.onEnded();
    }
  }

  stop() {
    this.isPlaying = false;
    this.pauseOffset = 0;
    this.stopSourceOnly();
    this.stopProgressLoop();
    this.processor.disconnect();
  }

  stopSourceOnly() {
    if (this.source) {
      try {
        this.source.onended = null;
        this.source.stop();
      } catch (_) { /* already stopped */ }
      this.source.disconnect();
      this.source = null;
    }
  }

  getCurrentTime() {
    if (this.isPlaying) {
      return this.audioContext.currentTime - this.startTime;
    }
    return this.pauseOffset;
  }

  getDuration() {
    return this.loader.getDuration();
  }

  startProgressLoop() {
    this.stopProgressLoop();
    const tick = () => {
      if (this.onTimeUpdate && this.isPlaying) {
        this.onTimeUpdate(this.getCurrentTime(), this.getDuration());
      }
      if (this.isPlaying) {
        this.animationFrameId = requestAnimationFrame(tick);
      }
    };
    this.animationFrameId = requestAnimationFrame(tick);
  }

  stopProgressLoop() {
    if (this.animationFrameId) {
      cancelAnimationFrame(this.animationFrameId);
      this.animationFrameId = null;
    }
  }

  /**
   * 离线渲染并返回 WAV Blob
   */
  async renderToWav(params) {
    const buffer = this.loader.getBuffer();
    if (!buffer) {
      throw new Error("没有可导出的音频");
    }

    const offline = new OfflineAudioContext(
      buffer.numberOfChannels,
      buffer.length,
      buffer.sampleRate
    );

    const processor = new PhoneEffectProcessor(offline);
    processor.setParams(params);

    const source = offline.createBufferSource();
    source.buffer = buffer;
    source.connect(processor.getInput());
    processor.connect(offline.destination);
    source.start(0);

    const rendered = await offline.startRendering();
    return AudioEngine.audioBufferToWavBlob(rendered);
  }

  static audioBufferToWavBlob(audioBuffer) {
    const numChannels = audioBuffer.numberOfChannels;
    const sampleRate = audioBuffer.sampleRate;
    const bitDepth = 16;
    const bytesPerSample = bitDepth / 8;
    const blockAlign = numChannels * bytesPerSample;
    const dataLength = audioBuffer.length * blockAlign;
    const buffer = new ArrayBuffer(44 + dataLength);
    const view = new DataView(buffer);

    const writeString = (offset, str) => {
      for (let i = 0; i < str.length; i++) {
        view.setUint8(offset + i, str.charCodeAt(i));
      }
    };

    writeString(0, "RIFF");
    view.setUint32(4, 36 + dataLength, true);
    writeString(8, "WAVE");
    writeString(12, "fmt ");
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, numChannels, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * blockAlign, true);
    view.setUint16(32, blockAlign, true);
    view.setUint16(34, bitDepth, true);
    writeString(36, "data");
    view.setUint32(40, dataLength, true);

    let offset = 44;
    for (let i = 0; i < audioBuffer.length; i++) {
      for (let ch = 0; ch < numChannels; ch++) {
        let sample = audioBuffer.getChannelData(ch)[i];
        sample = Math.max(-1, Math.min(1, sample));
        view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
        offset += 2;
      }
    }

    return new Blob([buffer], { type: "audio/wav" });
  }
}
