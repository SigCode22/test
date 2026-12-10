// app.js : 画面とつなぎ。天気の読み取りは weather.js。
(function () {
  'use strict';
  var KEY = 'mwb.v1';
  var STALE_MIN = 90;
  var $ = function (id) { return document.getElementById(id); };
  var el = {
    hero: $('hero'), art: $('art'), temp: $('temp'), cond: $('cond'), city: $('city'),
    max: $('max'), min: $('min'), rain: $('rain'), rainbar: $('rainbar'), advice: $('advice'),
    status: $('status'), meta: $('meta'), refresh: $('refresh'), pause: $('pause'),
    notify: $('notify'), notifyTest: $('notifyTest'), notifyHint: $('notifyHint'),
    pU: $('p-umbrella'), pJ: $('p-jacket'), pW: $('p-water')
  };
  var st = {
    cityId: 'tokyo', paused: false, last: null,        // last = { cityId, fc, at }
    error: false, loading: false, online: navigator.onLine !== false,
    reqId: 0, timer: null, entered: false, okNote: '', okTimer: null, sky: '',
    notify: false, sent: {}                             // お知らせ: オン/オフ、種類ごとに最後に出した日
  };

  // ---------- 保存（この端末の中だけ。使えなくても動く）----------
  function store(get, val) {
    try {
      if (get) return window.localStorage.getItem(KEY);
      window.localStorage.setItem(KEY, val);
    } catch (e) { /* 保存できなくても、そのまま動く */ }
    return null;
  }
  function revive(fc) {            // 保存したものも、もう一度ふつうの検査を通す
    if (!fc || typeof fc !== 'object') return null;
    return MWB.parseForecast({
      current: { temperature_2m: fc.nowC, weather_code: fc.code, is_day: fc.isDay ? 1 : 0 },
      hourly: { precipitation_probability: [fc.rainMax6h] },
      daily: { temperature_2m_max: [fc.maxC], temperature_2m_min: [fc.minC] }
    });
  }
  function load() {
    try {
      var j = JSON.parse(store(true) || 'null');
      if (!j || typeof j !== 'object') return;
      st.cityId = MWB.cityById(j.cityId).id;
      st.paused = j.paused === true;
      st.notify = j.notify === true;
      if (j.sent && typeof j.sent === 'object') {
        ['rain60', 'rain30', 'hot', 'cold'].forEach(function (k) { if (typeof j.sent[k] === 'number') st.sent[k] = j.sent[k]; });
      }
      if (j.last && typeof j.last.at === 'number' && isFinite(j.last.at)) {
        var fc = revive(j.last.fc);
        if (fc) st.last = { cityId: MWB.cityById(j.last.cityId).id, fc: fc, at: j.last.at };
      }
    } catch (e) { /* こわれた保存は無視 */ }
  }
  function save() { store(false, JSON.stringify({ cityId: st.cityId, paused: st.paused, last: st.last, notify: st.notify, sent: st.sent })); }

  // ---------- 絵（空のようす）----------
  var SUN = '#f2a33a';
  function cloud(x, y, s, fill, op) {
    return '<g transform="translate(' + x + ' ' + y + ') scale(' + s + ')" fill="' + fill + '" opacity="' + op + '">' +
      '<rect x="30" y="64" width="150" height="46" rx="23"/><circle cx="78" cy="62" r="32"/>' +
      '<circle cx="122" cy="50" r="40"/><circle cx="158" cy="72" r="24"/></g>';
  }
  function sun(cx, cy) {
    return '<circle cx="' + cx + '" cy="' + cy + '" r="84" fill="none" stroke="#fff" stroke-width="3" opacity=".22"/>' +
      '<circle cx="' + cx + '" cy="' + cy + '" r="64" fill="none" stroke="#fff" stroke-width="5" opacity=".34"/>' +
      '<circle cx="' + cx + '" cy="' + cy + '" r="46" fill="' + SUN + '"/>';
  }
  function moon() {
    return '<mask id="mm"><rect width="240" height="200" fill="#fff"/><circle cx="150" cy="68" r="42" fill="#000"/></mask>' +
      '<circle cx="118" cy="86" r="52" fill="#fff1c9" mask="url(#mm)"/>' +
      '<g fill="#fff1c9"><circle cx="196" cy="40" r="3"/><circle cx="214" cy="92" r="2.5"/><circle cx="52" cy="38" r="2.5"/><circle cx="176" cy="150" r="2"/></g>';
  }
  function drops(color) {
    var xs = [64, 98, 132, 166], out = '';
    for (var i = 0; i < xs.length; i++) {
      var y = 150 + (i % 2) * 12;
      out += '<line x1="' + xs[i] + '" y1="' + y + '" x2="' + (xs[i] - 9) + '" y2="' + (y + 28) + '" stroke="' + color + '" stroke-width="7" stroke-linecap="round"/>';
    }
    return out;
  }
  function flakes() {
    var pts = [[70, 156], [104, 172], [138, 156], [172, 172], [88, 188], [154, 190]], out = '<g fill="#fff">';
    for (var i = 0; i < pts.length; i++) out += '<circle cx="' + pts[i][0] + '" cy="' + pts[i][1] + '" r="5"/>';
    return out + '</g>';
  }
  function art(kind) {
    var body;
    switch (kind) {
      case 'clear-day': body = sun(140, 92); break;
      case 'clear-night': body = moon(); break;
      case 'partly-day': body = sun(150, 70) + cloud(10, 54, 1, '#fff', 0.96); break;
      case 'partly-night': body = moon() + cloud(10, 70, 1, '#cfe0f2', 0.95); break;
      case 'rain': body = cloud(20, 20, 1, '#e4eef8', 0.97) + drops('#9fd0f5'); break;
      case 'snow': body = cloud(20, 20, 1, '#f2f7fc', 0.97) + flakes(); break;
      case 'storm': body = cloud(20, 14, 1, '#c9d0ee', 0.97) + '<polygon points="118,112 92,162 116,162 104,198 154,138 128,138 144,112" fill="' + SUN + '"/>'; break;
      case 'fog': body = '<g fill="#fff"><rect x="30" y="52" width="170" height="14" rx="7" opacity=".9"/><rect x="56" y="84" width="170" height="14" rx="7" opacity=".7"/><rect x="24" y="116" width="170" height="14" rx="7" opacity=".9"/><rect x="60" y="148" width="150" height="14" rx="7" opacity=".6"/></g>'; break;
      default: body = cloud(0, 30, 1.05, '#f4f8fc', 0.98) + cloud(70, 0, 0.7, '#cfe0f2', 0.7); // cloud-day / cloud-night
    }
    return '<svg viewBox="0 0 240 200" xmlns="http://www.w3.org/2000/svg" focusable="false">' + body + '</svg>';
  }

  // ---------- 表示 ----------
  function hhmm(ms) {
    var d = new Date(ms);
    return (d.getHours() < 10 ? '0' : '') + d.getHours() + ':' + (d.getMinutes() < 10 ? '0' : '') + d.getMinutes();
  }
  // 文ごとにまとめる。折りかえす時は、文のあいだだけで折れる（1文字だけ残らない）
  function setPhrases(node, text) {
    node.textContent = '';
    var parts = text.split('。');
    for (var i = 0; i < parts.length; i++) {
      if (parts[i] === '') continue;
      var s = document.createElement('span');
      s.className = 'ph';
      s.textContent = parts[i] + (i < parts.length - 1 ? '。' : '');
      node.appendChild(s);
    }
  }
  function setVal(node, text, unit) {
    node.textContent = text;
    if (unit) { var s = document.createElement('small'); s.textContent = unit; node.appendChild(s); }
  }
  function ageText(ms) {
    var m = Math.max(0, Math.round(ms / 60000));
    return m >= 120 ? Math.floor(m / 60) + '時間前' : m + '分前';
  }

  function statusText(shown) {
    var since = shown ? 'いまの表示は ' + hhmm(shown.at) + ' のものです。' : '';
    if (st.paused) return shown ? '通信を止めています。' + since : '通信を止めています。もういちど押すと、天気を取ります。';
    if (!st.online) return 'ネットにつながっていません。つながると自動で更新します。' + since;
    if (st.error) return shown ? '天気が取れませんでした。' + since + '5分後にもう一度ためします。' : '天気が取れませんでした。ネットを確かめて、「今すぐ更新」を押してください。';
    if (shown && Date.now() - shown.at > STALE_MIN * 60000) return '古い表示です（' + ageText(Date.now() - shown.at) + '）。「今すぐ更新」を押してください。';
    return '';
  }

  function render() {
    var city = MWB.cityById(st.cityId);
    if (el.city.value !== city.id) el.city.value = city.id;
    var shown = st.last && st.last.cityId === city.id ? st.last : null;
    var fc = shown ? shown.fc : null;

    var kind = fc ? MWB.skyKind(fc.code, fc.isDay) : 'cloud-day';
    el.hero.setAttribute('data-sky', kind);
    if (window.MWBFX) window.MWBFX.setKind(kind);
    if (kind !== st.sky) { el.art.innerHTML = art(kind); st.sky = kind; }
    if (fc && !st.entered) { st.entered = true; el.art.classList.add('enter'); }

    var intEl = el.temp.querySelector('.int'), decEl = el.temp.querySelector('.dec');
    if (fc) {
      var t = MWB.splitTemp(fc.nowC);
      intEl.textContent = t.int; decEl.textContent = t.dec;
      el.temp.setAttribute('aria-label', 'いまの気温 ' + t.int + '.' + t.dec + '度');
      el.cond.textContent = MWB.weatherText(fc.code);
      setVal(el.max, String(Math.round(fc.maxC)), '℃');
      setVal(el.min, String(Math.round(fc.minC)), '℃');
      setVal(el.rain, String(fc.rainMax6h), '%');
      el.rainbar.style.width = fc.rainMax6h + '%';
    } else {
      intEl.textContent = '--'; decEl.textContent = '';
      el.temp.setAttribute('aria-label', 'いまの気温は、まだわかりません');
      el.cond.textContent = st.loading ? '天気を取っています' : st.paused ? '通信を止めています' : st.error || !st.online ? '天気が取れませんでした' : '天気を取っています';
      setVal(el.max, '--'); setVal(el.min, '--'); setVal(el.rain, '--');
      el.rainbar.style.width = '0%';
    }
    setPhrases(el.advice, MWB.adviceLocal(fc));
    var picks = MWB.todayPicks(fc);
    [['umbrella', el.pU], ['jacket', el.pJ], ['water', el.pW]].forEach(function (p) {
      var v = picks ? picks[p[0]] : null;
      p[1].textContent = v ? v.text : '--';
      p[1].parentNode.setAttribute('data-level', v ? v.level : 'no');
    });
    el.meta.textContent = shown ? '更新 ' + hhmm(shown.at) + '（データ: Open-Meteo）' : 'まだ更新していません';

    var msg = statusText(shown);
    if (msg) { el.status.className = 'status'; setPhrases(el.status, msg); }
    else if (st.okNote) { el.status.className = 'status ok'; setPhrases(el.status, st.okNote); }
    else { el.status.className = 'status'; el.status.textContent = ''; }

    el.pause.setAttribute('aria-checked', st.paused ? 'true' : 'false');
    el.refresh.disabled = st.paused || st.loading;
    el.refresh.classList.toggle('busy', st.loading);
    el.refresh.textContent = st.loading ? '更新しています' : '今すぐ更新';
    el.hero.setAttribute('aria-busy', st.loading ? 'true' : 'false');

    var sup = notifySupported(), allowed = notifyAllowed(), on = st.notify && allowed;
    el.notify.setAttribute('aria-checked', on ? 'true' : 'false');
    el.notify.disabled = !sup;
    el.notifyTest.hidden = !on;
    setPhrases(el.notifyHint, !sup ? 'この画面では、お知らせが使えません。Safariの共有ボタンから「ホーム画面に追加」して、そこから開いてください。'
      : sup && window.Notification.permission === 'denied' ? 'お知らせがブロックされています。iPhoneの設定アプリで、このアプリの通知をゆるしてください。'
      : on ? '雨・暑さ・寒さの日に、1日1回ずつ知らせます。アプリを開いているあいだだけ届きます。'
      : '雨・暑さ・寒さの日に知らせます。アプリを開いているあいだだけ届きます。');
  }

  // ---------- 通信 ----------
  function fetchForecast(city) {
    var ctrl = typeof AbortController === 'function' ? new AbortController() : null;
    var to = setTimeout(function () { if (ctrl) ctrl.abort(); }, 8000);
    return fetch(MWB.buildUrl(city.lat, city.lon), {
      signal: ctrl ? ctrl.signal : undefined, cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer'
    }).then(function (res) {
      if (!res.ok) throw new Error('http ' + res.status);
      return res.text();
    }).then(function (text) {
      if (text.length > 8192) throw new Error('too big');
      var fc = MWB.parseForecast(JSON.parse(text));
      if (!fc) throw new Error('bad data');
      return fc;
    }).then(function (fc) { clearTimeout(to); return fc; }, function (e) { clearTimeout(to); throw e; });
  }

  function schedule(ok) {
    clearTimeout(st.timer);
    if (st.paused) return;
    st.timer = setTimeout(function () { refresh(false); }, MWB.nextDelay(ok));
  }

  function refresh(manual) {
    if (st.paused) { render(); return; }
    st.online = navigator.onLine !== false;
    if (!st.online) { render(); schedule(false); return; }
    var my = ++st.reqId, city = MWB.cityById(st.cityId);
    st.loading = true; st.okNote = ''; render();
    fetchForecast(city).then(function (fc) {
      if (my !== st.reqId) return;
      st.last = { cityId: city.id, fc: fc, at: Date.now() };
      st.error = false; st.loading = false; save();
      if (manual) {
        st.okNote = '更新しました（' + hhmm(st.last.at) + '）';
        clearTimeout(st.okTimer);
        st.okTimer = setTimeout(function () { st.okNote = ''; render(); }, 4000);
      }
      render(); maybeNotify(); schedule(true);
    }, function () {
      if (my !== st.reqId) return;
      st.error = true; st.loading = false; render(); schedule(false);
    });
  }

  // ---------- お知らせ（アプリを開いているあいだだけ届く）----------
  function notifySupported() { return typeof window.Notification === 'function'; }
  function notifyAllowed() { return notifySupported() && window.Notification.permission === 'granted'; }
  function legacyShow(title, opts) { try { new window.Notification(title, opts); } catch (e) { /* 出せなくても動く */ } }
  function showNote(title, body, tag) {
    var opts = { body: body, tag: tag, icon: 'icon-192.png', lang: 'ja' };
    if ('serviceWorker' in navigator && navigator.serviceWorker.ready) {
      // 準備ができるまで少し待つ（1.5秒）。だめなら古い出し方にもどす。
      var wait = new Promise(function (res) { setTimeout(function () { res(null); }, 1500); });
      return Promise.race([navigator.serviceWorker.ready, wait]).then(function (r) {
        if (r && typeof r.showNotification === 'function') return r.showNotification(title, opts);
        legacyShow(title, opts);
      }).catch(function () { legacyShow(title, opts); });
    }
    legacyShow(title, opts);
    return Promise.resolve();
  }
  function maybeNotify() {
    var city = MWB.cityById(st.cityId);
    var fc = st.last && st.last.cityId === city.id ? st.last.fc : null;
    if (!st.notify || !notifyAllowed() || st.paused || !fc) return;
    var key = MWB.dayKey(new Date());
    var d = MWB.notifyDecision(fc, key, st.sent, city.name);
    if (!d) return;
    var kept = {};                                   // 今日の分だけ残す
    Object.keys(st.sent).forEach(function (k) { if (st.sent[k] === key) kept[k] = key; });
    kept[d.kind] = key; st.sent = kept; save();
    showNote(d.title, d.body, 'mwb-' + d.kind);
  }
  function askPermission() {
    return new Promise(function (resolve) {
      try {
        var r = window.Notification.requestPermission(resolve);   // 古い形（コールバック）
        if (r && typeof r.then === 'function') r.then(resolve);   // 新しい形（Promise）
      } catch (e) { resolve('denied'); }
    });
  }

  // ---------- 操作 ----------
  function init() {
    for (var i = 0; i < MWB.CITIES.length; i++) {
      var o = document.createElement('option');
      o.value = MWB.CITIES[i].id; o.textContent = MWB.CITIES[i].name;
      el.city.appendChild(o);
    }
    load();
    el.city.addEventListener('change', function () {
      st.cityId = MWB.cityById(el.city.value).id; st.error = false; save(); render(); refresh(false);
    });
    document.addEventListener('pointerdown', function (e) {         // 押した場所から波を広げる
      var b = e.target.closest && e.target.closest('.btn');
      if (!b || b.disabled || (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)) return;
      var r = b.getBoundingClientRect(), d = Math.max(r.width, r.height) * 2, s = document.createElement('span');
      s.className = 'rip'; s.style.width = s.style.height = d + 'px';
      s.style.left = (e.clientX - r.left - d / 2) + 'px'; s.style.top = (e.clientY - r.top - d / 2) + 'px';
      b.appendChild(s); setTimeout(function () { if (s.parentNode) s.parentNode.removeChild(s); }, 650);
    });
    el.refresh.addEventListener('click', function () { refresh(true); });
    el.pause.addEventListener('click', function () {
      st.paused = !st.paused; save();
      if (st.paused) { st.reqId++; st.loading = false; clearTimeout(st.timer); render(); }
      else { st.error = false; render(); refresh(true); }
    });
    el.notify.addEventListener('click', function () {
      if (!notifySupported()) { render(); return; }
      if (st.notify && notifyAllowed()) { st.notify = false; save(); render(); return; }
      askPermission().then(function (perm) {
        st.notify = perm === 'granted'; save(); render();
        if (st.notify) maybeNotify();
      });
    });
    el.notifyTest.addEventListener('click', function () {
      showNote('マイ天気ボード', 'これは、ためしの通知です。', 'mwb-test');
    });
    window.addEventListener('online', function () { st.online = true; render(); refresh(false); });
    window.addEventListener('offline', function () { st.online = false; render(); });
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState !== 'visible' || st.paused) return;
      var city = MWB.cityById(st.cityId);
      var fresh = st.last && st.last.cityId === city.id && Date.now() - st.last.at < 30 * 60000;
      if (!fresh && !st.loading) refresh(false); else render();
    });
    if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
      navigator.serviceWorker.register('sw.js').catch(function () { /* なくても動く */ });
    }
    render();
    if (!st.paused) refresh(false);
  }
  init();
})();
