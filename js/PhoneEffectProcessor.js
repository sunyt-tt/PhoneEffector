/**
 * 电话音效果处理器 — 多频段 EQ + 失真
 * EQ 参数照搬 Pro-Q3：
 *   Band 1: High-pass  ~500 Hz, 24 dB/oct
 *   Band 2: Bell       ~800 Hz, +3 dB, Q ≈ 1.5
 *   Band 3: Bell       ~1500 Hz, +6 dB, Q ≈ 1.2
 *   Band 4: Bell       ~2500 Hz, +3 dB, Q ≈ 1.8
 *   Band 5: Low-pass   ~3500 Hz, 24 dB/oct
 *
 * 节点链：input → HP×2 → Bell×3 → LP×2 → WaveShaper → Compressor → output
 */
class PhoneEffectProcessor {
  constructor(audioContext) {
    this.audioContext = audioContext;

    this.input = audioContext.createGain();
    this.output = audioContext.createGain();
    this.bypassGain = audioContext.createGain();
    this.effectGain = audioContext.createGain();

    // HP 500Hz — 24dB/oct
    this.hp1 = audioContext.createBiquadFilter();
    this.hp1.type = "highpass";
    this.hp1.frequency.value = 500;
    this.hp1.Q.value = 0.707;

    this.hp2 = audioContext.createBiquadFilter();
    this.hp2.type = "highpass";
    this.hp2.frequency.value = 500;
    this.hp2.Q.value = 0.707;

    // Bell 800Hz +3dB
    this.bell1 = audioContext.createBiquadFilter();
    this.bell1.type = "peaking";
    this.bell1.frequency.value = 800;
    this.bell1.gain.value = 3;
    this.bell1.Q.value = 1.5;

    // Bell 1500Hz +6dB
    this.bell2 = audioContext.createBiquadFilter();
    this.bell2.type = "peaking";
    this.bell2.frequency.value = 1500;
    this.bell2.gain.value = 6;
    this.bell2.Q.value = 1.2;

    // Bell 2500Hz +3dB
    this.bell3 = audioContext.createBiquadFilter();
    this.bell3.type = "peaking";
    this.bell3.frequency.value = 2500;
    this.bell3.gain.value = 3;
    this.bell3.Q.value = 1.8;

    // LP 3500Hz — 24dB/oct
    this.lp1 = audioContext.createBiquadFilter();
    this.lp1.type = "lowpass";
    this.lp1.frequency.value = 3500;
    this.lp1.Q.value = 0.707;

    this.lp2 = audioContext.createBiquadFilter();
    this.lp2.type = "lowpass";
    this.lp2.frequency.value = 3500;
    this.lp2.Q.value = 0.707;

    // WaveShaper distortion
    this.distortion = audioContext.createWaveShaper();
    this.distortion.oversample = "4x";

    // Compressor
    this.compressor = audioContext.createDynamicsCompressor();
    this.compressor.threshold.value = -24;
    this.compressor.knee.value = 12;
    this.compressor.ratio.value = 8;
    this.compressor.attack.value = 0.003;
    this.compressor.release.value = 0.15;

    // Effect chain
    this.hp1.connect(this.hp2);
    this.hp2.connect(this.bell1);
    this.bell1.connect(this.bell2);
    this.bell2.connect(this.bell3);
    this.bell3.connect(this.lp1);
    this.lp1.connect(this.lp2);
    this.lp2.connect(this.distortion);
    this.distortion.connect(this.compressor);
    this.compressor.connect(this.effectGain);
    this.effectGain.connect(this.output);

    // Bypass path
    this.input.connect(this.hp1);
    this.input.connect(this.bypassGain);
    this.bypassGain.connect(this.output);

    // AnalyserNode for visualization
    this.analyser = audioContext.createAnalyser();
    this.analyser.fftSize = 2048;
    this.analyser.smoothingTimeConstant = 0.8;

    this.setParams({ distortion: 25, enabled: true });
  }

  setParams(params) {
    if (params.distortion !== undefined) {
      this.distortion.curve = PhoneEffectProcessor.makeDistortionCurve(params.distortion);
    }
    if (params.enabled !== undefined) {
      var now = this.audioContext.currentTime;
      if (params.enabled) {
        this.bypassGain.gain.setValueAtTime(0, now);
        this.effectGain.gain.setValueAtTime(1, now);
      } else {
        this.bypassGain.gain.setValueAtTime(1, now);
        this.effectGain.gain.setValueAtTime(0, now);
      }
    }
  }

  connect(destination) {
    this.output.connect(this.analyser);
    this.analyser.connect(destination);
  }

  disconnect() {
    try { this.analyser.disconnect(); } catch (e) {}
    try { this.output.disconnect(); } catch (e) {}
  }

  getInput() {
    return this.input;
  }

  getAnalyser() {
    return this.analyser;
  }

  static makeDistortionCurve(amount) {
    var k = amount;
    var numSamples = 44100;
    var curve = new Float32Array(numSamples);
    var deg = Math.PI / 180;

    for (var i = 0; i < numSamples; i++) {
      var x = (i * 2) / numSamples - 1;
      if (k === 0) {
        curve[i] = x;
      } else {
        curve[i] = ((3 + k) * x * 20 * deg) / (Math.PI + k * Math.abs(x));
      }
    }
    return curve;
  }
}
