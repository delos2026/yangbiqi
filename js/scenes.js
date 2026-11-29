/* scenes.js — 四幕叙事的 Canvas 渲染与交互（附录 C / D）
   所有视觉由代码生成，无任何外部素材；模型推理链同步显示在 DOM 面板。 */
(function (g) {
  'use strict';
  var YB = g.YB, D = YB.data, U = YB.util, A = YB.audio;
  var $ = U.$;

  function view() { return { ctx: YB.app.ctx, w: YB.app.w, h: YB.app.h, dpr: YB.app.dpr }; }
  function frameStart(ctx, w, h, dpr) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.globalAlpha = 1;
  }

  /* ---------- 修正版叶片：5 浅裂、宽大于长、心形基部、灰白叶背、5 主脉（附录 C-1） ---------- */
  function drawMapleLeaf(ctx, x, y, size, angle, palette, alpha) {
    palette = palette || 'autumn';
    alpha = alpha === undefined ? 1 : alpha;
    var RIGHT = [
      [0, 30], [12, 32], [22, 26], [34, 22], [30, 12], [48, 2],
      [34, -6], [40, -30], [20, -22], [0, -44]
    ];
    var outline = RIGHT.concat(RIGHT.slice(1, -1).reverse().map(function (p) { return [-p[0], p[1]]; }));
    var C = {
      green:  ['#3F6B32', '#8FB84A', '#2E5226', '#D8E8B0'],
      silver: ['#9AA6A4', '#E4E9E7', '#6E7C79', '#FFFFFF'],
      autumn: ['#C8791B', '#FFC233', '#8A5312', '#FFE3A0']
    }[palette];

    ctx.save();
    ctx.translate(x, y); ctx.rotate(angle); ctx.scale(size / 100, size / 100);
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = '#7A5230'; ctx.lineWidth = 2.5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, 28); ctx.quadraticCurveTo(0, 40, 3, 52); ctx.stroke();

    var grd = ctx.createLinearGradient(-40, -44, 40, 34);
    grd.addColorStop(0, C[0]); grd.addColorStop(1, C[1]);
    ctx.beginPath(); ctx.moveTo(outline[0][0], outline[0][1]);
    for (var i = 1; i < outline.length; i++) {
      var p = outline[i], q = outline[i - 1];
      ctx.quadraticCurveTo(q[0], q[1], (q[0] + p[0]) / 2, (q[1] + p[1]) / 2);
    }
    ctx.closePath();
    ctx.fillStyle = grd; ctx.fill();
    ctx.lineWidth = 1.5; ctx.strokeStyle = C[2]; ctx.stroke();

    ctx.strokeStyle = C[3]; ctx.lineWidth = palette === 'silver' ? 2 : 1;
    [[0, -40], [38, -28], [46, 2], [-38, -28], [-46, 2]].forEach(function (v) {
      ctx.beginPath(); ctx.moveTo(0, 28);
      ctx.quadraticCurveTo(v[0] * .35, 4, v[0], v[1]); ctx.stroke();
    });
    if (palette === 'silver') {
      ctx.fillStyle = 'rgba(255,255,255,.35)';
      for (var k = 0; k < 26; k++) {
        var a = k * 2.399, r = 6 + (k % 7) * 5;
        ctx.fillRect(Math.cos(a) * r, Math.sin(a) * r * .8 + 2, 1.6, 1.6);
      }
    }
    ctx.restore();
  }

  /* ---------- 第一幕：水墨苍山 + 落叶漾濞槭（静态部分缓存到离屏） ---------- */
  var inks = {};
  function paintInk(ctx, w, h, palette) {
    var sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#1a2328'); sky.addColorStop(.55, '#333b3d'); sky.addColorStop(1, '#0a1013');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, w, h);

    var moon = ctx.createRadialGradient(w * .78, h * .18, 4, w * .78, h * .18, h * .34);
    moon.addColorStop(0, 'rgba(255,240,205,.20)'); moon.addColorStop(1, 'rgba(255,240,205,0)');
    ctx.fillStyle = moon; ctx.fillRect(0, 0, w, h);

    for (var L = 0; L < 3; L++) {
      var base = h * (.52 + L * .13);
      ctx.beginPath(); ctx.moveTo(0, h);
      ctx.lineTo(0, base);
      for (var x = 0; x <= w; x += 24) {
        var y = base
          - Math.sin(x * .0031 + L * 1.7) * h * (.10 - L * .022)
          - Math.sin(x * .0087 + L * 2.3) * h * (.035 - L * .008)
          - Math.sin(x * .021 + L) * h * .012;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(w, h); ctx.closePath();
      ctx.fillStyle = ['rgba(24,33,36,.60)', 'rgba(15,23,26,.78)', 'rgba(7,13,16,.94)'][L];
      ctx.fill();
    }
    var fog = ctx.createLinearGradient(0, h * .55, 0, h * .82);
    fog.addColorStop(0, 'rgba(220,225,220,0)');
    fog.addColorStop(.5, 'rgba(220,225,220,.10)');
    fog.addColorStop(1, 'rgba(220,225,220,0)');
    ctx.fillStyle = fog; ctx.fillRect(0, h * .55, w, h * .27);

    drawBareTree(ctx, w * .50, h * 1.00, Math.min(w, h) * .24, 9, palette);
  }
  function drawBareTree(ctx, x, y, len, depth, palette) {
    ctx.lineCap = 'round';
    function branch(bx, by, l, ang, d) {
      if (d <= 0 || l < 2) return;
      var ex = bx + Math.cos(ang) * l, ey = by + Math.sin(ang) * l;
      ctx.strokeStyle = d > 4 ? '#2b2119' : '#3a2b20';
      ctx.lineWidth = Math.max(.8, d * .85);
      ctx.beginPath(); ctx.moveTo(bx, by);
      ctx.quadraticCurveTo(bx + Math.cos(ang + .12) * l * .5, by + Math.sin(ang + .12) * l * .5, ex, ey);
      ctx.stroke();
      branch(ex, ey, l * .73, ang - .38 - (d % 2) * .06, d - 1);
      branch(ex, ey, l * .70, ang + .36 + (d % 3) * .05, d - 1);
      if (d <= 2 && Math.random() < .55) {
        drawMapleLeaf(ctx, ex, ey, 9 + (d % 3) * 3, ang, palette || 'autumn',
                      palette === 'green' ? .68 : .5);
      }
    }
    branch(x, y, len, -Math.PI / 2, depth);
  }
  /* 首页用绿叶版背景，第一幕保留秋色枯树；两份离屏图分别缓存 */
  function getInk(w, h, dpr, green) {
    var key = (green ? 'g' : 'a') + '|' + w + '|' + h + '|' + dpr;
    if (inks[key]) return inks[key];
    var c = document.createElement('canvas');
    c.width = Math.round(w * dpr); c.height = Math.round(h * dpr);
    var x = c.getContext('2d'); x.setTransform(dpr, 0, 0, dpr, 0, 0);
    paintInk(x, w, h, green ? 'green' : 'autumn');
    inks[key] = c;
    return c;
  }

  function drawWind(ctx, w, h, t) {
    ctx.save(); ctx.strokeStyle = 'rgba(230,235,225,.28)'; ctx.lineWidth = 1.2;
    for (var i = 0; i < 14; i++) {
      var p = (t * .6 + i / 14) % 1;
      var x = w * (.10 + p * .9), y = h * (.30 + (i % 6) * .09) + Math.sin(t * 2 + i) * 9;
      ctx.globalAlpha = .35 * (1 - p);
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 46 + p * 60, y - 8); ctx.stroke();
    }
    ctx.restore();
  }

  /* 序章背景：一株漾濞槭从幼苗长成大树，循环播出（无外部素材） */
  var BOOT_CYCLE = 11.5;
  function drawGrowingMaple(ctx, x, y, maxH, grow, alpha, t) {
    var e = U.easeOut(U.clamp(grow, 0, 1));
    if (e <= 0 || alpha <= 0) return;
    var H = maxH * e;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(x, y);
    ctx.rotate(Math.sin(t * 1.1) * .035 * e);          // 轻微摇曳
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.strokeStyle = '#493423'; ctx.lineWidth = 2 + 12 * e;
    ctx.beginPath(); ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(-8 * e, -H * .55, 0, -H); ctx.stroke();
    // 五层对生枝随生长依次展开，枝端挂 5 浅裂绿叶
    [[.30, -1], [.46, 1], [.60, -1], [.73, 1], [.85, -1]].forEach(function (L, i) {
      var open = U.clamp((e - .16 - i * .11) * 5, 0, 1);
      if (open <= 0) return;
      var by = -H * L[0], len = H * (.34 - i * .035) * open;
      var ex = L[1] * len, ey = by - H * .13 * open;
      ctx.strokeStyle = '#57402b'; ctx.lineWidth = 1.2 + 5 * e * open;
      ctx.beginPath(); ctx.moveTo(0, by);
      ctx.quadraticCurveTo(L[1] * len * .5, by - H * .04, ex, ey); ctx.stroke();
      var sz = (30 + 16 * e) * open;
      // drawMapleLeaf 内部会重置 globalAlpha，故把外层淡出系数乘进每片叶子的 alpha
      drawMapleLeaf(ctx, ex, ey - 5, sz, L[1] * .5, 'green', .9 * alpha);
      drawMapleLeaf(ctx, ex + L[1] * 10, ey + 7, sz * .7, -L[1] * .4,
                    'green', .75 * alpha);
    });
    if (e > .55) {
      var top = U.clamp((e - .55) * 2.5, 0, 1);
      drawMapleLeaf(ctx, 0, -H - 10, 46 * top, .05, 'green', .92 * alpha);
      drawMapleLeaf(ctx, -26 * top, -H + 2, 32 * top, -.6, 'green', .85 * alpha);
      drawMapleLeaf(ctx, 26 * top, -H + 4, 32 * top, .6, 'green', .85 * alpha);
    }
    ctx.restore();
  }

  /* 双翅果：两翅张开近直角，供第一幕四片种子飞散使用（形态依据 Flora of China） */
  function drawSamara(ctx, x, y, size, angle, alpha) {
    ctx.save();
    ctx.translate(x, y); ctx.rotate(angle); ctx.scale(size / 100, size / 100);
    ctx.globalAlpha = alpha === undefined ? 1 : alpha;
    // 发光描边：翅果飞经树冠时与黄色叶片区分开
    ctx.shadowColor = 'rgba(255,214,120,.95)';
    ctx.shadowBlur = 11;
    ctx.fillStyle = '#E7B54A'; ctx.strokeStyle = '#FFF0BC';
    ctx.lineWidth = 2.2; ctx.lineJoin = 'round';
    [-1, 1].forEach(function (dir) {
      ctx.save();
      ctx.rotate(dir * .60);                      // 两翅呈 V 形张开约 34°
      ctx.beginPath();
      ctx.ellipse(0, -32, 12, 34, 0, 0, 6.283);   // 细长翅膜
      ctx.fill(); ctx.stroke();
      ctx.restore();
    });
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#9C6B2F'; ctx.strokeStyle = '#5C3A21'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(0, 4, 9, 12, 0, 0, 6.283); ctx.fill(); ctx.stroke();
    ctx.restore();
  }

  /* ---------- 第二幕：数字温床 ---------- */
  function labBg(ctx, w, h, t, vals, grow) {
    var bg = ctx.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, '#04131a'); bg.addColorStop(1, '#08262c');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);
    ctx.save(); ctx.strokeStyle = 'rgba(110,242,208,.075)'; ctx.lineWidth = 1;
    var step = 44;
    for (var x = 0; x < w; x += step) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
    for (var y = 0; y < h; y += step) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
    ctx.restore();
    var scanY = (t * 90) % (h + 120) - 60;
    var sg = ctx.createLinearGradient(0, scanY - 40, 0, scanY + 40);
    sg.addColorStop(0, 'rgba(110,242,208,0)'); sg.addColorStop(.5, 'rgba(110,242,208,.10)'); sg.addColorStop(1, 'rgba(110,242,208,0)');
    ctx.fillStyle = sg; ctx.fillRect(0, scanY - 40, w, 80);

    // 四粒来自不同母树的种子，各自一套层积 / 变温环境设置
    // 中心略右移并收窄，避免与左侧控制面板、右侧模型面板重叠
    var totalW = Math.min(w * .30, 380), gap = 12;
    var cw = (totalW - gap * 3) / 4;
    var x0 = w * .56 - totalW / 2;
    var cy = h * .56, ch = Math.min(h * .24, 180);
    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = '11px "Microsoft YaHei", sans-serif';
    for (var i = 0; i < 4; i++) {
      var bx = x0 + i * (cw + gap);
      var chillI = Math.max(0, vals.chill + (i - 1.5) * .3);
      var warmI = Math.max(10, Math.min(28, vals.warm + (i - 1.5) * .5));
      ctx.fillStyle = 'rgba(10,32,38,.85)';
      ctx.strokeStyle = 'rgba(110,242,208,.55)'; ctx.lineWidth = 2;
      roundRect(ctx, bx, cy - ch / 2, cw, ch, 12); ctx.fill(); ctx.stroke();
      ctx.fillStyle = 'rgba(110,242,208,.055)';
      roundRect(ctx, bx + 5, cy - ch / 2 + 5, cw - 10, ch - 10, 9); ctx.fill();
      var soilY = cy + ch / 2 - 40;
      ctx.fillStyle = '#3a2c1e';
      ctx.fillRect(bx + 8, soilY, cw - 16, 26);
      ctx.fillStyle = 'rgba(110,242,208,.35)';
      ctx.beginPath(); ctx.arc(bx + cw / 2, soilY, 2, 0, 6.283); ctx.fill();
      drawSprout(ctx, bx + cw / 2, soilY, grow * (.82 + i * .06));
      ctx.fillStyle = '#6ef2d0';
      ctx.fillText('种子 #' + (i + 1), bx + cw / 2, cy - ch / 2 - 12);
      ctx.fillStyle = 'rgba(232,239,230,.80)';
      ctx.fillText('层积 ' + chillI.toFixed(1) + '℃', bx + cw / 2, cy + ch / 2 + 18);
      ctx.fillText('变温 ' + warmI.toFixed(1) + '℃', bx + cw / 2, cy + ch / 2 + 34);
    }
    ctx.restore();
  }
  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y); ctx.closePath();
  }
  function drawSprout(ctx, x, y, grow) {
    if (grow <= 0) return;
    var hgt = 74 * U.easeOut(U.clamp(grow, 0, 1));
    ctx.save();
    ctx.strokeStyle = '#8FD08A'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x - 5, y - hgt * .6, x, y - hgt); ctx.stroke();
    if (grow > .18) {
      drawMapleLeaf(ctx, x - 14, y - hgt * .78, 26, -.5, 'green', .95);
      drawMapleLeaf(ctx, x + 15, y - hgt * .92, 30, .4, 'green', .95);
    }
    if (grow > .6) drawMapleLeaf(ctx, x, y - hgt - 8, 22, .1, 'silver', .9);
    ctx.restore();
  }

  /* 第三幕：在玩家选中的回归点长出一株漾濞槭幼树（5 浅裂叶、灰白叶背） */
  function drawYoungMaple(ctx, x, y, grow) {
    if (grow <= 0) return;
    var e = U.easeOut(U.clamp(grow, 0, 1));
    // 点位可能靠近画布顶端，按可用高度收矮，避免树冠被裁掉
    var H = Math.min(136, Math.max(40, y - 46)) * e;
    ctx.save();
    var halo = ctx.createRadialGradient(x, y, 2, x, y, Math.max(3, 52 * e));
    halo.addColorStop(0, 'rgba(141,255,180,' + (.30 * e).toFixed(3) + ')');
    halo.addColorStop(1, 'rgba(141,255,180,0)');
    ctx.fillStyle = halo;
    ctx.beginPath(); ctx.arc(x, y, Math.max(3, 52 * e), 0, 6.283); ctx.fill();

    ctx.fillStyle = 'rgba(90,70,45,.85)';
    ctx.beginPath(); ctx.ellipse(x, y + 2, 16 * e, 5 * e, 0, 0, 6.283); ctx.fill();

    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.strokeStyle = '#6B4A29'; ctx.lineWidth = 2 + 4 * e;
    ctx.beginPath(); ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x - 5 * e, y - H * .55, x, y - H); ctx.stroke();

    if (e > .22) {
      var leaf = U.clamp((e - .22) / .55, 0, 1);
      [[.34, -1], [.52, 1], [.70, -1], [.86, 1]].forEach(function (b, i) {
        var by = y - H * b[0];
        var len = H * (.36 - i * .045) * e;
        var ex = x + b[1] * len, ey = by - H * .14 * e;
        ctx.strokeStyle = '#7A5730'; ctx.lineWidth = 1.4 + 2 * e;
        ctx.beginPath(); ctx.moveTo(x, by);
        ctx.quadraticCurveTo(x + b[1] * len * .55, by - H * .04, ex, ey); ctx.stroke();
        drawMapleLeaf(ctx, ex, ey - 5, 26 * leaf, b[1] * .55, 'green', .95);
        // 偶尔翻出灰白叶背（漾濞槭特征），不让它盖过绿叶
        if (i % 2 === 0) drawMapleLeaf(ctx, ex + b[1] * 9, ey + 6, 15 * leaf, -b[1] * .4, 'silver', .6);
      });
      drawMapleLeaf(ctx, x, y - H - 9, 28 * leaf, .08, 'green', .95);
    }
    ctx.restore();
  }

  /* ---------- 第三幕：程序化山区线框 + 红外扫描圈（附录 D-4） ---------- */
  function riverPath(ctx, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(r[0][0] * w, r[0][1] * h);
    ctx.bezierCurveTo(r[1][0] * w, r[1][1] * h, r[2][0] * w, r[2][1] * h, r[3][0] * w, r[3][1] * h);
    ctx.bezierCurveTo(r[4][0] * w, r[4][1] * h, r[5][0] * w, r[5][1] * h, r[6][0] * w, r[6][1] * h);
  }
  function ridgePath(ctx, w, h, pts, closeY) {
    ctx.beginPath();
    if (closeY !== undefined) ctx.moveTo(0, h * closeY);
    pts.forEach(function (p, i) {
      var X = p[0] * w, Y = p[1] * h;
      if (i === 0 && closeY === undefined) ctx.moveTo(X, Y); else ctx.lineTo(X, Y);
    });
    if (closeY !== undefined) { ctx.lineTo(w, h * closeY); ctx.closePath(); }
  }
  function mapWire(ctx, w, h, terrain) {
    ctx.fillStyle = '#04120e'; ctx.fillRect(0, 0, w, h);
    ctx.save();
    ctx.strokeStyle = 'rgba(120,200,150,.30)'; ctx.lineWidth = 1.2;
    terrain.ridges.forEach(function (p) { ridgePath(ctx, w, h, p); ctx.stroke(); });
    ctx.strokeStyle = 'rgba(120,200,150,.16)';
    for (var k = 1; k < 6; k++) {
      ctx.beginPath(); ctx.moveTo(0, h * k / 6); ctx.lineTo(w, h * k / 6); ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(90,170,190,.28)'; ctx.lineWidth = 2;
    riverPath(ctx, w, h, terrain.river); ctx.stroke();
    ctx.fillStyle = 'rgba(120,200,150,.25)';
    D.SITES.forEach(function (s) {
      ctx.beginPath(); ctx.arc(s.u * w, s.v * h, 3.5, 0, 6.283); ctx.fill();
    });
    ctx.restore();
  }
  function mapColor(ctx, w, h, terrain, plantedIds) {
    var bg = ctx.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, '#123a2a'); bg.addColorStop(.5, '#1d5237'); bg.addColorStop(1, '#0d2c1f');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);
    ctx.save();
    terrain.ridges.forEach(function (p, i) {
      ridgePath(ctx, w, h, p, .30 + i * .22);
      ctx.fillStyle = ['rgba(60,140,90,.30)', 'rgba(45,115,75,.34)', 'rgba(30,90,60,.40)'][i];
      ctx.fill();
      ctx.strokeStyle = 'rgba(180,255,200,.55)'; ctx.lineWidth = 1.4; ctx.stroke();
    });
    ctx.strokeStyle = 'rgba(120,230,255,.75)'; ctx.lineWidth = 2.4;
    riverPath(ctx, w, h, terrain.river); ctx.stroke();
    // 植被斑块
    terrain.patches.forEach(function (p) {
      ctx.fillStyle = 'rgba(160,230,140,.13)';
      ctx.beginPath(); ctx.arc(p[0] * w, p[1] * h, p[2] * 180, 0, 6.283); ctx.fill();
    });
    D.SITES.forEach(function (s) {
      ctx.beginPath(); ctx.arc(s.u * w, s.v * h, 5, 0, 6.283);
      ctx.fillStyle = s.best ? '#ffd166' : 'rgba(180,255,200,.8)'; ctx.fill();
      // 已定植的点加一圈绿色，区分「扫到过」与「已种下」
      if (s.best && plantedIds && plantedIds.indexOf(s.id) >= 0) {
        ctx.strokeStyle = '#8dffb4'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(s.u * w, s.v * h, 11, 0, 6.283); ctx.stroke();
      }
      ctx.fillStyle = 'rgba(220,255,230,.85)'; ctx.font = '10px monospace';
      ctx.fillText(String(s.id).padStart(2, '0'), s.u * w + 8, s.v * h - 6);
    });
    ctx.restore();
  }
  function drawScan(ctx, w, h, cur, wireFn, colorFn) {
    wireFn(ctx, w, h);
    ctx.save();
    ctx.beginPath(); ctx.arc(cur.x, cur.y, 80, 0, Math.PI * 2); ctx.clip();
    colorFn(ctx, w, h);
    ctx.restore();
    ctx.save();
    ctx.beginPath(); ctx.arc(cur.x, cur.y, 80, 0, Math.PI * 2);
    ctx.strokeStyle = '#8dffb4'; ctx.lineWidth = 2; ctx.stroke();
    ctx.strokeStyle = 'rgba(141,255,180,.35)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(cur.x - 92, cur.y); ctx.lineTo(cur.x + 92, cur.y);
    ctx.moveTo(cur.x, cur.y - 92); ctx.lineTo(cur.x, cur.y + 92); ctx.stroke();
    ctx.restore();
  }

  /* ---------- 第四幕：森林 + 叶片粒子（离屏精灵 + 对象池） ---------- */
  function forestBg(ctx, w, h, prog) {
    var sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#0e1a12'); sky.addColorStop(.6, '#173a22'); sky.addColorStop(1, '#07140d');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, w, h);
    ctx.save(); ctx.globalAlpha = U.clamp(prog, 0, 1);
    for (var layer = 0; layer < 3; layer++) {
      var baseY = h * (.68 + layer * .12);
      ctx.fillStyle = ['rgba(24,66,38,.65)', 'rgba(16,48,28,.85)', 'rgba(8,28,17,.95)'][layer];
      for (var x = -40; x < w + 60; x += 62) {
        var seed = (x + layer * 137) % 211;
        var th = h * (.16 + (seed % 9) * .012);
        ctx.beginPath(); ctx.moveTo(x, baseY + 40);
        ctx.lineTo(x, baseY - th * .35);
        ctx.quadraticCurveTo(x + 31, baseY - th, x + 62, baseY - th * .35);
        ctx.lineTo(x + 62, baseY + 40); ctx.closePath(); ctx.fill();
      }
    }
    ctx.restore();
  }
  function makeSprites() {
    return ['autumn', 'green', 'silver'].map(function (pal) {
      var c = document.createElement('canvas'); c.width = c.height = 80;
      var x = c.getContext('2d'); drawMapleLeaf(x, 40, 40, 60, 0, pal, 1);
      return c;
    });
  }
  function makePool(n) {
    var a = []; for (var i = 0; i < n; i++) a.push({ alive: false }); return a;
  }
  function spawnLeaf(pool, sprites, w, h) {
    for (var i = 0; i < pool.length; i++) {
      var q = pool[i];
      if (q.alive) continue;
      var ang = Math.random() * Math.PI * 2, sp = U.rand(130, 360);
      q.alive = true; q.x = w * .5; q.y = h * .44;
      q.vx = Math.cos(ang) * sp; q.vy = Math.sin(ang) * sp - 70;
      q.rot = Math.random() * 6.28; q.vr = U.rand(-3.2, 3.2);
      q.size = U.rand(18, 44); q.life = 0; q.max = U.rand(2.2, 3.6);
      q.sprite = sprites[Math.floor(Math.random() * sprites.length)];
      return;
    }
  }
  function drawLeaves(ctx, pool, dt, reduced) {
    pool.forEach(function (q) {
      if (!q.alive) return;
      q.life += dt;
      if (q.life > q.max) { q.alive = false; return; }
      q.x += q.vx * dt; q.y += q.vy * dt; q.vy += 76 * dt;
      if (!reduced) q.rot += q.vr * dt;
      ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(q.rot);
      ctx.globalAlpha = Math.min(1, (q.max - q.life) / .8) * .95;
      ctx.drawImage(q.sprite, -q.size / 2, -q.size / 2, q.size, q.size);
      ctx.restore();
    });
  }
  function timelineAt(p) {
    var T = D.TIMELINE, seg = T.length - 1, x = U.clamp(p, 0, 1) * seg;
    var i = Math.min(Math.floor(x), seg - 1), f = x - i, e = U.easeOut(f);
    var a = T[i], b = T[i + 1], n = U.lerp(a.n, b.n, e);
    var node = f > .5 ? b : a;
    return {
      display: (f > .985 && b.display) ? b.display : U.fmt(n),
      year: node.year, text: node.text
    };
  }

  /* ================= 场景 ================= */
  var scenes = YB.scenes = {};

  scenes.boot = {
    enter: function () { this.t = 0; },
    tick: function (dt) {
      var v = view(); frameStart(v.ctx, v.w, v.h, v.dpr);
      v.ctx.drawImage(getInk(v.w, v.h, v.dpr, true), 0, 0, v.w, v.h);
      drawWind(v.ctx, v.w, v.h, this.t);
      // 0–7 秒从小苗长成大树，短暂盛开后淡出，再重新开始
      var p = this.t % BOOT_CYCLE;
      var grow = YB.app.reduced ? 1 : U.clamp(p / 7, 0, 1);
      var alpha = YB.app.reduced ? .9 :
        (p < 8.2 ? 1 : (p < 10 ? 1 - (p - 8.2) / 1.8 : 0));
      drawGrowingMaple(v.ctx, v.w * .87, v.h * .94,
        Math.min(v.w, v.h) * .50, grow, alpha, this.t);
      this.t += dt;
    },
    action: function () { YB.app.go('s1'); },
    exit: function () {}
  };

  /* --- 第一幕 --- */
  function updateBlowPanel(s) {
    for (var i = 0; i < 3; i++) {
      var val = U.clamp(s.features[i], 0, 1);
      $('f' + i).style.width = (val * 100).toFixed(0) + '%';
      $('v' + i).textContent = val.toFixed(2);
    }
    $('blow-p').textContent = s.confidence.toFixed(2);
  }
  var BLOW_LINES = [
    '一阵风把它托起 · 飞向山谷',
    '翅果自旋着离开枝头',
    '风来了，种子出发',
    '带着双翅，越过绝境'
  ];
  scenes.s1 = {
    enter: function () {
      var self = this;
      this.t = 0; this.flying = false; this.flyT = 0; this.level = 0;
      this.seeds = null; this.flyDur = 0;
      $('samara').style.opacity = '';
      this.idle = {
        dx: U.rand(-.03, .03), dy: U.rand(-.03, .03),
        phase: U.rand(0, 6.283), speed: U.rand(1.1, 2.0), swing: U.rand(5, 13)
      };
      $('mic-note').hidden = true;
      $('blow-panel').classList.remove('ok');
      updateBlowPanel({ features: [0, 0, 0], confidence: 0 });
      this.detector = A.createBlowDetector(function (msg) {
        $('mic-note').textContent = msg; $('mic-note').hidden = false;
      });
      this.onClick = function () { self.launch(); };
      $('btn-blow').addEventListener('click', this.onClick);
    },
    tick: function (dt) {
      var self = this;
      var v = view(), ctx = v.ctx, w = v.w, h = v.h;
      frameStart(ctx, w, h, v.dpr);
      ctx.drawImage(getInk(w, h, v.dpr), 0, 0, w, h);
      var sam = $('samara');
      if (!this.flying) {
        var idle = this.idle;
        sam.style.left = (w * (.5 + idle.dx)) + 'px';
        sam.style.top = (h * (.44 + idle.dy) + Math.sin(this.t * idle.speed + idle.phase) * idle.swing) + 'px';
        sam.style.transform = 'translate(-50%,-50%) rotate(' + (Math.sin(this.t * .9 + idle.phase) * 8) + 'deg)';
      } else {
        sam.style.opacity = '0';
        drawWind(ctx, w, h, this.t);
        // 四片翅果各自飞散；飞行时长由吹气力度决定，力度越大飞得越快越远
        this.seeds.forEach(function (f) {
          var local = (self.flyT - f.delay) / f.dur;
          if (local < 0) return;
          var p = U.clamp(local, 0, 1), e = U.easeOut(p);
          var x = f.x0 + e * f.dx + Math.sin(p * f.wobbleF + f.phase) * f.wobble;
          var y = f.y0 - e * f.dy - Math.sin(p * Math.PI) * f.arc;
          drawSamara(ctx, x, y, f.size, p * f.spin + f.phase, 1 - p * p * .95);
        });
      }
      var s = this.detector.sample(dt);
      this.level = s.level;
      updateBlowPanel(s);
      if (this.detector.fired && !this.flying) this.launch(U.clamp(this.level * 5, 0, 1));
      this.t += dt;
      if (this.flying) {
        this.flyT += dt;
        if (this.flyT > this.flyDur) YB.app.go('s2');
      }
    },
    launch: function (power) {
      if (this.flying) return;
      // 麦克风可用时 power 来自吹气力度；点击 / 空格走随机力度，剧情同样推进
      var p = power === undefined ? U.rand(.45, .85) : U.clamp(power, 0, 1);
      var w = YB.app.w, h = YB.app.h, seeds = [], flyDur = 0;
      var base = Math.min(w, h);
      for (var i = 0; i < 4; i++) {
        var spread = (i - 1.5) / 1.5;                  // -1 → 1
        var ang = -Math.PI / 2 + spread * .62;          // 向上呈约 ±35° 扇形散开
        var dist = base * U.lerp(.30, .52, p) * U.rand(.92, 1.08);
        var dur = U.lerp(2.00, 1.05, p) * U.rand(.92, 1.08);
        var delay = i * U.rand(.015, .045);
        seeds.push({
          x0: w * .5, y0: h * .44,
          dx: Math.cos(ang) * dist,
          dy: -Math.sin(ang) * dist,
          dur: dur, delay: delay,
          arc: U.rand(22, 88),
          spin: (Math.random() < .5 ? -1 : 1) * U.rand(560, 920) * (.70 + p * .65),
          wobble: U.rand(8, 24), wobbleF: U.rand(7, 15),
          phase: U.rand(0, 6.283), size: U.rand(74, 102)
        });
        flyDur = Math.max(flyDur, dur + delay);
      }
      this.seeds = seeds; this.flyDur = flyDur + .12;
      this.flying = true; this.flyT = 0;
      A.whoosh(.6);
      $('blow-panel').classList.add('ok');
      YB.app.toast(BLOW_LINES[Math.floor(Math.random() * BLOW_LINES.length)] + ' · 四粒翅果出发，进入第二幕');
    },
    action: function () { this.launch(); },
    exit: function () {
      $('samara').style.opacity = '';
      $('btn-blow').removeEventListener('click', this.onClick);
      if (this.detector) this.detector.dispose();
    }
  };

  /* --- 第二幕 --- */
  function readLab() {
    var c = parseFloat($('r-chill').value), w = parseFloat($('r-warm').value);
    $('o-chill').textContent = c.toFixed(1) + ' ℃';
    $('o-warm').textContent = w.toFixed(1) + ' ℃';
    $('r-chill').setAttribute('aria-valuetext', c.toFixed(1) + ' 摄氏度');
    $('r-warm').setAttribute('aria-valuetext', w.toFixed(1) + ' 摄氏度');
    return { chill: c, warm: w };
  }
  function updateLabPanel(r, parts) {
    var ids = ['ck-chill', 'ck-warm', 'ck-months'];
    var texts = ['5 ℃ 湿珍珠岩层积', '15–20 ℃ 变温处理', '层积约 4 个月'];
    for (var i = 0; i < 3; i++) {
      var li = $(ids[i]), ok = parts[i] >= .99;
      li.classList.toggle('ok', ok);
      li.textContent = (ok ? '✓　' : '○　') + texts[i];
    }
    $('lab-score').textContent = r.score;
    $('lab-germ').textContent = r.germination;
  }
  scenes.s2 = {
    enter: function () {
      this.t = 0; this.months = 0; this.success = false; this.done = 0;
      $('r-chill').value = 0; $('r-warm').value = 10;
      $('lab-panel').classList.remove('ok');
      $('lab-result').textContent = '';
      this.onInput = function () { readLab(); };
      $('r-chill').addEventListener('input', this.onInput);
      $('r-warm').addEventListener('input', this.onInput);
      readLab();
      // 立即把焦点交给第一个滑条，键盘用户一进入本幕即可用方向键调参
      try { $('r-chill').focus(); } catch (e) {}
    },
    tick: function (dt) {
      var v = view(), ctx = v.ctx, w = v.w, h = v.h;
      frameStart(ctx, w, h, v.dpr);
      var vals = readLab();
      if (!this.success) {
        this.months = Math.min(4, this.months + dt);
        $('time-fill').style.width = (this.months / 4 * 100).toFixed(1) + '%';
        $('time-label').textContent = this.months.toFixed(1) + ' / 4 个月';
      }
      var r = D.suitability(vals.chill, vals.warm, this.months);
      updateLabPanel(r, r.parts);
      var grow = this.success ? U.clamp(this.done / 1.1, 0, 1) : U.clamp(this.months / 4, 0, 1) * .12;
      labBg(ctx, w, h, this.t, vals, grow);
      if (!this.success && r.score >= 90 && this.months >= 4) {
        this.success = true; this.done = 0;
        A.playScan();
        $('lab-panel').classList.add('ok');
        $('lab-result').textContent = '层积条件达标 · 萌发率预测 ' + r.germination + ' %';
        YB.app.toast('催芽条件达标 · 进入第三幕');
      }
      if (this.success) {
        this.done += dt;
        if (this.done > 1.4) YB.app.go('s3');
      }
      this.t += dt;
    },
    action: function () { YB.app.toast('用 ← → 调整温度，Tab 切换滑条'); },
    exit: function () {
      $('r-chill').removeEventListener('input', this.onInput);
      $('r-warm').removeEventListener('input', this.onInput);
    }
  };

  /* --- 第三幕 --- */
  function updateSiteProgress(foundN, plantedN) {
    var el = $('site-progress');
    if (el) el.textContent = '已发现 ' + foundN + '/' + D.SUITABLE_COUNT +
      ' · 已定植 ' + plantedN + '/' + D.SUITABLE_COUNT;
  }
  function setS3Quiet(on) {
    var layer = document.querySelector('.layer[data-layer="s3"]');
    if (layer) layer.classList.toggle('quiet', on);
    document.body.classList.toggle('s3-quiet', on);
  }
  /* 浮层放在点位左右两侧，保证矩形不盖住当前 hover 的点 */
  function placeSitePanel(site, w, h) {
    var el = $('site-panel');
    var W = el.offsetWidth, H = el.offsetHeight;
    var x = site.u * w, y = site.v * h;
    var gap = 92;                                   // 大于扫描圈半径 80
    var left;
    if (x + gap + W <= w - 12) left = x + gap;     // 优先放右侧
    else if (x - gap - W >= 12) left = x - gap - W; // 否则放左侧
    else left = U.clamp(x + gap, 12, Math.max(12, w - W - 12));
    var top = U.clamp(y - H / 2, 64, Math.max(64, h - H - 30));
    // 极端窄屏兜底：若仍包含点位，把面板推到画面另一端
    if (x >= left && x <= left + W && y >= top && y <= top + H) {
      top = y < h / 2 ? Math.max(64, h - H - 30) : 64;
    }
    el.style.left = Math.round(left) + 'px';
    el.style.top = Math.round(top) + 'px';
    el.classList.add('show');
  }
  function hideSitePanel() {
    $('site-panel').classList.remove('show');
  }
  function updateSitePanel(site, featsEl, planted) {
    if (!site) {
      featsEl.innerHTML = '<p class="muted">把扫描圈移到候选点上查看特征</p>';
      $('site-score').textContent = '—';
      return;
    }
    var verdict, color;
    if (!site.best) { verdict = '不适宜 · 继续搜寻'; color = '#8fa89a'; }
    else if (planted) { verdict = '已定植 · 换一处'; color = '#8dffb4'; }
    else { verdict = '适宜 · 可种下'; color = '#ffd166'; }
    featsEl.innerHTML = '<div class="row"><span>候选分布点 #' + String(site.id).padStart(2, '0') + '</span><span>' + site.score.toFixed(2) + '</span></div>' +
      D.FEATURE_NAMES.map(function (name, i) {
        return '<div class="row"><span>' + name + '</span><span>' + site.f[i].toFixed(2) + ' × ' + D.SITE_W[i].toFixed(2) + '</span></div>';
      }).join('') +
      '<div class="row"><span>AI 判定</span><span style="color:' + color + '">' + verdict + '</span></div>';
    $('site-score').textContent = site.score.toFixed(2);
  }
  scenes.s3 = {
    enter: function () {
      var self = this;
      this.t = 0; this.done = 0; this.near = null;
      this.complete = false;
      this.planted = [];                 // 已定植：{ site: 候选点, age: 生长秒数 }
      this.found = {};                   // 已扫描到的适宜点
      this.cur = { x: YB.app.w * .5, y: YB.app.h * .5 };
      this.keys = {};
      this.lastW = 0; this.lastH = 0;
      // 每次进入重新生成 4 处适宜生境与地形；URL 带 ?seed=数字 时固定，便于录屏复现
      var seed = typeof YB.app.fixedSeed === 'number'
        ? YB.app.fixedSeed : Math.floor(Math.random() * 900000) + 100000;
      this.setup = D.randomize(seed);
      this.terrain = this.setup.terrain;
      $('s3-caption').textContent = '12 个候选分布点中随机生成 ' + this.setup.suitableCount +
        ' 处适宜生境（对应 2016 年真实调查的 12 个分布点 / 577 株野生个体）· 全部定植后进入第四幕 · 种子 ' +
        seed + '（URL 加 ?seed=' + seed + ' 可复现）';
      $('btn-return').hidden = true;
      $('site-panel').classList.remove('ok');
      updateSitePanel(null, $('site-feats'), false);
      updateSiteProgress(0, 0);
      setS3Quiet(false);
      hideSitePanel();
      document.body.classList.remove('s3-hover');
      this.onMove = function (e) {
        if (self.complete) return;
        var r = $('cv').getBoundingClientRect();
        self.cur.x = U.clamp(e.clientX - r.left, 0, r.width);
        self.cur.y = U.clamp(e.clientY - r.top, 0, r.height);
      };
      this.onDown = function (e) {
        if (e.target && e.target.closest && e.target.closest('#topbar, .model-panel, .primary')) return;
        if (self.complete) return;
        self.onMove(e);
        if (self.near && self.near.best) self.plant();
        else if (self.near) YB.app.toast('该点适宜度不足，继续搜寻');
      };
      this.onKeyDown = function (e) {
        if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].indexOf(e.key) >= 0) {
          self.keys[e.key] = true; e.preventDefault();
        }
      };
      this.onKeyUp = function (e) { self.keys[e.key] = false; };
      this.onReturn = function () { self.plant(); };
      g.addEventListener('pointermove', this.onMove);
      g.addEventListener('pointerdown', this.onDown);
      g.addEventListener('keydown', this.onKeyDown);
      g.addEventListener('keyup', this.onKeyUp);
      $('btn-return').addEventListener('click', this.onReturn);
    },
    isPlanted: function (site) {
      return site && this.planted.some(function (p) { return p.site === site; });
    },
    tick: function (dt) {
      var v = view(), ctx = v.ctx, w = v.w, h = v.h;
      if (!this.complete) {
        var sp = 300 * dt;
        if (this.keys.ArrowLeft) this.cur.x -= sp;
        if (this.keys.ArrowRight) this.cur.x += sp;
        if (this.keys.ArrowUp) this.cur.y -= sp;
        if (this.keys.ArrowDown) this.cur.y += sp;
        this.cur.x = U.clamp(this.cur.x, 0, w); this.cur.y = U.clamp(this.cur.y, 0, h);
      }

      frameStart(ctx, w, h, v.dpr);
      var terrain = this.terrain;
      var plantedIds = this.planted.map(function (p) { return p.site.id; });
      if (this.complete) {
        // 4 处齐备后撤掉扫描圈，整片山区显现，4 株树同框
        mapColor(ctx, w, h, terrain, plantedIds);
      } else {
        drawScan(ctx, w, h, this.cur,
          function (c, cw, ch) { mapWire(c, cw, ch, terrain); },
          function (c, cw, ch) { mapColor(c, cw, ch, terrain, plantedIds); });
      }

      // 命中判定使用归一化坐标，画布缩放后仍自动对齐
      var found = null, bestD = Infinity;
      D.SITES.forEach(function (s) {
        var d = Math.hypot(s.u * w - this.cur.x, s.v * h - this.cur.y);
        if (d < 80 && d < bestD) { bestD = d; found = s; }
      }, this);
      // 命中某个候选点（或画布尺寸变化）时才摆放并显示浮层
      if (found !== this.near || w !== this.lastW || h !== this.lastH) {
        this.lastW = w; this.lastH = h;
        if (!this.complete) {
          this.near = found;
          updateSitePanel(found, $('site-feats'), this.isPlanted(found));
          if (found && found.best && !this.found[found.id]) {
            this.found[found.id] = true;
            updateSiteProgress(Object.keys(this.found).length, this.planted.length);
          }
        }
        if (found && !this.complete) placeSitePanel(found, w, h);
        else hideSitePanel();
        document.body.classList.toggle('s3-hover', !!found && !this.complete);
      }
      var canPlant = found && found.best && !this.isPlanted(found) && !this.complete;
      if (canPlant) {
        var bx = found.u * w, by = found.v * h;
        ctx.save();
        ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2;
        ctx.setLineDash([7, 5]);
        ctx.strokeRect(bx - 26, by - 26, 52, 52);
        ctx.setLineDash([]);
        ctx.fillStyle = '#ffd166'; ctx.font = '12px monospace';
        ctx.fillText('适宜生境 · 已定植 ' + this.planted.length + '/' + D.SUITABLE_COUNT +
          ' · 得分 ' + found.score.toFixed(2), bx + 32, by - 12);
        ctx.restore();
      }
      $('btn-return').hidden = !canPlant;

      // 每一处已定植的点都长出一株漾濞槭，各自按自己的时间生长
      this.planted.forEach(function (p) {
        p.age += dt;
        drawYoungMaple(ctx, p.site.u * w, p.site.v * h, U.clamp(p.age / 1.1, 0, 1));
      });

      if (this.complete) {
        hideSitePanel();
        document.body.classList.remove('s3-hover');
        this.done += dt;
        if (this.done > 1.5) YB.app.go('s4');
      }
      this.t += dt;
    },
    plant: function () {
      if (this.complete || !this.near || !this.near.best) return;
      if (this.isPlanted(this.near)) {
        YB.app.toast('此处已定植 · 继续寻找其他适宜生境');
        return;
      }
      var s = this.near;
      this.planted.push({ site: s, age: 0 });
      this.found[s.id] = true;
      this.cur.x = s.u * YB.app.w;
      this.cur.y = s.v * YB.app.h;
      A.playScan();
      $('btn-return').hidden = true;
      updateSiteProgress(Object.keys(this.found).length, this.planted.length);
      updateSitePanel(s, $('site-feats'), true);
      if (this.planted.length >= D.SUITABLE_COUNT) {
        this.complete = true; this.done = 0;
        $('site-panel').classList.add('ok');
        setS3Quiet(true);
        $('s3-caption').textContent = '4 处回归地全部定植 · 从 4 株母树到万木成林 · 即将进入第四幕';
        YB.app.toast('4 处适宜生境全部定植 · 万木成林');
      } else {
        YB.app.toast('候选点 #' + String(s.id).padStart(2, '0') + ' 已种下 · 还需 ' +
          (D.SUITABLE_COUNT - this.planted.length) + ' 处');
      }
    },
    action: function () {
      if (this.complete) return;
      if (this.near && this.near.best) this.plant();
      else YB.app.toast('把扫描圈移到候选点上，找出全部 4 处适宜生境');
    },
    exit: function () {
      g.removeEventListener('pointermove', this.onMove);
      g.removeEventListener('pointerdown', this.onDown);
      g.removeEventListener('keydown', this.onKeyDown);
      g.removeEventListener('keyup', this.onKeyUp);
      $('btn-return').removeEventListener('click', this.onReturn);
      $('site-panel').classList.remove('ok');
      setS3Quiet(false);
      hideSitePanel();
      document.body.classList.remove('s3-hover');
      this.planted = []; this.found = {};
    }
  };

  /* --- 第四幕 --- */
  scenes.s4 = {
    enter: function () {
      this.p = 0; this.acc = 0; this.ended = false; this.done = 0;
      this.sprites = makeSprites(); this.pool = makePool(160);
      $('counter').textContent = '4';
      $('year').textContent = '2002';
      $('event').textContent = D.TIMELINE[0].text;
    },
    tick: function (dt) {
      var v = view(), ctx = v.ctx, w = v.w, h = v.h;
      frameStart(ctx, w, h, v.dpr);
      forestBg(ctx, w, h, this.p);
      var cur = timelineAt(this.p);
      $('counter').textContent = cur.display;
      $('year').textContent = cur.year;
      $('event').textContent = cur.text;
      this.acc += dt * 50 * (YB.app.reduced ? .4 : 1);
      while (this.acc >= 1) { this.acc -= 1; spawnLeaf(this.pool, this.sprites, w, h); }
      drawLeaves(ctx, this.pool, dt, YB.app.reduced);
      if (!this.ended) this.p = Math.min(1, this.p + dt / 7);
      if (this.p >= 1 && !this.ended) { this.ended = true; A.playForest(); }
      if (this.ended) {
        this.done += dt;
        if (this.done > 1.1) YB.app.go('end');
      }
    },
    action: function () {},
    exit: function () { this.pool = null; this.sprites = null; }
  };

  /* --- 尾声 --- */
  scenes.end = {
    enter: function () {
      function esc(s) {
        return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
      }
      $('fact-body').innerHTML = D.FACT.map(function (p) { return '<p>' + esc(p) + '</p>'; }).join('');
      $('ref-list').innerHTML = D.REFERENCES.map(function (r) {
        return '<li>' + esc(r[0]) + '<br><span class="url">' + esc(r[1]) + '</span></li>';
      }).join('');
      // 左侧保留第四幕最后一帧；即使跳幕直接进入尾声也显示终值
      var last = D.TIMELINE[D.TIMELINE.length - 1];
      $('counter').textContent = last.display;
      $('year').textContent = last.year;
      $('event').textContent = last.text;
      this.t = 0;
      this.sprites = makeSprites(); this.pool = makePool(40); this.acc = 0;
      // 右侧科普卡片：开场稍作停顿后从顶部匀速滚到底部
      var self = this;
      this.card = $('fact-card');
      this.autoScroll = true;
      this.scrollDelay = 1.2;
      this.scrollPos = 0;
      this.card.scrollTop = 0;
      this.onUserScroll = function () { self.autoScroll = false; };
      this.card.addEventListener('wheel', this.onUserScroll, { passive: true });
      this.card.addEventListener('touchstart', this.onUserScroll, { passive: true });
      this.card.addEventListener('keydown', this.onUserScroll);
      this.onAgain = function () { YB.app.go('boot'); };
      $('btn-again').addEventListener('click', this.onAgain);
      // preventScroll 避免焦点把卡片直接拉到底部，破坏自动滚动
      setTimeout(function () { try { $('btn-again').focus({ preventScroll: true }); } catch (e) {} }, 600);
    },
    tick: function (dt) {
      var v = view(), ctx = v.ctx, w = v.w, h = v.h;
      frameStart(ctx, w, h, v.dpr);
      forestBg(ctx, w, h, 1);
      this.acc += dt * 4;
      while (this.acc >= 1) {
        this.acc -= 1;
        spawnLeaf(this.pool, this.sprites, w, h);
      }
      drawLeaves(ctx, this.pool, dt, YB.app.reduced);
      if (this.autoScroll && this.card) {
        if (this.scrollDelay > 0) this.scrollDelay -= dt;
        else {
          var max = this.card.scrollHeight - this.card.clientHeight;
          if (max > 0) {
            // 约 26 秒读完整篇；26–46 px/s，展开参考资源后内容变长会自动适配
            var speed = U.clamp(max / 26, 26, 46);
            // 用浮点累加器：每帧位移不足 1px 时，直接写 scrollTop 会被量化成 0
            this.scrollPos = Math.min(max, this.scrollPos + speed * dt);
            this.card.scrollTop = this.scrollPos;
            if (this.scrollPos >= max - 1) this.autoScroll = false;
          }
        }
      }
      this.t += dt;
    },
    action: function () { YB.app.go('boot'); },
    exit: function () {
      $('btn-again').removeEventListener('click', this.onAgain);
      if (this.card) {
        this.card.removeEventListener('wheel', this.onUserScroll);
        this.card.removeEventListener('touchstart', this.onUserScroll);
        this.card.removeEventListener('keydown', this.onUserScroll);
        this.card.scrollTop = 0;
        this.card = null;
      }
      this.pool = null; this.sprites = null;
    }
  };

  scenes.invalidate = function () { inks = {}; };
})(window);
