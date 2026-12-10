// weather.js : 画面に関係しない部分（天気の読み取り、ひとこと、場所）。
// 本体(M5StickS3)の Weather.ino / Advice.ino と同じ表・同じルール。
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.MWB = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // 場所は市や町の大きさ(0.1度)だけ。住所は持たない。
  var CITIES = [
    { id: 'tokyo',   name: '東京',     lat: 35.7, lon: 139.7 },
    { id: 'yokohama', name: '横浜',    lat: 35.4, lon: 139.6 },
    { id: 'nagoya',  name: '名古屋',   lat: 35.2, lon: 136.9 },
    { id: 'kyoto',   name: '京都',     lat: 35.0, lon: 135.8 },
    { id: 'osaka',   name: '大阪',     lat: 34.7, lon: 135.5 },
    { id: 'kobe',    name: '神戸',     lat: 34.7, lon: 135.2 },
    { id: 'hiroshima', name: '広島',   lat: 34.4, lon: 132.5 },
    { id: 'fukuoka', name: '福岡',     lat: 33.6, lon: 130.4 },
    { id: 'sendai',  name: '仙台',     lat: 38.3, lon: 140.9 },
    { id: 'sapporo', name: '札幌',     lat: 43.1, lon: 141.4 },
    { id: 'naha',    name: '那覇',     lat: 26.2, lon: 127.7 },
    { id: 'hanoi',   name: 'ハノイ',   lat: 21.0, lon: 105.8 },
    { id: 'hcmc',    name: 'ホーチミン', lat: 10.8, lon: 106.7 }
  ];

  function cityById(id) {
    for (var i = 0; i < CITIES.length; i++) if (CITIES[i].id === id) return CITIES[i];
    return CITIES[0];
  }

  // 0.1度に丸める（-0 は 0 にする）
  function roundCoord(v) {
    return Math.floor(v * 10 + 0.5) / 10 + 0;
  }

  function buildUrl(lat, lon) {
    return 'https://api.open-meteo.com/v1/forecast?latitude=' + roundCoord(lat).toFixed(1) +
      '&longitude=' + roundCoord(lon).toFixed(1) +
      '&current=temperature_2m,weather_code,is_day' +
      '&hourly=precipitation_probability&forecast_hours=6' +
      '&daily=temperature_2m_max,temperature_2m_min&forecast_days=1&timezone=auto';
  }

  function num(v) { return typeof v === 'number' && isFinite(v) ? v : null; }
  function first(a) { return Array.isArray(a) ? num(a[0]) : null; }

  // Open-Meteo の返事（もう JSON になったもの）を読む。おかしな値は受けとらない。
  function parseForecast(j) {
    if (!j || typeof j !== 'object' || !j.current || typeof j.current !== 'object') return null;
    var c = j.current;
    var now = num(c.temperature_2m);
    if (now === null || now < -60 || now > 60) return null;
    var code = num(c.weather_code);
    code = code === null ? -1 : Math.trunc(code);

    var rain = 0;
    var arr = j.hourly && j.hourly.precipitation_probability;
    if (Array.isArray(arr)) {
      for (var i = 0; i < arr.length; i++) {
        var n = num(arr[i]);
        if (n !== null && n >= 0 && n <= 100) rain = Math.max(rain, Math.round(n));
      }
    }

    var max = now, min = now;
    if (j.daily && typeof j.daily === 'object') {
      var mx = first(j.daily.temperature_2m_max), mn = first(j.daily.temperature_2m_min);
      if (mx !== null && mx > -60 && mx < 60) max = mx;
      if (mn !== null && mn > -60 && mn < 60) min = mn;
      if (min > max) { var t = min; min = max; max = t; }
    }
    return {
      valid: true, nowC: now, maxC: max, minC: min, rainMax6h: rain, code: code,
      isDay: c.is_day !== 0, time: typeof c.time === 'string' ? c.time : ''
    };
  }

  function weatherText(code) {
    if (code === 0 || code === 1) return '晴れ';
    if (code === 2) return '晴れ時々くもり';
    if (code === 3) return 'くもり';
    if (code === 45 || code === 48) return 'きり';
    if (code >= 51 && code <= 57) return '小雨';
    if (code === 66 || code === 67) return 'みぞれ';
    if (code >= 61 && code <= 65) return '雨';
    if ((code >= 71 && code <= 77) || code === 85 || code === 86) return '雪';
    if (code >= 80 && code <= 82) return 'にわか雨';
    if (code >= 95 && code <= 99) return 'かみなり';
    return '不明';
  }

  // 空のようす。画面の色と絵を決める。
  function skyKind(code, isDay) {
    var d = isDay ? 'day' : 'night';
    if (code === 0 || code === 1) return 'clear-' + d;
    if (code === 2) return 'partly-' + d;
    if (code === 45 || code === 48) return 'fog';
    if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) return 'rain';
    if ((code >= 71 && code <= 77) || code === 85 || code === 86) return 'snow';
    if (code >= 95 && code <= 99) return 'storm';
    return 'cloud-' + d;
  }

  // ひとことの種類。本体の Advice.ino と同じ順番（上が先）。
  function adviceKind(fc) {
    if (!fc || !fc.valid) return 'wait';
    if (fc.rainMax6h >= 60) return 'rain60';
    if (fc.rainMax6h >= 30) return 'rain30';
    if (fc.maxC >= 30) return 'hot';
    if (fc.nowC <= 5) return 'cold';
    return 'calm';
  }
  var ADVICE_TEXT = {
    wait: 'データをまっています',
    rain60: '雨がふりそう。かさを持っていこう',
    rain30: '雨かも。小さいかさがあると安心',
    hot: 'とても暑い日。水をのもう',
    cold: '外はとても寒い。あたたかい服を',
    calm: '今日はおだやか。いい一日を'
  };
  function adviceLocal(fc) { return ADVICE_TEXT[adviceKind(fc)]; }

  // 今日のおすすめ: かさ・上着・水。ひとことと同じ数字から決める（新しいデータは使わない）。
  function todayPicks(fc) {
    if (!fc || !fc.valid) return null;
    var u = fc.rainMax6h >= 60 ? { level: 'need', text: '持っていく' }
      : fc.rainMax6h >= 30 ? { level: 'maybe', text: 'あると安心' } : { level: 'no', text: 'いらない' };
    var j = fc.nowC <= 5 ? { level: 'need', text: 'あたたかく' }
      : fc.nowC <= 15 ? { level: 'maybe', text: 'あると安心' } : { level: 'no', text: 'いらない' };
    var w = fc.maxC >= 30 ? { level: 'need', text: 'のもう' }
      : fc.maxC >= 26 ? { level: 'maybe', text: 'こまめに' } : { level: 'no', text: 'ふつう' };
    return { umbrella: u, jacket: j, water: w };
  }

  // 端末の日付の番号（例 20261211）。お知らせを「1日1回」にするために使う。
  function dayKey(d) { return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate(); }

  // お知らせを出すか決める。雨・暑さ・寒さの日だけ。同じ種類は1日1回。
  // sent は { 種類: その日の番号 }。出すなら { kind, title, body }、出さないなら null。
  function notifyDecision(fc, key, sent, cityName) {
    var kind = adviceKind(fc);
    if (kind === 'wait' || kind === 'calm') return null;
    if (sent && sent[kind] === key) return null;
    return { kind: kind, title: 'マイ天気ボード', body: cityName + ' ' + Math.round(fc.nowC) + '℃：' + ADVICE_TEXT[kind] };
  }

  // 大きい数字と、小さい小数に分ける
  function splitTemp(t) {
    var tenths = Math.round(t * 10);
    var neg = tenths < 0;
    var abs = Math.abs(tenths);
    var i = Math.floor(abs / 10), d = abs % 10;
    return { int: (neg && abs !== 0 ? '-' : '') + i, dec: String(d) };
  }

  function nextDelay(ok) { return ok ? 30 * 60 * 1000 : 5 * 60 * 1000; }

  return {
    CITIES: CITIES, cityById: cityById, roundCoord: roundCoord, buildUrl: buildUrl,
    parseForecast: parseForecast, weatherText: weatherText, skyKind: skyKind,
    adviceKind: adviceKind, adviceLocal: adviceLocal, todayPicks: todayPicks, dayKey: dayKey,
    notifyDecision: notifyDecision, splitTemp: splitTemp, nextDelay: nextDelay
  };
});
