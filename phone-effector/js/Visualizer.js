/**
 * 极坐标放射频谱可视化
 * 在圆形 canvas 中绘制从中心向外辐射的频谱柱
 * 横轴（角度）对应对数频率 20Hz → Nyquist
 */
class Visualizer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.analyser = null;
    this.animationId = null;
    this.isRunning = false;
  }

  ensureSize() {
    var rect = this.canvas.getBoundingClientRect();
    var size = Math.round(Math.min(rect.width, rect.height));
    var dpr = window.devicePixelRatio || 1;

    if (this.canvas.width !== size * dpr) {
      this.canvas.width = size * dpr;
      this.canvas.height = size * dpr;
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    this.size = size;
  }

  setAnalyser(analyser) {
    this.analyser = analyser;
  }

  start() {
    if (this.isRunning) return;
    this.isRunning = true;
    this.draw();
  }

  stop() {
    this.isRunning = false;
    if (this.animationId) {
      cancelAnimationFrame(this.animationId);
      this.animationId = null;
    }
    this.clear();
  }

  clear() {
    if (this.size > 0) {
      this.ctx.clearRect(0, 0, this.size, this.size);
    }
  }

  draw() {
    if (!this.isRunning || !this.analyser) return;

    this.ensureSize();
    if (this.size > 0) {
      this.drawRadialSpectrum();
    }

    this.animationId = requestAnimationFrame(this.draw.bind(this));
  }

  drawRadialSpectrum() {
    var analyser = this.analyser;
    var bufferLength = analyser.frequencyBinCount;
    var dataArray = new Uint8Array(bufferLength);
    analyser.getByteFrequencyData(dataArray);

    var ctx = this.ctx;
    var size = this.size;
    var cx = size / 2;
    var cy = size / 2;
    var innerRadius = size * 0.12;
    var maxBarLength = size * 0.35;

    ctx.clearRect(0, 0, size, size);

    // Logarithmic frequency mapping
    var sampleRate = analyser.context.sampleRate;
    var nyquist = sampleRate / 2;
    var minFreq = 20;
    var maxFreq = nyquist;
    var logMin = Math.log10(minFreq);
    var logMax = Math.log10(maxFreq);

    var numBars = 120;
    var angleStep = (Math.PI * 2) / numBars;
    var barAngularWidth = angleStep * 0.7;

    for (var i = 0; i < numBars; i++) {
      // Map bar to frequency (log scale)
      var logFreq = logMin + (i / numBars) * (logMax - logMin);
      var freq = Math.pow(10, logFreq);
      var binIndex = Math.round((freq / nyquist) * bufferLength);
      if (binIndex >= bufferLength) binIndex = bufferLength - 1;

      // Average neighboring bins
      var sum = 0;
      var count = 0;
      var spread = Math.max(1, Math.floor(binIndex * 0.05));
      for (var j = Math.max(0, binIndex - spread); j <= Math.min(bufferLength - 1, binIndex + spread); j++) {
        sum += dataArray[j];
        count++;
      }
      var value = sum / count;
      var normalizedValue = value / 255;

      // Bar geometry
      var angle = -Math.PI / 2 + i * angleStep;
      var barLength = normalizedValue * maxBarLength;

      if (barLength < 1) barLength = 1;

      var x1 = cx + Math.cos(angle) * innerRadius;
      var y1 = cy + Math.sin(angle) * innerRadius;
      var x2 = cx + Math.cos(angle) * (innerRadius + barLength);
      var y2 = cy + Math.sin(angle) * (innerRadius + barLength);

      // Color: green → yellow → red based on intensity
      var hue = 120 - normalizedValue * 120;
      var lightness = 45 + normalizedValue * 15;
      ctx.strokeStyle = "hsl(" + hue + ", 85%, " + lightness + "%)";
      ctx.lineWidth = Math.max(2, (barAngularWidth * innerRadius));
      ctx.lineCap = "round";

      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    }

    // Inner circle glow
    var glowGradient = ctx.createRadialGradient(cx, cy, 0, cx, cy, innerRadius);
    glowGradient.addColorStop(0, "rgba(245, 158, 11, 0.15)");
    glowGradient.addColorStop(1, "rgba(245, 158, 11, 0)");
    ctx.fillStyle = glowGradient;
    ctx.beginPath();
    ctx.arc(cx, cy, innerRadius, 0, Math.PI * 2);
    ctx.fill();
  }
}
