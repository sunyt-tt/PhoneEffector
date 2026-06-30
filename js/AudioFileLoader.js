/**
 * 抽象音频文件加载器
 * 负责从 File 对象解码为 AudioBuffer
 */
class AudioFileLoader {
  /**
   * @param {AudioContext} audioContext
   */
  constructor(audioContext) {
    this.audioContext = audioContext;
    this.buffer = null;
    this.fileName = "";
  }

  /**
   * @param {File} file
   * @returns {Promise<AudioBuffer>}
   */
  async loadFromFile(file) {
    if (!file) {
      throw new Error("未选择文件");
    }

    const arrayBuffer = await file.arrayBuffer();
    const audioBuffer = await this.audioContext.decodeAudioData(arrayBuffer);

    this.buffer = audioBuffer;
    this.fileName = file.name.replace(/\.[^.]+$/, "") || "audio";

    return audioBuffer;
  }

  getBuffer() {
    return this.buffer;
  }

  getFileName() {
    return this.fileName;
  }

  getDuration() {
    return this.buffer ? this.buffer.duration : 0;
  }

  clear() {
    this.buffer = null;
    this.fileName = "";
  }
}
