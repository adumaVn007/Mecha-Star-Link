/* wm-living.js — LOGIC THUẦN của "địa hình sống": ô đất có trạng thái + sự kiện theo mùa/tháng/ngày.
   Không dính DOM/canvas → dùng chung demo, game, và port được sang backend (Node).
   Tất định: kết quả chỉ phụ thuộc (seed ô, ngày) → mọi client/server ra cùng kết quả, replay được.
   Thiết kế: claude/msl-worldmap-living-terrain-design.md (project). */
(function (g) {
  'use strict';
  var WML = {};

  /* ---------- lịch game: 12 tháng × 30 ngày; 3 tháng 1 mùa ---------- */
  WML.DAYS_PER_MONTH = 30; WML.MONTHS = 12;
  WML.SEASONS = ['xuân', 'hạ', 'thu', 'đông'];
  /* LỊCH THẬT (giờ thật): bật bằng WML.useRealCalendar(true). dayIdx = số ngày kể từ WML.REAL_EPOCH (theo múi giờ cố định REAL_TZ để mọi client/server ra cùng kết quả).
     Mùa theo tháng dương lịch bán cầu Bắc: Xuân T3–5, Hạ T6–8, Thu T9–11, Đông T12–2. `month` vẫn là tháng 1..12 CỦA MÙA (T3 = 1 … T2 = 12) nên mọi logic cũ (mùa, snowAmt) chạy y nguyên;
     tháng/ngày/năm dương lịch nằm ở rmonth/day/year. Lịch game 12×30 vẫn là mặc định (demo, xem thử kéo ngày). */
  WML.REAL_EPOCH = Date.UTC(2026, 0, 1); WML.REAL_TZ = 7; WML.REAL = false;
  WML.useRealCalendar = function (on) { WML.REAL = !!on; };
  WML.nowMs = function () { return Date.now(); };               /* test/ép giờ: gán lại hàm này */
  WML.realDay = function (ms) { if (ms == null) ms = WML.nowMs(); return Math.max(0, Math.floor((ms + WML.REAL_TZ * 3600000 - WML.REAL_EPOCH) / 86400000)); };
  WML.realClock = function (ms) { if (ms == null) ms = WML.nowMs(); var t = new Date(ms + WML.REAL_TZ * 3600000); return { h: t.getUTCHours(), m: t.getUTCMinutes(), s: t.getUTCSeconds() }; };
  WML.date = function (dayIdx) {
    var d = Math.max(0, dayIdx | 0), dm = WML.DAYS_PER_MONTH, mo, year, month;
    if (WML.REAL) {
      var t = new Date(WML.REAL_EPOCH + d * 86400000), rm = t.getUTCMonth() + 1; month = ((rm - 3 + 12) % 12);
      return { idx: d, year: t.getUTCFullYear(), month: month + 1, rmonth: rm, day: t.getUTCDate(), season: Math.floor(month / 3), seasonName: WML.SEASONS[Math.floor(month / 3)], real: true };
    }
    mo = Math.floor(d / dm); year = Math.floor(mo / WML.MONTHS); month = mo % WML.MONTHS;
    return { idx: d, year: year + 1, month: month + 1, rmonth: month + 1, day: (d % dm) + 1, season: Math.floor(month / 3), seasonName: WML.SEASONS[Math.floor(month / 3)] };
  };

  /* ---------- random tất định ---------- */
  function hash(a, b, c, d) {
    var h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul(c | 0, 2147483647) ^ Math.imul(d | 0, 1274126177);
    h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296;
  }
  WML.rand = hash;

  /* ---------- loại địa hình: tài nguyên mặc định + độ phì nền ---------- */
  WML.TERRAIN = {
    grass: { name: 'Đồng cỏ', res: 'herb', max: 40, fert: 55, veg: 'bush' },
    forest: { name: 'Rừng', res: 'wood', max: 80, fert: 65, veg: 'tree' },
    farm: { name: 'Ruộng', res: 'food', max: 60, fert: 70, veg: 'crop' },
    rock: { name: 'Núi đá', res: 'ore', max: 30, fert: 50, veg: 'rockveg' },
    swamp: { name: 'Đầm lầy', res: 'herb', max: 30, fert: 50, veg: 'reed' },
    /* patch-6: các loại đất còn lại của bản đồ — "tĩnh" (fixed): không xu hướng mùa, không sự kiện (không loại nào nằm trong EVENTS[].terrain), để MỌI ô trên map đều có dữ liệu ô hợp lệ */
    herb: { name: 'Linh thảo', res: 'herb', max: 30, fert: 60, veg: 'bush' },
    sand: { name: 'Cát', res: null, max: 0, fert: 12, veg: 'none', fixed: true },
    snow: { name: 'Tuyết', res: null, max: 0, fert: 10, veg: 'none', fixed: true },
    road: { name: 'Đường', res: null, max: 0, fert: 0, veg: 'none', fixed: true },
    ruin: { name: 'Phế tích', res: null, max: 0, fert: 20, veg: 'none', fixed: true }
  };
  /* khoá loại đất của TILE worldmap (WM.TERRAIN[].k) → khoá WML.TERRAIN; null = ô không mô phỏng (nước, tường) */
  WML.simKey = function (tileKey) { return tileKey === 'water' || tileKey === 'wall' ? null : (WML.TERRAIN[tileKey] ? tileKey : 'grass'); };
  WML.RES_NAME = { herb: 'Dược liệu', wood: 'Gỗ', food: 'Thực phẩm', ore: 'Quặng' };
  WML.STATE_NAME = { normal: 'Bình thường', barren: 'Cằn cỗi', ruined: 'Bị phá' };

  /* ---------- bảng sự kiện (dữ liệu, không viết cứng) ----------
     seasons: mùa 0..3 được phép · terrain: loại đất · weight: trọng số · cd: ngày nghỉ trước khi lặp lại
     cond: điều kiện (fertMin/fertMax/state) · fx: tác động · obj/objDays: vật thể hiện trên ô */
  WML.EVENTS = [
    { id: 'spring_rain', name: 'Mưa xuân', seasons: [0], terrain: ['grass', 'forest', 'farm', 'swamp'], weight: 6, cd: 20, fx: { fert: +16 }, log: 'Mưa xuân thấm đất, đất phì nhiêu hơn.' },
    { id: 'drought', name: 'Hạn hán', seasons: [1], terrain: ['grass', 'forest', 'farm'], weight: 5, cd: 40, fx: { fert: -16 }, log: 'Nắng hạn kéo dài, đất khô nứt.' },
    { id: 'locusts', name: 'Châu chấu', seasons: [1, 2], terrain: ['farm'], weight: 3, cd: 60, cond: { fertMin: 30 }, fx: { fert: -25, res: -0.6 }, obj: 'locust', objDays: 4, log: 'Châu chấu tràn qua ruộng.' },
    { id: 'wildfire', name: 'Cháy rừng', seasons: [1, 2], terrain: ['forest', 'grass'], weight: 1.4, cd: 120, cond: { fertMax: 45, notState: 'ruined' }, fx: { fert: -60, state: 'ruined', resSet: 0 }, obj: 'fire', objDays: 3, log: 'Lửa lan qua ô đất, cây cối cháy rụi.' },
    { id: 'harvest', name: 'Mùa gặt', seasons: [2], terrain: ['farm'], weight: 7, cd: 80, cond: { fertMin: 40 }, fx: { res: +0.5, fert: -8 }, obj: 'sheaf', objDays: 6, log: 'Lúa chín vàng, thu hoạch dồi dào.' },
    { id: 'ore_vein', name: 'Mỏ lộ thiên', seasons: [0, 1, 2, 3], terrain: ['rock'], weight: 4, cd: 90, cond: { notState: 'ruined' }, fx: { res: +0.7 }, obj: 'ore', objDays: 15, log: 'Mạch quặng lộ ra sau trận mưa đá lở.' },
    { id: 'herb_bloom', name: 'Linh thảo nở', seasons: [0, 1], terrain: ['grass', 'forest', 'swamp'], weight: 4, cd: 45, cond: { fertMin: 50 }, fx: { res: +0.6 }, obj: 'herb', objDays: 10, log: 'Linh thảo nở rộ, dược liệu mọc lên.' },
    { id: 'timber', name: 'Cây gỗ lớn', seasons: [0, 1], terrain: ['forest'], weight: 3, cd: 70, cond: { fertMin: 55 }, fx: { res: +0.4 }, log: 'Rừng sinh trưởng mạnh, nhiều gỗ quý.' },
    { id: 'merchant', name: 'Thương nhân ghé qua', seasons: [0, 1, 2], terrain: ['grass', 'farm'], weight: 1.4, cd: 25, fx: {}, obj: 'merchant', objDays: 3, log: 'Một đoàn thương nhân dừng chân (gặp gỡ).' },
    { id: 'relic', name: 'Phát hiện di tích', seasons: [0, 1, 2, 3], terrain: ['rock', 'grass', 'swamp'], weight: .6, cd: 150, fx: {}, obj: 'relic', objDays: 12, log: 'Một bia đá cổ lộ ra khỏi mặt đất (sự kiện gặp gỡ).' },
    { id: 'flood', name: 'Lũ mùa', seasons: [0, 1], terrain: ['swamp', 'farm'], weight: 2, cd: 60, fx: { fert: +8, res: -0.3 }, obj: 'flood', objDays: 4, log: 'Nước lũ phủ ô đất rồi rút, bồi thêm phù sa.' },
    { id: 'frost', name: 'Sương giá', seasons: [3], terrain: ['grass', 'forest', 'farm'], weight: 4, cd: 30, fx: { fert: -6 }, log: 'Sương giá làm đất cằn đi.' }
  ];
  var EVT = {}; WML.EVENTS.forEach(function (e) { EVT[e.id] = e; }); WML.EVENT = EVT;

  /* ---------- ô ---------- */
  WML.makeCell = function (x, y, terrain, seed) {
    var T = WML.TERRAIN[terrain] || WML.TERRAIN.grass, s = (seed | 0) ^ Math.imul(x + 1, 73856093) ^ Math.imul(y + 1, 19349663);
    return {
      x: x, y: y, terrain: terrain, seed: s | 0, fertility: Math.round(T.fert + (hash(s, 1, 2, 3) - .5) * 20), state: 'normal',
      res: { type: T.res, amount: Math.round(T.max * (.5 + hash(s, 4, 5, 6) * .4)), max: T.max }, obj: null, cd: {}, log: [], lastDay: 0, ruinedAt: -1
    };
  };
  WML.level = function (c) { return c.state === 'ruined' ? 'ruined' : (c.terrain === 'rock' || (WML.TERRAIN[c.terrain] || {}).fixed) ? 'normal' : c.fertility >= 72 ? 'lush' : c.fertility >= 32 ? 'normal' : 'barren'; };
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function push(c, day, text, id) { c.log.push({ day: day, text: text, id: id || null }); if (c.log.length > 60) c.log.shift(); }

  /* một ngày trôi qua trên 1 ô: xu hướng mùa → hồi tài nguyên (đầu tháng) → hết hạn vật thể → tung sự kiện */
  WML.stepCell = function (c, dayIdx, force) {
    var D = WML.date(dayIdx), T = WML.TERRAIN[c.terrain] || WML.TERRAIN.grass, s = c.seed, evFired = null;
    var fixed = !!T.fixed;
    if (c.terrain !== 'rock' && !fixed) c.fertility = clamp(c.fertility + [+.28, -.12, +.1, -.1][D.season], 0, 100);   /* xu hướng theo mùa */
    if (c.state === 'ruined') {
      c.fertility = Math.min(c.fertility, 25);
      if (c.ruinedAt >= 0 && dayIdx - c.ruinedAt >= 45) { c.state = 'normal'; c.ruinedAt = -1; c.fertility = 18; push(c, dayIdx, 'Cỏ non mọc lại trên đất cháy.', 'recover'); }
    }
    if (c.state === 'normal' && c.fertility < 20 && c.terrain !== 'rock' && !fixed) { c.state = 'barren'; push(c, dayIdx, 'Đất đã cằn cỗi.', 'barren'); }
    else if (c.state === 'barren' && c.fertility >= 32) { c.state = 'normal'; push(c, dayIdx, 'Đất hồi phục, hết cằn cỗi.', 'heal'); }
    if (D.day === 1 && c.state !== 'ruined') {                                                          /* hồi tài nguyên đầu tháng */
      var rate = c.state === 'barren' ? .04 : .12 + c.fertility / 100 * .08; c.res.amount = Math.min(c.res.max, Math.round(c.res.amount + c.res.max * rate));
    }
    if (c.obj && dayIdx >= c.obj.until) c.obj = null;
    /* sự kiện: mỗi ngày ~5% có thể xảy ra 1 sự kiện (trọng số + điều kiện) */
    var roll = hash(s, dayIdx, 77, 0);
    if (force || roll < .05) {
      var pool = WML.EVENTS.filter(function (e) {
        if (e.seasons.indexOf(D.season) < 0 || e.terrain.indexOf(c.terrain) < 0) return false;
        if (c.cd[e.id] != null && dayIdx - c.cd[e.id] < e.cd) return false;
        var q = e.cond; if (q) { if (q.fertMin != null && c.fertility < q.fertMin) return false; if (q.fertMax != null && c.fertility > q.fertMax) return false; if (q.notState && c.state === q.notState) return false; }
        return true;
      }), tot = 0, i; pool.forEach(function (e) { tot += e.weight; });
      if (pool.length) {
        var pick = hash(s, dayIdx, 88, 1) * tot; for (i = 0; i < pool.length; i++) { pick -= pool[i].weight; if (pick <= 0) break; } evFired = pool[Math.min(i, pool.length - 1)];
        WML.applyEvent(c, evFired, dayIdx);
      }
    }
    c.lastDay = dayIdx; return evFired;
  };
  WML.applyEvent = function (c, e, dayIdx) {
    var fx = e.fx || {};
    if (fx.fert) c.fertility = clamp(c.fertility + fx.fert, 0, 100);
    if (fx.res) c.res.amount = clamp(Math.round(c.res.amount + c.res.max * fx.res), 0, c.res.max);
    if (fx.resSet != null) c.res.amount = fx.resSet;
    if (fx.state) { c.state = fx.state; if (fx.state === 'ruined') c.ruinedAt = dayIdx; }
    if (e.obj) c.obj = { type: e.obj, until: dayIdx + (e.objDays || 5), ev: e.id };
    c.cd[e.id] = dayIdx; push(c, dayIdx, e.name + ': ' + e.log, e.id);
  };

  /* ---------- thế giới nhỏ (demo / backend dùng chung) ---------- */
  WML.makeWorld = function (w, h, terrainAt, seed) {
    var cells = [], x, y; for (y = 0; y < h; y++) for (x = 0; x < w; x++) cells.push(WML.makeCell(x, y, terrainAt(x, y), seed));
    return { w: w, h: h, seed: seed | 0, day: 0, cells: cells };
  };
  WML.advance = function (W, toDay, onEvent) {
    while (W.day < toDay) { W.day++; for (var i = 0; i < W.cells.length; i++) { var e = WML.stepCell(W.cells[i], W.day); if (e && onEvent) onEvent(W.cells[i], e, W.day); } }
  };
  WML.signature = function (W) {   /* băm trạng thái để kiểm tra tính tất định */
    var h = 2166136261 | 0, i, c, t; for (i = 0; i < W.cells.length; i++) {
      c = W.cells[i]; t = c.terrain + c.fertility.toFixed(2) + c.state + c.res.amount + (c.obj ? c.obj.type : '') + c.log.length;
      for (var k = 0; k < t.length; k++) h = Math.imul(h ^ t.charCodeAt(k), 16777619);
    } return (h >>> 0).toString(16);
  };

  /* ============ NỘI THÀNH SỐNG: ô nhỏ (plot) tự phát triển — clan xây, cháy nhà, thương nhân, lễ hội… ============
     city = { seed, day, plots:{ "a,b": { fn, lock, ruined, ruinedAt, obj, cd, log } }, log:[] }
     (a,b) = chỉ số ô nhỏ trong địa điểm (khớp WMR.interior). Tất định theo (seed, ngày, ô). */
  var BUILD_FN = [['house', 40], ['shop', 20], ['storage', 10], ['forge', 8], ['alchemy', 6], ['tavern', 8], ['school', 4], ['barracks', 4]];
  WML.CITY_EVENTS = [
    { id: 'clan_build', name: 'Clan xây dựng', seasons: [0, 1, 2], fns: ['empty'], weight: 3.2, cd: 30, log: 'Chủ clan dựng công trình mới trên đất trống.' },
    { id: 'garden_grow', name: 'Cây mọc', seasons: [0], fns: ['empty'], weight: 1.4, cd: 40, log: 'Đất trống mọc cây xanh.' },
    { id: 'garden_clear', name: 'Dọn vườn', seasons: [0, 1, 2, 3], fns: ['garden'], weight: .7, cd: 60, log: 'Vườn cây bị chặt, trả lại đất trống.' },
    { id: 'abandon', name: 'Bỏ hoang', seasons: [3], fns: ['house', 'shop'], weight: .5, cd: 90, log: 'Công trình bị bỏ hoang, dỡ thành đất trống.' },
    { id: 'fire', name: 'Cháy nhà', seasons: [1, 2, 3], fns: ['house', 'shop', 'storage', 'tavern', 'forge', 'barracks', 'school', 'alchemy'], weight: .25, cd: 120, log: 'Hỏa hoạn thiêu rụi công trình.' },
    { id: 'merchant', name: 'Thương nhân ghé', seasons: [0, 1, 2], fns: ['shop', 'market', 'tavern', 'vanbao'], weight: 2.4, cd: 10, obj: 'merchant', objDays: 3, log: 'Đoàn thương nhân tới giao dịch.' },
    { id: 'festival', name: 'Lễ hội đèn lồng', seasons: [0, 2], fns: ['market', 'tavern', 'auction'], weight: 2.2, cd: 30, obj: 'lantern', objDays: 5, log: 'Treo đèn lồng mở hội.' }
  ];
  WML.makeCity = function (seed, cells, presets) {
    var city = { seed: seed | 0, day: 0, plots: {}, log: [] };
    cells.forEach(function (c) {
      if (c.fn === 'road' || c.fn === 'keep') return;
      var k = c.a + ',' + c.b, o = presets && presets[k];
      city.plots[k] = { fn: o ? o.fn : c.fn, lock: (o ? o.lock : c.lock) ? 1 : 0, ruined: 0, ruinedAt: -1, obj: null, cd: {}, log: [] };
    }); return city;
  };
  function keyHash(k) { var h = 0, i; for (i = 0; i < k.length; i++) h = (Math.imul(h, 31) + k.charCodeAt(i)) | 0; return h; }
  WML.applyCityEvent = function (city, key, e, dayIdx) {
    var pl = city.plots[key], D = WML.date(dayIdx), kh = keyHash(key);
    if (e.id === 'clan_build') { var tot = 0, r, i; BUILD_FN.forEach(function (b) { tot += b[1]; }); r = hash(city.seed ^ kh, dayIdx, 5, 1) * tot; for (i = 0; i < BUILD_FN.length; i++) { r -= BUILD_FN[i][1]; if (r <= 0) break; } pl.fn = BUILD_FN[Math.min(i, BUILD_FN.length - 1)][0]; pl.obj = { type: 'scaffold', until: dayIdx + 6 }; }
    else if (e.id === 'garden_grow') pl.fn = 'garden';
    else if (e.id === 'garden_clear' || e.id === 'abandon') pl.fn = 'empty';
    else if (e.id === 'fire') { pl.ruined = 1; pl.ruinedAt = dayIdx; pl.obj = { type: 'fire', until: dayIdx + 3 }; }
    else if (e.obj) pl.obj = { type: e.obj, until: dayIdx + (e.objDays || 4) };
    pl.cd[e.id] = dayIdx; var line = { day: dayIdx, text: e.name + ': ' + e.log, key: key, id: e.id }; pl.log.push(line); if (pl.log.length > 30) pl.log.shift(); city.log.push(line); if (city.log.length > 300) city.log.shift();
  };
  WML.stepCity = function (city, dayIdx, onEvent) {
    var D = WML.date(dayIdx), keys = Object.keys(city.plots), i, j;
    for (i = 0; i < keys.length; i++) {
      var key = keys[i], pl = city.plots[key], kh = keyHash(key);
      if (pl.obj && dayIdx >= pl.obj.until) pl.obj = null;
      if (pl.ruined && dayIdx - pl.ruinedAt >= 25) { pl.ruined = 0; pl.ruinedAt = -1; pl.fn = 'empty'; pl.obj = null; var ln = { day: dayIdx, text: 'Dọn đất sau hỏa hoạn: thành đất trống.', key: key, id: 'cleared' }; pl.log.push(ln); city.log.push(ln); continue; }
      if (pl.ruined) continue;
      var pool = WML.CITY_EVENTS.filter(function (e) { return e.seasons.indexOf(D.season) >= 0 && e.fns.indexOf(pl.fn) >= 0 && !(pl.lock && e.id !== 'merchant' && e.id !== 'festival') && !(pl.cd[e.id] != null && dayIdx - pl.cd[e.id] < e.cd); });
      if (!pool.length) continue;
      var tot = 0, pick; pool.forEach(function (e) { tot += e.weight; });
      if (hash(city.seed ^ kh, dayIdx, 33, 2) >= Math.min(.5, tot * .004)) continue;   /* xác suất/ngày/ô = tổng trọng số × 0.4% */
      pick = hash(city.seed ^ kh, dayIdx, 44, 3) * tot;
      for (j = 0; j < pool.length; j++) { pick -= pool[j].weight; if (pick <= 0) break; }
      var ev = pool[Math.min(j, pool.length - 1)]; WML.applyCityEvent(city, key, ev, dayIdx); if (onEvent) onEvent(key, ev, dayIdx);
    }
    city.day = dayIdx;
  };
  WML.advanceCity = function (city, toDay, onEvent) { while (city.day < toDay) WML.stepCity(city, city.day + 1, onEvent); };
  WML.citySignature = function (city) { var h = 2166136261 | 0, keys = Object.keys(city.plots).sort(), i, k, t, q; for (i = 0; i < keys.length; i++) { q = city.plots[keys[i]]; t = keys[i] + q.fn + q.ruined + (q.obj ? q.obj.type : '') + q.log.length; for (k = 0; k < t.length; k++) h = Math.imul(h ^ t.charCodeAt(k), 16777619); } return (h >>> 0).toString(16); };

  if (typeof module !== 'undefined' && module.exports) module.exports = WML; else g.WML = WML;
})(typeof window !== 'undefined' ? window : globalThis);
