/* vg-skillmarket.js — Chợ Skill: hàng bán ngẫu nhiên theo mốc giờ ở MỌI phường thị / thành trì / làng / kinh đô (city-ui.js › FEAT.cho_skill).
   Dữ liệu thật: database/skill-items.json (120 skill + blueprint của từng skill). Cấu hình: database/skill-market.json (resetHours, số lượng, giá — BẢN NHÁP).
   Hàng = hàm thuần của (tên thành, mốc giờ thật): mọi người chơi thấy cùng một kho ở cùng một thành; KHÔNG ghi kho vào save.
   Save chỉ thêm ST.skMk = { k:'<thành>|<mốc>', b:{ '<id hàng>':1 } } (những hàng đã mua trong mốc này, tự xóa khi qua mốc mới).
   Không đụng VG.market (Phường thị). Tiền: Hạ/Trung/Cao (Siêu không tự trừ — giống vg-market.js). */
(function (g) {
  'use strict';
  var VG = g.VG = g.VG || {}, SM = VG.skillmarket = {};
  var num = function (v) { v = +v; return isFinite(v) ? v : 0; };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var MONEY = [['thuong', 1, 'Hạ'], ['trung', 100, 'Trung'], ['cao', 10000, 'Cao']];
  var STN = { thuong: 'Hạ', trung: 'Trung', cao: 'Cao', sieu: 'Siêu' };

  SM.CFG = { resetHours: 3, skillCount: 10, blueprintCount: 5, stock: 1,
    skillPrice: { COMBAT: 400, ELEMENTAL: 600, WEAPON: 600, MECHA: 600, SUPPORT: 600, PASSIVE: 400, SPECIAL: 2000 }, skillPriceDefault: 600, blueprintPrice: 150 };
  SM.ready = false; SM.jobs = null;
  var loading = null;

  function getJSON(p) {
    if (g.__VG_DATA && g.__VG_DATA[p]) return Promise.resolve(g.__VG_DATA[p]);
    return fetch(p + '?t=' + Date.now()).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .catch(function () { return VG.fetchJSON ? VG.fetchJSON(p).catch(function () { return null; }) : null; });
  }
  SM.setConfig = function (j) {
    if (!j || typeof j !== 'object') return;
    var C = SM.CFG;
    if (num(j.resetHours) > 0) C.resetHours = Math.max(0.01, num(j.resetHours));
    if (num(j.skillCount) >= 0 && j.skillCount != null) C.skillCount = Math.floor(num(j.skillCount));
    if (num(j.blueprintCount) >= 0 && j.blueprintCount != null) C.blueprintCount = Math.floor(num(j.blueprintCount));
    if (num(j.stock) >= 1) C.stock = Math.floor(num(j.stock));
    if (j.skillPrice && typeof j.skillPrice === 'object') C.skillPrice = Object.assign({}, C.skillPrice, j.skillPrice);
    if (num(j.skillPriceDefault) > 0) C.skillPriceDefault = num(j.skillPriceDefault);
    if (num(j.blueprintPrice) > 0) C.blueprintPrice = num(j.blueprintPrice);
  };
  SM.load = function () {
    if (loading) return loading;
    var SKI = VG.skillitem;
    loading = Promise.all([SKI && SKI.load ? SKI.load() : false, getJSON('database/skill-market.json').catch(function () { return null; }), getJSON('database/jobs.json').catch(function () { return null; })])
      .then(function (a) { SM.setConfig(a[1]); SM.jobs = a[2] && Array.isArray(a[2].jobs) ? a[2] : null; SM.ready = !!(SKI && SKI.ready); loading = null; return SM.ready; })
      .catch(function () { loading = null; return false; });
    return loading;
  };

  /* ===== Kho theo mốc giờ (thuần, có seed) ===== */
  function hash(str) { var h = 2166136261; for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function rng(seed) { var a = seed >>> 0; return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function pick(list, n, R) {
    var a = list.slice(), i, j, t; n = Math.min(n, a.length);
    for (i = 0; i < n; i++) { j = i + Math.floor(R() * (a.length - i)); t = a[i]; a[i] = a[j]; a[j] = t; }
    return a.slice(0, n);
  }
  SM.slotLen = function () { return Math.max(1, Math.round(SM.CFG.resetHours * 3600000)); };
  SM.slotOf = function (now) { return Math.floor((now == null ? Date.now() : now) / SM.slotLen()); };
  SM.nextReset = function (now) { return (SM.slotOf(now) + 1) * SM.slotLen(); };
  SM.stock = function (city, now) {
    var SKI = VG.skillitem; if (!SKI || !SKI.ready) return null;
    var slot = SM.slotOf(now), R = rng(hash(String(city || '') + '|' + slot + '|skill-market')), C = SM.CFG;
    var sk = pick(SKI.list, C.skillCount, R).map(function (d) { return { id: 's:' + d.id, kind: 's', sid: d.id, price: Math.round(num(C.skillPrice[d.branch]) || C.skillPriceDefault) }; });
    var bps = pick(SKI.list.filter(function (d) { return d.blueprint && d.blueprint.id; }), C.blueprintCount, R).map(function (d) { return { id: 'b:' + d.blueprint.id, kind: 'b', sid: d.id, bid: d.blueprint.id, price: Math.round(C.blueprintPrice) }; });
    return { slot: slot, key: String(city || '') + '|' + slot, skills: sk, bps: bps, next: SM.nextReset(now) };
  };

  /* ===== Tiền ===== */
  function wealth(S) { var t = 0; MONEY.forEach(function (m) { t += Math.max(0, Math.floor(num(S[m[0]]))) * m[1]; }); return t; }
  function spend(S, amt) { var left = wealth(S) - amt; for (var i = MONEY.length - 1; i >= 0; i--) { S[MONEY[i][0]] = Math.floor(left / MONEY[i][1]); left -= S[MONEY[i][0]] * MONEY[i][1]; } }
  function bought(ST, key) { var m = ST.skMk; if (!m || typeof m !== 'object' || m.k !== key || !m.b || typeof m.b !== 'object') m = ST.skMk = { k: key, b: {} }; return m.b; }
  function state() { var ST = VG.bag && VG.bag.state && VG.bag.state(); if (ST && VG.bag.init) VG.bag.init(ST); return ST; }
  function save(ST) { try { VG.game && VG.game.save && VG.game.save(ST); } catch (e) {} }

  SM.buy = function (city, hid) {
    var ST = state(), SKI = VG.skillitem, BG = VG.bag;
    if (!ST || !SKI || !SKI.ready) return { ok: false, msg: 'Chợ Skill chưa sẵn sàng (chưa nạp xong dữ liệu).' };
    var stock = SM.stock(city), L = stock && stock.skills.concat(stock.bps), it = L && L.filter(function (x) { return x.id === hid; })[0];
    if (!it) return { ok: false, msg: 'Mặt hàng này đã được làm mới hoặc không còn bán.' };
    var b = bought(ST, stock.key), have = Math.floor(num(b[hid])), lim = SM.CFG.stock;
    if (have >= lim) return { ok: false, msg: 'Bạn đã mua hết hàng này trong đợt bán hiện tại.' };
    ST.stones = ST.stones || {};
    if (wealth(ST.stones) < it.price) return { ok: false, msg: 'Không đủ linh thạch (cần ' + it.price + ' Hạ quy đổi).' };
    var def = SKI.def(it.sid), r = BG.add(ST, it.kind === 's' ? it.sid : it.bid, 1);
    if (!r || !r.ok) return { ok: false, msg: (r && r.msg) || 'Túi đầy, không thể mua.' };
    spend(ST.stones, it.price); b[hid] = have + 1; save(ST);
    return { ok: true, msg: 'Đã mua ' + (it.kind === 's' ? 'Skill ' : 'Bản vẽ ') + (def ? def.name : it.sid) + ' (−' + it.price + ' Hạ).' + (r.msg ? ' ' + r.msg : '') };
  };

  /* ===== Chế tạo từ bản vẽ (bản vẽ trong túi → Skill Item Lv1) ===== */
  function takeOne(ST, id) { var ok = false; ['inv', 'petBag'].forEach(function (k) { if (!ok && ST[k] && num(ST[k][id]) > 0) { ST[k][id] = num(ST[k][id]) - 1; if (ST[k][id] <= 0) delete ST[k][id]; ok = true; } }); return ok; }
  function haveBp(ST, id) { return num(ST.inv && ST.inv[id]) + num(ST.petBag && ST.petBag[id]); }
  SM.craft = function (bid) {
    var ST = state(), SKI = VG.skillitem, BG = VG.bag, x = SKI && SKI.BP && SKI.BP[bid];
    if (!ST || !x) return { ok: false, msg: 'Không tìm thấy bản vẽ trong database.' };
    var bp = x.bp, def = SKI.def(x.sid), job = SM.jobs && SM.jobs.jobs.filter(function (j) { return j.id === bp.job; })[0];
    if (!job) return { ok: false, msg: 'Nghề của bản vẽ (' + bp.job + ') chưa có trong database/jobs.json.' };
    var pr = ST.jobs && ST.jobs[job.id]; if (!pr) return { ok: false, msg: 'Chưa thể chế tạo: bạn chưa học nghề ' + job.name + '. Hãy tìm NPC dạy nghề.' };
    var lvs = job.levels || [], lv = Math.max(1, Math.min(lvs.length || 1, pr.lv | 0 || 1)), req = +bp.reqLv || 1;
    if (lv < req) return { ok: false, msg: 'Cần cấp nghề ' + req + ' (hiện cấp ' + lv + ').' };
    if (haveBp(ST, bid) < 1) return { ok: false, msg: 'Bạn không có bản vẽ này trong túi.' };
    var st = bp.stones || {}, lack = Object.keys(STN).filter(function (k) { return num(ST.stones && ST.stones[k]) < num(st[k]); });
    if (lack.length) return { ok: false, msg: 'Không đủ linh thạch: ' + lack.map(function (k) { return 'cần ' + num(st[k]) + ' ' + STN[k]; }).join(', ') + '.' };
    var snap = JSON.stringify({ inv: ST.inv, petBag: ST.petBag, stones: ST.stones, skI: ST.skI, jobs: ST.jobs });
    Object.keys(STN).forEach(function (k) { if (num(st[k]) > 0) ST.stones[k] = num(ST.stones[k]) - Math.floor(num(st[k])); });
    takeOne(ST, bid);
    var r = BG.add(ST, x.sid, 1);
    if (!r || !r.ok) { var o = JSON.parse(snap); ST.inv = o.inv; ST.petBag = o.petBag; ST.stones = o.stones; ST.skI = o.skI; ST.jobs = o.jobs; return { ok: false, msg: 'Chế tạo thất bại, không mất nguyên liệu: ' + ((r && r.msg) || 'túi đầy.') }; }
    pr.lv = lv; pr.xp = (pr.xp | 0) + (+bp.exp || 0);
    while (pr.lv < lvs.length && +lvs[pr.lv - 1].exp > 0 && pr.xp >= +lvs[pr.lv - 1].exp) { pr.xp -= +lvs[pr.lv - 1].exp; pr.lv++; }
    if (pr.lv >= lvs.length) pr.xp = 0;
    save(ST);
    return { ok: true, msg: 'Chế tạo thành công Skill ' + (def ? def.name : x.sid) + ' · +' + (+bp.exp || 0) + ' EXP ' + job.name + (pr.lv > lv ? ' · Lên cấp nghề ' + pr.lv + '!' : '') + '.' };
  };

  /* ===== Giao diện (dùng lớp CSS của city-ui: cu-card, cu-r, cu-s, cu-sm, cu-note) ===== */
  function cd(ms) { var m = Math.max(0, Math.ceil(ms / 60000)), h = Math.floor(m / 60); return (h ? h + ' giờ ' : '') + (m % 60) + ' phút'; }
  function line(def, price, btn, extra) {
    var SKI = VG.skillitem, col = SKI.color(def);
    return '<div class="cu-r"><div style="min-width:0"><b style="color:' + col + '">' + esc(SKI.icon(def)) + ' ' + esc(def.name) + '</b>' + (extra || '') +
      '<div class="cu-s">' + esc((SKI.BR[def.branch] || [''])[0]) + ' · ' + esc(SKI.typeText(def)) + ' · Khảm: ' + esc(SKI.slotText(def)) + '</div>' +
      '<div class="cu-s">' + esc(def.desc || '') + '</div></div><span style="white-space:nowrap">' + (price != null ? '<small>' + price + ' Hạ</small> ' : '') + btn + '</span></div>';
  }
  SM.html = function (cfg, refresh) {
    var SKI = VG.skillitem;
    if (!SM.ready || !SKI || !SKI.ready) { SM.load().then(function () { if (SM.ready && refresh) refresh(); }); return '<p class="cu-note">Đang nạp dữ liệu Skill…</p>'; }
    var ST = state(); if (!ST) return '<p class="cu-note">Chợ Skill chưa nối được bản save.</p>';
    var city = cfg && cfg.name || '', S = SM.stock(city), b = bought(ST, S.key), lim = SM.CFG.stock;
    var h = '<div class="cu-card col"><b>🧿 Chợ Skill · ' + esc(city) + '</b><span>Làm mới sau ' + cd(S.next - Date.now()) + ' (mỗi ' + SM.CFG.resetHours + ' giờ)</span><small>Mỗi hàng mua tối đa ' + lim + ' lần trong một đợt. Kho mỗi thành khác nhau.</small></div>';
    var btn = function (it) { var n = Math.floor(num(b[it.id])); return n >= lim ? '<button class="cu-sm" disabled>Đã mua</button>' : '<button class="cu-sm" data-a="skbuy" data-v="' + esc(it.id) + '">Mua</button>'; };
    h += '<h3 style="margin:10px 0 2px;font-size:14px">Skill (' + S.skills.length + ')</h3>' + S.skills.map(function (it) { return line(SKI.def(it.sid), it.price, btn(it)); }).join('');
    h += '<h3 style="margin:12px 0 2px;font-size:14px">Bản vẽ Skill (' + S.bps.length + ')</h3>' + S.bps.map(function (it) {
      var d = SKI.def(it.sid), bp = SKI.BP[it.bid].bp; return line(d, it.price, btn(it), ' <small>· ' + esc(bp.name) + ' · nghề ' + esc(bp.job) + ' cấp ' + (+bp.reqLv || 1) + '</small>'); }).join('');
    var mine = Object.keys(SKI.BP).filter(function (id) { return haveBp(ST, id) > 0; });
    h += '<h3 style="margin:12px 0 2px;font-size:14px">Chế tạo từ bản vẽ trong túi (' + mine.length + ')</h3>' + (mine.map(function (id) {
      var x = SKI.BP[id], bp = x.bp, st = bp.stones || {}, cost = Object.keys(STN).filter(function (k) { return num(st[k]) > 0; }).map(function (k) { return st[k] + ' LT ' + STN[k]; }).join(' + ') || 'Miễn phí';
      return line(SKI.def(x.sid), null, '<button class="cu-sm" data-a="skcraft" data-v="' + esc(id) + '">⚒ Chế tạo</button>', ' <small>×' + haveBp(ST, id) + ' · ' + esc(cost) + ' · +' + (+bp.exp || 0) + ' EXP nghề</small>'); }).join('') || '<p class="cu-note">Chưa có bản vẽ Skill nào trong túi. Mua ở trên hoặc nhận từ nhiệm vụ.</p>');
    return h;
  };
})(typeof window !== 'undefined' ? window : globalThis);
