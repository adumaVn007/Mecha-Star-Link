/* wm-live.js — "Thời gian & Sống" cho Worldmap Studio: mùa (đổi màu nền + công trình + tuyết), lịch, và mô phỏng nội thành sống (chỉ XEM THỬ).
   Không ghi gì vào dữ liệu bản đồ. Tắt = Studio y như cũ. Logic dùng chung js/wm/wm-living.js; vẽ công trình sống trong wm-compound.js (WMR.live). */
(function (g) {
  'use strict';
  var S = g.WMS, WMR = g.WMR, WML = g.WML; if (!S || !WMR || !WML) return;
  var $ = S.$;
  var L = S.live = { on: false, real: true, mday: 45, season: true, sim: true, day: 45, seed: 777, playing: false, speed: 5, acc: 0, last: 0, cities: {}, liveSub: {}, livePlots: {} };
  WML.useRealCalendar(L.real);
  var LIVE_OBJ = { sub: L.liveSub, plots: L.livePlots };
  /* tông phủ lên NỀN đất theo mùa (rgb 0..1, alpha) — công trình/tường dùng bảng riêng trong wm-compound */
  var SEA = [[.51, .82, .47, .09], [1, .84, .35, .1], [.86, .5, .2, .22], [.78, .86, .96, .16]];
  function strHash(s) { var h = 2166136261 | 0, i; s = String(s); for (i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h | 0; }
  function snowAmt(D) { return D.season === 3 ? (D.month === 10 ? .55 : D.month === 11 ? .9 : .75) : 0; }

  /* gọi mỗi khung hình trước khi vẽ nền: cập nhật ngày, bật/tắt mùa, trả về tham số cho shader nền */
  S.liveBegin = function (now) {
    if (!L.on) { WMR.setSeason(null); WMR.live = null; return null; }
    if (L.real) { var rd = WML.realDay(); if (rd !== L.day) { L.day = rd; } syncUI(); }
    else if (L.playing) { var dt = L.last ? Math.min(.25, (now - L.last) / 1000) : 0; L.acc += dt * L.speed; var n = Math.floor(L.acc); if (n > 0) { L.acc -= n; L.day = L.mday = (L.day + n) % 720; syncUI(); } }
    L.last = now;
    var D = WML.date(L.day), sn = snowAmt(D);
    if (L.season) WMR.setSeason(D.season, sn); else WMR.setSeason(null);
    WMR.live = L.sim ? LIVE_OBJ : null;
    return L.season ? { seaT: SEA[D.season], snow: sn } : { seaT: [0, 0, 0, 0], snow: 0 };
  };

  /* gọi trước khi vẽ nội thành của địa điểm p: đảm bảo có "thành sống" khớp với dữ liệu hiện tại, tua tới ngày hiện tại */
  S.liveFor = function (p) {
    if (!L.on || !L.sim || !p || !p.id) return;
    var e = L.cities[p.id];
    if (!e || e.sub !== (p.sub || null) || e.w !== p.w || e.h !== p.h || e.kind !== p.kind || e.ring !== p.ring || e.seed !== L.seed || e.x !== p.x || e.y !== p.y) {
      var keep = WMR.live; WMR.live = null; var I = WMR.interior(p); WMR.live = keep; if (!I) return;
      e = L.cities[p.id] = { sub: p.sub || null, w: p.w, h: p.h, kind: p.kind, ring: p.ring, seed: L.seed, x: p.x, y: p.y, city: WML.makeCity((L.seed ^ strHash(p.id)) | 0, I.cells.filter(function (c) { return !c.part; }), null), base: I.map, day: 0 };
    }
    if (e.day === L.day && L.livePlots[p.id] === e.city.plots) return;
    if (L.day < e.city.day) rebuild(e, p);
    WML.advanceCity(e.city, L.day); e.day = L.day;
    var sub = {}, k, q, bc; for (k in e.city.plots) { q = e.city.plots[k]; sub[k] = { fn: q.fn, lock: q.lock ? 1 : 0 }; bc = e.base && e.base[k]; if (bc && bc.fn === q.fn) { if (bc.bid) sub[k].b = bc.bid; if (bc.dir) sub[k].dir = bc.dir; if (bc.deco) sub[k].deco = bc.deco; } }
    L.liveSub[p.id] = sub; L.livePlots[p.id] = e.city.plots;
  };
  function rebuild(e, p) { var keep = WMR.live; WMR.live = null; var I = WMR.interior(p); WMR.live = keep; e.base = I.map; e.city = WML.makeCity(e.city.seed, I.cells.filter(function (c) { return !c.part; }), null); return e.city; }

  function reset() { L.cities = {}; Object.keys(L.liveSub).forEach(function (k) { delete L.liveSub[k]; delete L.livePlots[k]; }); S.redraw(); }
  S.liveReset = reset;

  /* ---- giao diện: nút "🕒 Thời gian" + thanh dưới viewport ---- */
  function build() {
    var vp = $('#vp'), bar = $('#vpbar'); if (!vp || !bar || $('#tbar')) return;
    var b = document.createElement('button'); b.id = 'bTime'; b.textContent = '🕒 Thời gian'; b.title = 'Xem thử mùa / lịch / thành sống (không ghi dữ liệu)'; bar.appendChild(b);
    var t = document.createElement('div'); t.id = 'tbar'; t.style.display = 'none';
    t.innerHTML = '<b id="tDate"></b><label title="Lấy ngày/mùa theo đồng hồ thật (UTC+7), mọi người thấy giống nhau"><input type="checkbox" id="tReal" checked> ⏱ Giờ thật</label><span class="sg"><button data-s="0" title="Xuân">🌸</button><button data-s="1" title="Hạ">☀️</button><button data-s="2" title="Thu">🍂</button><button data-s="3" title="Đông">❄️</button></span>' +
      '<input type="range" id="tDay" min="0" max="719" value="45"><button id="tPlay" title="Chạy / dừng">▶</button><select id="tSpd"><option value="1">1 ngày/s</option><option value="5" selected>5 ngày/s</option><option value="15">15 ngày/s</option><option value="40">40 ngày/s</option></select>' +
      '<label><input type="checkbox" id="tSea" checked> Mùa</label><label><input type="checkbox" id="tSim" checked> Thành sống</label><label>seed <input type="number" id="tSeed" value="777"></label><small>👁 xem thử, không lưu</small>';
    vp.appendChild(t);
    b.onclick = function () { L.on = !L.on; b.classList.toggle('on', L.on); t.style.display = L.on ? 'flex' : 'none'; if (!L.on) { L.playing = false; } syncUI(); S.redraw(); };
    $('#tReal').onchange = function () { L.real = this.checked; WML.useRealCalendar(L.real); L.playing = false; L.day = L.real ? WML.realDay() : L.mday; reset(); syncUI(); };
    $('#tDay').oninput = function () { L.day = L.mday = +this.value; syncUI(); S.redraw(); };
    $('#tPlay').onclick = function () { L.playing = !L.playing; L.last = 0; syncUI(); S.redraw(); };
    $('#tSpd').onchange = function () { L.speed = +this.value; };
    $('#tSea').onchange = function () { L.season = this.checked; S.redraw(); };
    $('#tSim').onchange = function () { L.sim = this.checked; S.redraw(); };
    $('#tSeed').onchange = function () { L.seed = +this.value | 0; reset(); };
    [].forEach.call(t.querySelectorAll('[data-s]'), function (x) { x.onclick = function () { var s = +x.dataset.s, cur = L.day % 360, base = L.day - cur, d = s * 90 + 45; L.day = L.mday = (base + d < L.day ? (base + 360 + d) : base + d) % 720; syncUI(); S.redraw(); }; });
  }
  function syncUI() {
    var D = WML.date(L.day), el = $('#tDate'); if (!el) return;
    if (L.real) { var c = WML.realClock(), p2 = function (n) { return (n < 10 ? '0' : '') + n; }; el.textContent = '⏱ ' + p2(D.day) + '/' + p2(D.rmonth) + '/' + D.year + ' ' + p2(c.h) + ':' + p2(c.m) + ' · ' + D.seasonName; }
    else el.textContent = 'Năm ' + D.year + ' · T' + D.month + ' · N' + D.day + ' · ' + D.seasonName;
    var rl = !!L.real; ['tDay', 'tPlay', 'tSpd'].forEach(function (id) { var e2 = $('#' + id); if (e2) e2.disabled = rl; }); [].forEach.call(document.querySelectorAll('#tbar [data-s]'), function (b2) { b2.disabled = rl; });
    var tr = $('#tReal'); if (tr && tr.checked !== rl) tr.checked = rl;
    var dd = $('#tDay'); if (dd && +dd.value !== L.day) dd.value = L.day; var pl = $('#tPlay'); if (pl) pl.textContent = L.playing ? '⏸' : '▶';
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', build); else build();
  setTimeout(function () { build(); syncUI(); }, 0);
})(typeof window != 'undefined' ? window : globalThis);
