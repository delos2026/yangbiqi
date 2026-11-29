/* audio.js — 单例 AudioContext、程序化音效、吹气特征评分模型（附录 D-2）
   模型权重内置、只做推理；麦克风流在离开第一幕后立即关闭。 */
(function (g) {
  'use strict';
  var YB = g.YB = g.YB || {};
  var D = YB.data;
  var actx = null, muted = false;

  function ac() {
    if (!actx) {
      var Ctor = g.AudioContext || g.webkitAudioContext;
      if (!Ctor) return null;
      actx = new Ctor();
    }
    if (actx.state === 'suspended') actx.resume();
    return actx;
  }

  function tone(freq, dur, opts) {
    if (muted) return;
    opts = opts || {};
    var c = ac(); if (!c) return;
    var t = c.currentTime + (opts.at || 0);
    var osc = c.createOscillator(), gn = c.createGain();
    osc.type = opts.type || 'sine';
    osc.frequency.setValueAtTime(freq, t);
    gn.gain.setValueAtTime(0.0001, t);
    gn.gain.exponentialRampToValueAtTime(opts.vol || 0.2, t + 0.01);
    gn.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gn); gn.connect(c.destination);
    osc.start(t); osc.stop(t + dur + 0.02);
  }

  /* 程序化风声：白噪声 + 低通，不引用任何音频文件 */
  function whoosh(dur) {
    if (muted) return;
    var c = ac(); if (!c) return;
    var len = Math.floor(c.sampleRate * dur);
    var buf = c.createBuffer(1, len, c.sampleRate);
    var ch = buf.getChannelData(0);
    for (var i = 0; i < len; i++) ch[i] = (Math.random() * 2 - 1) * (1 - i / len);
    var src = c.createBufferSource(); src.buffer = buf;
    var lp = c.createBiquadFilter(); lp.type = 'lowpass';
    lp.frequency.setValueAtTime(380, c.currentTime);
    lp.frequency.exponentialRampToValueAtTime(1400, c.currentTime + dur);
    var gn = c.createGain();
    gn.gain.setValueAtTime(0.0001, c.currentTime);
    gn.gain.exponentialRampToValueAtTime(0.16, c.currentTime + 0.08);
    gn.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + dur);
    src.connect(lp); lp.connect(gn); gn.connect(c.destination);
    src.start(); src.stop(c.currentTime + dur);
  }

  function playScan() { tone(880, .10); tone(1320, .15, { at: .10 }); }
  function playForest() {
    [523.25, 587.33, 659.25, 783.99, 880, 1046.5].forEach(function (f, i) {
      tone(f, .4, { type: 'triangle', vol: .18, at: i * .08 });
    });
  }
  function playClick() { tone(660, .06, { type: 'triangle', vol: .10 }); }
  function playTick() { tone(1046, .04, { vol: .05 }); }

  /* 开场语音提示：优先播放 edge-tts 预生成的本地 MP3（assets/voice/<幕>.mp3），
     文件缺失 / 解码失败时回落到 Web Speech API 本地合成。两者均不联网、不采集数据。
     每次播报先停掉上一条，快速跳幕时不会排队叠加。 */
  var voiceEl = null, voiceToken = 0;

  function fallbackSpeak(text) {
    var synth = g.speechSynthesis;
    if (!synth || !g.SpeechSynthesisUtterance) return;
    try {
      synth.cancel();
      var u = new g.SpeechSynthesisUtterance(text);
      u.lang = 'zh-CN'; u.rate = .95; u.pitch = 1; u.volume = 1;
      synth.speak(u);
    } catch (e) {}
  }

  function stopVoice() {
    if (voiceEl) { try { voiceEl.pause(); voiceEl.currentTime = 0; } catch (e) {} }
    if (g.speechSynthesis) { try { g.speechSynthesis.cancel(); } catch (e) {} }
  }

  function voiceFile(text) {
    var hints = D.VOICE_HINTS || {}, files = D.VOICE_FILES || {};
    for (var k in hints) {
      if (Object.prototype.hasOwnProperty.call(hints, k) && hints[k] === text) {
        return files[k] || null;
      }
    }
    return null;
  }

  function say(text) {
    if (muted || !text) return;
    stopVoice();
    var file = voiceFile(text);
    if (!file) { fallbackSpeak(text); return; }
    var token = ++voiceToken;
    try {
      if (!voiceEl) { voiceEl = new g.Audio(); voiceEl.preload = 'auto'; }
      voiceEl.onerror = function () { if (token === voiceToken) fallbackSpeak(text); };
      voiceEl.src = file;
      voiceEl.load();
      // play() 被浏览器自动播放策略拒绝时静默处理，行为与原先一致
      var p = voiceEl.play();
      if (p && p.catch) p.catch(function () {});
    } catch (e) {
      fallbackSpeak(text);
    }
  }

  /* 吹气识别：3 特征 → 逻辑回归评分 → 持续 180ms 判定。
     由 main.js 的单一 rAF 循环调用 sample(dt)，本模块不开新循环。 */
  function createBlowDetector(onUnavailable) {
    var analyser = null, stream = null, freq = null, wave = null;
    var ok = false, hot = 0, fired = false, disposed = false;
    var w = D.BLOW_W;
    var out = { score: -1, level: 0, confidence: 0, features: [0, 0, 0] };

    var md = navigator.mediaDevices;
    if (!md || !md.getUserMedia || !g.isSecureContext) {
      onUnavailable('当前环境不提供麦克风（或尚未授权），已启用点击 / 空格');
    } else {
      md.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
        video: false
      }).then(function (s) {
        if (disposed) { s.getTracks().forEach(function (t) { t.stop(); }); return; }
        var c = ac(); if (!c) { onUnavailable('浏览器不支持 Web Audio，已启用点击 / 空格'); return; }
        var an = c.createAnalyser();
        an.fftSize = 1024; an.smoothingTimeConstant = .6;
        c.createMediaStreamSource(s).connect(an);
        stream = s; analyser = an;
        freq = new Uint8Array(an.frequencyBinCount);
        wave = new Uint8Array(an.fftSize);
        ok = true;
      }).catch(function (err) {
        onUnavailable('麦克风不可用：' + (err && err.name ? err.name : '未知原因') + '，已启用点击 / 空格');
      });
    }

    return {
      get ready() { return ok; },
      get fired() { return fired; },
      sample: function (dt) {
        if (!ok || fired) return out;
        analyser.getByteFrequencyData(freq);
        analyser.getByteTimeDomainData(wave);
        var total = 0, low = 0, logSum = 0, sq = 0;
        var n = freq.length;
        for (var i = 0; i < n; i++) {
          var v = freq[i] / 255;
          total += v; logSum += Math.log(v + 1e-4);
          if (i < n * .12) low += v;
        }
        for (var j = 0; j < wave.length; j++) {
          var s = (wave[j] - 128) / 128; sq += s * s;
        }
        var flatness = Math.min(1, Math.exp(logSum / n) / (total / n + 1e-4));
        var rms = Math.sqrt(sq / wave.length);
        var f = [low / (total + 1e-4), flatness, Math.min(1, rms * 4)];
        var z = w[0] * f[0] + w[1] * f[1] + w[2] * f[2] + w[3];
        out.score = z; out.level = rms; out.features = f;
        out.confidence = 1 / (1 + Math.exp(-z));
        hot = z > 0 ? hot + dt * 1000 : Math.max(0, hot - dt * 1000);
        if (hot > 180) fired = true;
        return out;
      },
      dispose: function () {
        disposed = true; fired = true;
        if (stream) stream.getTracks().forEach(function (t) { t.stop(); });
        stream = null; analyser = null; ok = false;
      }
    };
  }

  YB.audio = {
    unlock: function () { ac(); },
    tone: tone,
    whoosh: whoosh,
    playScan: playScan,
    playForest: playForest,
    playClick: playClick,
    playTick: playTick,
    say: say,
    createBlowDetector: createBlowDetector,
    setMuted: function (v) {
      muted = !!v;
      if (muted) stopVoice();
    },
    isMuted: function () { return muted; }
  };
})(window);
