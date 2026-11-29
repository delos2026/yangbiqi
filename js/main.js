/* main.js — 全局状态机、单一 rAF 主循环、DPR 适配与全局控制（附录 D-6） */
(function (g) {
  'use strict';
  var YB = g.YB, U = YB.util, A = YB.audio, S = YB.scenes, D = YB.data;
  var $ = U.$;
  var cv = $('cv'), ctx = cv.getContext('2d');
  var ORDER = ['boot', 's1', 's2', 's3', 's4', 'end'];
  var seedParam = new URLSearchParams(g.location.search).get('seed');
  var fixedSeed = (seedParam !== null && /^\d+$/.test(seedParam))
    ? (parseInt(seedParam, 10) >>> 0) : null;

  var app = YB.app = {
    ctx: ctx, w: 0, h: 0, dpr: 1, state: 'boot', fixedSeed: fixedSeed,
    reduced: !!(g.matchMedia && g.matchMedia('(prefers-reduced-motion: reduce)').matches),
    introDone: false,
    go: go,
    toast: toast
  };

  function fit() {
    var r = cv.getBoundingClientRect();
    var dpr = Math.min(g.devicePixelRatio || 1, 2);
    cv.width = Math.round(r.width * dpr);
    cv.height = Math.round(r.height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    app.w = r.width; app.h = r.height; app.dpr = dpr;
    S.invalidate();
    if (app.state === 's3' && S.s3.cur) {
      S.s3.cur.x = U.clamp(S.s3.cur.x, 0, app.w);
      S.s3.cur.y = U.clamp(S.s3.cur.y, 0, app.h);
    }
  }

  function go(next) {
    if (!S[next] || app.state === next) return;
    var wasEnd = app.state === 'end';
    var old = S[app.state];
    if (old && old.exit) old.exit();
    // 焦点回到 body：空格 / 回车统一交给当前场景的 action()，
    // 避免误触发顶栏按钮（s2 会自行把焦点交给滑条）。
    try {
      if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    } catch (e) {}
    app.state = next;
    document.body.dataset.scene = next;
    // 尾声画布缩为左半屏，CSS 生效后重算 DPR 与场景坐标
    if ((next === 'end') !== wasEnd) fit();
    $('chapter').textContent = D.CHAPTERS[next] || '';
    A.playClick();
    A.say(D.VOICE_HINTS[next]);
    if (S[next].enter) S[next].enter();
  }

  function skip() {
    var i = ORDER.indexOf(app.state);
    if (i >= 0 && i < ORDER.length - 1) go(ORDER[i + 1]);
  }

  function toggleMute() {
    var m = !A.isMuted();
    A.setMuted(m);
    $('btn-mute').textContent = m ? '取消静音 M' : '静音 M';
    toast(m ? '已静音' : '已恢复声音');
  }

  var toastTimer = null;
  function toast(msg) {
    var el = $('toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('show'); }, 2200);
  }

  function onKey(e) {
    var tag = e.target && e.target.tagName;
    var k = e.key;
    if (k === 'm' || k === 'M') { toggleMute(); return; }
    // 介绍遮罩未关闭时，屏蔽 R/S 与场景主动作（按钮自身会处理回车/空格）
    if (!app.introDone) {
      if (k === 'r' || k === 'R' || k === 's' || k === 'S' ||
          ((k === ' ' || k === 'Enter') && tag !== 'BUTTON')) e.preventDefault();
      return;
    }
    if (k === 'r' || k === 'R') { go('boot'); return; }
    if (k === 's' || k === 'S') { skip(); return; }
    if ((k === ' ' || k === 'Enter') && tag !== 'INPUT' && tag !== 'BUTTON' && tag !== 'TEXTAREA') {
      e.preventDefault();
      var sc = S[app.state];
      if (sc && sc.action) sc.action();
    }
  }

  var last = 0;
  function frame(now) {
    var dt = last ? Math.min((now - last) / 1000, .05) : 0;
    last = now;
    var sc = S[app.state];
    if (sc && sc.tick) sc.tick(dt);
    requestAnimationFrame(frame);
  }

  function init() {
    fit();
    document.body.dataset.scene = 'boot';
    $('chapter').textContent = D.CHAPTERS.boot;
    S.boot.enter();

    // 序章语音由「开始介绍」按钮触发：借用户手势满足浏览器自动播放策略；
    // 其余各幕仍由 go() 播报。
    $('btn-intro').addEventListener('click', function () {
      if (app.introDone) return;
      app.introDone = true;
      A.unlock();
      var gate = $('intro-gate');
      gate.classList.add('gone');
      setTimeout(function () { gate.setAttribute('hidden', ''); }, 600);
      A.say(D.VOICE_HINTS.boot);
      $('btn-intro').blur();
      $('btn-start').focus();
    });

    g.addEventListener('resize', fit);
    g.addEventListener('keydown', onKey);
    g.addEventListener('pointerdown', function () { A.unlock(); }, { once: true });
    g.addEventListener('keydown', function () { A.unlock(); }, { once: true });

    $('btn-start').addEventListener('click', function () { go('s1'); });
    $('btn-skip').addEventListener('click', skip);
    $('btn-mute').addEventListener('click', toggleMute);
    $('btn-replay').addEventListener('click', function () { go('boot'); });

    requestAnimationFrame(frame);
  }

  init();
})(window);
