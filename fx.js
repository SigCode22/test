// fx.js : 空のうごく背景（canvas）。天気ごとに6種類。本体(Effects.ino)と同じ考え方。
//   うごきは時間だけから決める。画面が見えない時と「動きをへらす」設定の時は、止める。
(function () {
  'use strict';
  var cv = document.getElementById('fx');
  if (!cv || !cv.getContext) return;
  var ctx = cv.getContext('2d');
  var kind = 'cloud-day', W = 0, H = 0, raf = 0, last = 0, frames = 0;
  var mq = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };

  function hash(n) { n = (Math.imul(n, 2654435761) + 1) >>> 0; n ^= n << 13; n >>>= 0; n ^= n >>> 17; n ^= n << 5; return n >>> 0; }
  function rnd(n) { return hash(n) / 4294967296; }

  function resize() {
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = cv.clientWidth; H = cv.clientHeight;
    cv.width = Math.max(1, Math.round(W * dpr)); cv.height = Math.max(1, Math.round(H * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function cloud(x, y, s, a) {
    ctx.fillStyle = 'rgba(255,255,255,' + a + ')';
    ctx.beginPath();
    ctx.arc(x, y, s, 0, 6.2832); ctx.arc(x + s * 1.4, y - s * .45, s * 1.3, 0, 6.2832); ctx.arc(x + s * 2.9, y, s * .95, 0, 6.2832);
    ctx.rect(x, y, s * 2.9, s * .95);
    ctx.fill();
  }
  function clouds(t, n, night) {
    for (var i = 0; i < n; i++) {
      var sp = 6 + (i % 3) * 5, s = 22 + (i % 3) * 14, span = W + s * 8;
      var x = ((t / 1000 * sp + rnd(i + 3) * span) % span) - s * 4;
      cloud(x, H * (.12 + rnd(i + 11) * .55), s, (night ? .07 : .13) + (i % 3) * .03);
    }
  }
  function rain(t, heavy) {
    var g = H - 6;
    for (var L = 0; L < 3; L++) {
      var n = (heavy ? 34 : 26) - L * 6, sp = 520 - L * 120, len = 22 - L * 6;
      ctx.strokeStyle = 'rgba(200,225,255,' + (.6 - L * .17) + ')'; ctx.lineWidth = 1.6 - L * .3;
      ctx.beginPath();
      for (var i = 0; i < n; i++) {
        var y = ((t / 1000 * sp + rnd(i + L * 50) * H) % H), x = (rnd(i + L * 50 + 7) * (W + 40) + y * .18) % (W + 40) - 20;
        ctx.moveTo(x, y); ctx.lineTo(x - len * .18, y + len);
      }
      ctx.stroke();
      if (L === 0) {                                   // 手前の雨は、下について はねる
        ctx.strokeStyle = 'rgba(220,235,255,.5)'; ctx.lineWidth = 1.2; ctx.beginPath();
        for (var k = 0; k < n; k++) {
          var yy = ((t / 1000 * sp + rnd(k) * H) % H);
          if (yy > g - 14) { var r = (yy - (g - 14)) * .9, xx = (rnd(k + 7) * (W + 40) + yy * .18) % (W + 40) - 20; ctx.moveTo(xx - r, g); ctx.lineTo(xx + r, g); }
        }
        ctx.stroke();
      }
    }
  }
  function snow(t) {
    for (var L = 0; L < 3; L++) {
      var n = 28 - L * 7, sp = 70 - L * 18, r = 3.2 - L * .9;
      ctx.fillStyle = 'rgba(255,255,255,' + (.9 - L * .22) + ')'; ctx.beginPath();
      for (var i = 0; i < n; i++) {
        var y = ((t / 1000 * sp + rnd(i + L * 40) * H) % (H + 10)) - 5;
        var x = rnd(i + L * 40 + 5) * W + Math.sin(t / 900 + i * 1.7 + L) * 12;
        ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, 6.2832);
      }
      ctx.fill();
    }
  }
  function storm(t) {
    var slot = Math.floor(t / 5000), ph = t % 5000;
    clouds(t, 6, true);
    if (ph < 110) { ctx.fillStyle = 'rgba(190,205,255,.22)'; ctx.fillRect(0, 0, W, H); }   // 1コマだけ、うっすら光る
    rain(t, true);
    if (ph < 300 && (slot % 2 === 0 || ph < 140)) {                                           // いなずま
      var x = W * (.25 + rnd(slot + 1) * .5), y = H * .08;
      ctx.strokeStyle = 'rgba(255,240,170,.95)'; ctx.lineWidth = 3; ctx.lineJoin = 'round'; ctx.beginPath(); ctx.moveTo(x, y);
      for (var s = 0; s < 6; s++) { x += (rnd(slot * 7 + s) - .5) * 40; y += H * .09; ctx.lineTo(x, y); }
      ctx.stroke();
    }
  }
  function clearDay(t) {
    var cx = W * .8, cy = H * .2, a0 = t / 9000;
    var g = ctx.createRadialGradient(cx, cy, 0, cx, cy, H * .55);
    g.addColorStop(0, 'rgba(255,214,120,.45)'); g.addColorStop(1, 'rgba(255,214,120,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(255,225,150,.10)';
    for (var i = 0; i < 9; i++) {                       // ゆっくり回る光のすじ
      var a = a0 + i * .698, w = .1;
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.arc(cx, cy, H * 1.3, a, a + w); ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,240,200,.7)';
    for (var m = 0; m < 14; m++) {                      // ふわふわ光のつぶ
      var px = rnd(m) * W + Math.sin(t / 2500 + m) * 10, py = ((rnd(m + 30) * H - t / 1000 * (8 + m % 4 * 4)) % H + H) % H;
      ctx.globalAlpha = .25 + .35 * Math.abs(Math.sin(t / 1300 + m)); ctx.beginPath(); ctx.arc(px, py, 1.6 + m % 3 * .5, 0, 6.2832); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  function clearNight(t) {
    for (var i = 0; i < 70; i++) {                      // またたく星
      ctx.globalAlpha = .25 + .75 * Math.abs(Math.sin(t / (700 + rnd(i) * 1500) + i));
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(rnd(i + 90) * W, rnd(i + 190) * H * .8, .8 + rnd(i + 5) * 1.3, 0, 6.2832); ctx.fill();
    }
    ctx.globalAlpha = 1;
    var ph = (t % 9000) / 9000;                         // 9秒に1回、流れ星
    if (ph < .09) {
      var f = ph / .09, sx = W * (.2 + rnd(Math.floor(t / 9000)) * .5), sy = H * .1, x = sx + f * W * .3, y = sy + f * H * .18;
      var g = ctx.createLinearGradient(x, y, x - 60, y - 22); g.addColorStop(0, 'rgba(255,255,255,.9)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.strokeStyle = g; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 60, y - 22); ctx.stroke();
    }
  }
  function fog(t) {
    for (var i = 0; i < 6; i++) {
      var w = W * .9, x = ((t / 1000 * (8 + i * 3) + i * 140) % (W + w)) - w, y = H * (.12 + i * .13) + Math.sin(t / 1800 + i) * 6;
      var g = ctx.createLinearGradient(x, 0, x + w, 0);
      g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(.5, 'rgba(255,255,255,.16)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g; ctx.fillRect(x, y, w, 26);
    }
  }

  function draw(t) {
    ctx.clearRect(0, 0, W, H);
    if (kind === 'rain') rain(t, false);
    else if (kind === 'storm') storm(t);
    else if (kind === 'snow') snow(t);
    else if (kind === 'fog') fog(t);
    else if (kind === 'clear-day') { clearDay(t); clouds(t, 2, false); }
    else if (kind === 'clear-night') clearNight(t);
    else clouds(t, kind.indexOf('partly') === 0 ? 4 : 7, kind.slice(-5) === 'night');
    frames++;
  }

  function loop(now) {
    raf = 0;
    if (document.hidden || mq.matches) return;
    if (now - last >= 33) { last = now; draw(now); }       // 30コマ/秒まで（電池のため）
    raf = requestAnimationFrame(loop);
  }
  function start() {
    if (raf) return;
    if (document.hidden) return;
    if (mq.matches) { draw(2500); return; }                // 動きをへらす設定: 止まった絵を1枚だけ
    raf = requestAnimationFrame(loop);
  }
  function stop() { if (raf) cancelAnimationFrame(raf); raf = 0; }

  window.addEventListener('resize', function () { resize(); if (!raf) draw(mq.matches ? 2500 : performance.now()); });
  document.addEventListener('visibilitychange', function () { if (document.hidden) stop(); else start(); });
  if (mq.addEventListener) mq.addEventListener('change', function () { stop(); start(); });

  resize();
  window.MWBFX = {
    setKind: function (k) { if (k !== kind) { kind = k; if (!raf) draw(mq.matches ? 2500 : performance.now()); } },
    frames: function () { return frames; },
    running: function () { return !!raf; }
  };
  start();
})();
