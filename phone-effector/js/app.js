(function () {
  var engine = new AudioEngine();
  var visualizer = new Visualizer(document.getElementById("spectrumCanvas"));

  var phone = document.getElementById("phone");
  var handset = document.getElementById("handset");
  var dialCenter = document.getElementById("dialCenter");
  var dialContent = document.getElementById("dialContent");
  var dialText = document.getElementById("dialText");
  var fileInput = document.getElementById("fileInput");
  var downloadBtn = document.getElementById("downloadBtn");
  var effectEnabled = document.getElementById("effectEnabled");
  var distortionSlider = document.getElementById("distortion");
  var distortionValue = document.getElementById("distortionValue");
  var statusText = document.getElementById("statusText");

  var State = { EMPTY: 0, LOADED: 1, PLAYING: 2 };
  var currentState = State.EMPTY;
  var loadedFileName = "";

  function setState(newState) {
    currentState = newState;
    phone.classList.toggle("phone--playing", newState === State.PLAYING);

    if (newState === State.EMPTY) {
      dialContent.style.opacity = "";
      dialContent.style.pointerEvents = "";
      dialText.innerHTML = "点击导入音频<br>或拖拽文件到此处";
      downloadBtn.disabled = true;
    } else if (newState === State.LOADED) {
      dialContent.style.opacity = "";
      dialContent.style.pointerEvents = "";
      dialText.innerHTML = escapeHtml(loadedFileName) + "<br><em>拿起听筒试听</em>";
      downloadBtn.disabled = false;
    } else if (newState === State.PLAYING) {
      downloadBtn.disabled = false;
    }
  }

  function escapeHtml(str) {
    var div = document.createElement("div");
    div.textContent = str;
    return div.innerHTML;
  }

  function getEffectParams() {
    return {
      distortion: Number(distortionSlider.value),
      enabled: effectEnabled.checked
    };
  }

  function applyEffectParams() {
    engine.setEffectParams(getEffectParams());
    distortionValue.textContent = distortionSlider.value + "%";
  }

  function setStatus(msg) {
    statusText.textContent = msg;
  }

  async function handleFile(file) {
    if (!file || !file.type.startsWith("audio/")) {
      setStatus("请选择有效的音频文件");
      return;
    }

    setStatus("正在解码…");

    try {
      await engine.loadFile(file);
      loadedFileName = file.name;
      visualizer.setAnalyser(engine.getAnalyser());
      applyEffectParams();
      setState(State.LOADED);
      setStatus("音频已加载 · 点击听筒播放");
    } catch (err) {
      console.error(err);
      setStatus("解码失败：" + (err.message || "未知错误"));
    }
  }

  async function play() {
    try {
      await engine.play();
      visualizer.start();
      setState(State.PLAYING);
      setStatus(effectEnabled.checked ? "正在播放（电话音）" : "正在播放（原声）");
    } catch (err) {
      setStatus("播放失败：" + err.message);
    }
  }

  function stop() {
    engine.stop();
    visualizer.stop();
    setState(State.LOADED);
    setStatus("已挂断 · 再次拿起听筒可重新试听");
  }

  // --- Events ---

  dialCenter.addEventListener("click", function () {
    if (currentState !== State.PLAYING) {
      fileInput.click();
    }
  });

  fileInput.addEventListener("change", function () {
    if (fileInput.files[0]) {
      handleFile(fileInput.files[0]);
    }
  });

  dialCenter.addEventListener("dragover", function (e) {
    e.preventDefault();
  });

  dialCenter.addEventListener("drop", function (e) {
    e.preventDefault();
    if (e.dataTransfer.files[0]) {
      handleFile(e.dataTransfer.files[0]);
    }
  });

  handset.addEventListener("click", function () {
    if (currentState === State.EMPTY) {
      setStatus("请先导入音频");
      return;
    }
    if (currentState === State.PLAYING) {
      stop();
    } else {
      play();
    }
  });

  distortionSlider.addEventListener("input", applyEffectParams);
  effectEnabled.addEventListener("change", applyEffectParams);

  downloadBtn.addEventListener("click", async function () {
    if (currentState === State.EMPTY) return;

    setStatus("正在渲染 WAV…");
    downloadBtn.disabled = true;

    try {
      var blob = await engine.renderToWav(getEffectParams());
      var baseName = engine.loader.getFileName() || "audio";
      var suffix = effectEnabled.checked ? "_phone" : "_processed";
      var url = URL.createObjectURL(blob);
      var link = document.createElement("a");
      link.href = url;
      link.download = baseName + suffix + ".wav";
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      setStatus("下载已开始：" + baseName + suffix + ".wav");
    } catch (err) {
      console.error(err);
      setStatus("导出失败：" + (err.message || "未知错误"));
    } finally {
      downloadBtn.disabled = false;
    }
  });

  engine.onEnded = function () {
    visualizer.stop();
    setState(State.LOADED);
    setStatus("播放结束 · 拿起听筒可重听");
  };

  applyEffectParams();
})();
