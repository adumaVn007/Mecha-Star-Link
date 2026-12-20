/* vg-stall.js — Gian hàng cho thuê trong thành (GIAI ĐOẠN 1: chạy local, đối thủ đấu giá là NPC mô phỏng xác định).
   Cấu hình: database/stalls.json. Save: ST.stall (trong vg_save_v1, không ghi GitHub).
   Luật: mỗi thành 4 slot/loại · đấu giá mở THỨ 2 (giờ thật, tzOffsetMin) · hết ngày không ai ra giá thì sang ngày sau, lặp tới khi có người thuê ·
   ra giá bị khóa Siêu (escrow), thua/bị trả giá cao hơn thì hoàn · thắng nhận thông báo · mỗi người 1 slot/thành · chủ cũ không ưu tiên ·
   chủ thuê chỉnh thuế (≤ taxMaxPct), một phần nộp chủ thành (≤ cityCutMaxPct).
   Giai đoạn 2: thay phần NPC bằng Cloudflare Worker (đấu giá thật giữa người chơi) — logic ngày/giá/hoàn tiền giữ nguyên.
   ctx (S.bind): {ST, places, persist, renderHUD, toast, say, openModal, closeModal, rest(full), refPrice(id), nameOf(id), bagAdd(ST,id,q), enter()} */
(function (g) {
  var VG = g.VG = g.VG || {}, S = VG.stall = { cfg: null }, X = null, V = null, DAY = 86400000, PETBASE = null;
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var num = function (v) { v = +v; return isFinite(v) ? v : 0; };
  var fmt = function (n) { return Math.floor(num(n)).toLocaleString('en-US'); };
  var row = function (a, b) { return '<div class="row"><span>' + a + '</span><span>' + b + '</span></div>'; };
  var C = function () { return S.cfg; };

  /* ===== Thời gian thật (UTC + tzOffsetMin). Ngày = chỉ số ngày; thứ 2 = dow 1 ===== */
  var tzMs = function () { return num(C().tzOffsetMin) * 60000; };
  var dayIdx = function (ms) { return Math.floor((ms + tzMs()) / DAY); };
  var dayStart = function (d) { return d * DAY - tzMs(); };
  var dow = function (d) { return (((d + 4) % 7) + 7) % 7; };
  var nextMonday = function (d) { var k = (8 - dow(d)) % 7; return d + (k || 7); };
  var firstMonday = function (ms) { var d = dayIdx(ms); return dow(d) === 1 ? d : nextMonday(d); };
  var leaseEndDay = function (d) { var m = nextMonday(d + 1); if (m - (d + 1) < (+C().minLeaseDays || 1)) m += 7; return m; };
  function dur(ms) { var m = Math.max(0, Math.floor(ms / 60000)), d = Math.floor(m / 1440), h = Math.floor(m % 1440 / 60); return d ? d + ' ngày ' + h + ' giờ' : h ? h + ' giờ ' + (m % 60) + ' phút' : (m % 60) + ' phút'; }
  function dayName(d) { return ['Chủ nhật', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7'][dow(d)]; }

  /* ===== Đối thủ NPC mô phỏng: xác định theo (slot, ngày) nên nhất quán khi mở lại / offline ===== */
  function hash(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; }
  function rng(seed) { var a = seed >>> 0; return function () { a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function botEvents(key, d) {
    var B = C().bots || {}, R = rng(hash(key + '#' + d)), ev = [], names = B.names && B.names.length ? B.names : ['Tu sĩ vô danh'], mx = num(C().maxBid) || 25;
    if (R() >= (B.chance == null ? .5 : B.chance)) return ev;
    var n = 1 + Math.floor(R() * Math.max(1, +B.maxBids || 1));
    for (var i = 0; i < n; i++) ev.push({ at: dayStart(d) + Math.floor(R() * DAY), name: names[Math.floor(R() * names.length)], max: num(C().startBid) + num(C().minStep) * Math.floor(R() * mx), jump: Math.floor(R() * 4), buy: R() < (B.buyoutChance == null ? .06 : B.buyoutChance), tax: 5 + Math.floor(R() * 11) });
    ev.sort(function (a, b) { return a.at - b.at; }); return ev;
  }
  /* Người dẫn giá tại thời điểm `now` của phiên (key, ngày d). Ra giá maxBid = MUA ĐỨT: phiên đóng ngay tại thời điểm đó (closed = mốc thời gian). */
  function standing(key, d, now, pb) {
    var ev = botEvents(key, d), hi = 0, lead = null, tax = 0, closed = 0, st0 = num(C().startBid), sp = num(C().minStep), mx = num(C().maxBid) || 25;
    if (pb) ev.push({ at: pb.t, amt: pb.amt, me: true });
    ev.sort(function (a, b) { return a.at - b.at; });
    ev.forEach(function (e) {
      if (closed || e.at > now) return;
      if (e.me) { hi = e.amt; lead = 'me'; if (hi >= mx) closed = e.at; return; }
      if (lead === e.name) return;
      var min = lead === null ? st0 : hi + sp, amt = e.buy ? mx : Math.min(e.max, min + sp * e.jump);
      if (amt < min) return; amt = Math.min(amt, mx);
      hi = amt; lead = e.name; tax = e.tax; if (hi >= mx) closed = e.at;
    });
    return { hi: hi, lead: lead, tax: tax, closed: closed, min: lead === null ? st0 : hi + sp };
  }

  /* ===== Trạng thái trong save ===== */
  function st() {
    var s = X.ST(), o = s.stall = (s.stall && typeof s.stall === 'object' && !Array.isArray(s.stall)) ? s.stall : {};
    o.v = 1; o.bids = o.bids || {}; o.slots = o.slots || {}; o.mail = o.mail || []; o.cur = o.cur || {}; o.treasury = o.treasury || {}; o.cd = o.cd || {}; o.use = o.use || {};
    if (o.t0 == null) o.t0 = firstMonday(Date.now());
    return o;
  }
  var K = function (id) { return (C().kinds || []).filter(function (k) { return k.id === id; })[0]; };
  var skey = function (pid, kind, n) { return pid + '|' + kind + '|' + n; };
  var place = function (id) { return X.places().filter(function (p) { return p.id === id; })[0]; };
  var cityName = function (pid) { var p = place(pid); return p ? p.name : pid; };
  var cityCut = function (pid) { var c = (C().cities || {})[pid], v = c && c.cut != null ? +c.cut : +C().cityCutDefaultPct; return Math.max(0, Math.min(+C().cityCutMaxPct || 0, isFinite(v) ? v : 0)); };
  function mail(txt) { var s = st(); s.mail.unshift({ t: Date.now(), txt: txt, r: 0 }); if (s.mail.length > 60) s.mail.length = 60; }
  var stones = function () { var s = X.ST(); s.stones = s.stones || {}; return s.stones; };
  var kname = function (id) { var k = K(id); return k ? k.name : id; };

  /* ===== Doanh thu NPC khách (giai đoạn 1): tính theo giờ thật đã trôi qua, kể cả offline ===== */
  function tick(key, L, now) {
    if (!L || !L.me) return;
    var to = Math.min(now, L.end), from = L.last || L.since; if (to <= from) return; L.last = to;
    var h = (to - from) / 3600000, k = K(L.kind), net = 0, cut = 0, pid = key.split('|')[0], pc = cityCut(pid) / 100;
    if (!k) return;
    if (L.srv && !k.sap) return;
    if (k.sap) {
      (L.list || []).forEach(function (l) {
        var ref = X.refPrice ? num(X.refPrice(l.id)) : 0, r = ref > 0 ? l.price / ref : 9, mr = +k.sap.maxRatio || 1.5, f = !(ref > 0) ? 0 : r <= 1 ? 1 : r >= mr ? 0 : (mr - r) / (mr - 1);
        l.carry = (l.carry || 0) + h * (+k.sap.rate || 1) * f; var sell = Math.min(l.qty, Math.floor(l.carry)); if (sell > 0) { l.qty -= sell; l.carry -= sell; var gross = sell * l.price, fee = gross * (+k.sap.feePct || 0) / 100; net += gross - fee; cut += fee; }
        if (l.qty <= 0) l.carry = 0;
      });
      L.list = (L.list || []).filter(function (l) { return l.qty > 0; });
    } else {
      var tx = Math.max(0, Math.min(+C().taxMaxPct, L.tax)) / 100, dem = Math.max(0, 1 - tx * (+k.elasticity || 0)), rev = h * (+k.visits || 0) * dem * (+k.service || 0) * tx;
      net = rev * (1 - pc); cut = rev * pc;
    }
    L.vault = (L.vault || 0) + net; L.earned = (L.earned || 0) + net;
    if (cut > 0) { var s = st(); s.treasury[pid] = (s.treasury[pid] || 0) + cut; }
  }
  /* Kết thúc thuê: chốt doanh thu, trả lại đồ trong kho/sạp về túi (hoặc hòm thư nếu túi đầy → giữ lại chờ nhận) */
  function finalize(key, L, now) {
    if (L.fin) return; tick(key, L, L.end); L.fin = 1;
    if (!L.me) return;
    var n = Math.floor(L.vault || 0); if (n > 0) { stones().thuong = (stones().thuong | 0) + n; L.vault -= n; }
    var back = 0; (L.list || []).forEach(function (l) { var r = X.bagAdd(X.ST(), l.id, l.qty); if (r && r.ok) back += l.qty; else { L.store = L.store || {}; L.store[l.id] = (L.store[l.id] || 0) + l.qty; } }); L.list = [];
    var left = Object.keys(L.store || {}).length;
    mail('⌛ Hết hạn thuê ' + kname(L.kind) + ' #' + (+key.split('|')[2] + 1) + ' tại ' + cityName(key.split('|')[0]) + '. Doanh thu còn lại ' + fmt(n) + ' Hạ đã chuyển vào túi.' + (back ? ' Hoàn ' + back + ' vật phẩm đang bán.' : '') + (left ? ' Còn ' + left + ' loại vật phẩm trong kho tạm — vào gian hàng của thành để nhận.' : ''));
    if (left) { var s = st(); s.hold = s.hold || {}; s.hold[key] = L.store; }
  }

  /* ===== Chốt phiên đấu giá của một thành (lười: chạy mỗi khi truy cập / mỗi phút) ===== */
  function award(pid, k, n, d, stn, pb, since) {
    var s = st(), key = skey(pid, k.id, n), end = dayStart(leaseEndDay(d));
    if (stn.lead === 'me') {
      pb.state = 'won'; s.spent = (s.spent || 0) + pb.amt;
      s.slots[key] = { me: 1, kind: k.id, n: n, name: (X.ST().char && X.ST().char.name) || 'Bạn', since: since, end: end, last: since, tax: +C().defaultTaxPct, vault: 0, earned: 0, paid: pb.amt, list: [] };
      mail('🎉 ' + (stn.closed ? 'Mua đứt' : 'Đấu giá') + ' thành công: ' + k.name + ' #' + (n + 1) + ' tại ' + cityName(pid) + ' với ' + fmt(pb.amt) + ' Siêu. Thời hạn thuê đến ' + dayName(leaseEndDay(d)) + ' 00:00. Vào gian hàng để chỉnh thuế.');
    } else {
      s.slots[key] = { me: 0, kind: k.id, n: n, name: stn.lead, since: since, end: end, tax: stn.tax || 10, fin: 0 };
      if (pb && pb.state === 'live') { stones().sieu = (stones().sieu | 0) + pb.amt; pb.state = 'lost'; mail('❌ Đấu giá thất bại: ' + k.name + ' #' + (n + 1) + ' tại ' + cityName(pid) + ' thuộc về ' + stn.lead + '. Đã hoàn ' + fmt(pb.amt) + ' Siêu.'); }
    }
  }
  function settle(pid, now) {
    var s = st(), today = dayIdx(now), cur = s.cur[pid] == null ? s.t0 : s.cur[pid], cnt = Math.max(1, +C().slotsPerKind || 4), changed = false;
    if (cur > today) cur = today;
    for (var d = Math.max(cur, s.t0); d < today; d++) {
      (C().kinds || []).forEach(function (k) {
        for (var n = 0; n < cnt; n++) {
          var key = skey(pid, k.id, n), L = s.slots[key];
          if (L && L.end > dayStart(d)) continue;
          if (L && !L.fin) finalize(key, L, now);
          var bk = key + '|' + d, pb = s.bids[bk], live = pb && pb.state === 'live' ? pb : null, stn = standing(key, d, dayStart(d + 1), live);
          if (stn.lead === null) { if (live) { stones().sieu = (stones().sieu | 0) + pb.amt; pb.state = 'lost'; } continue; }
          award(pid, k, n, d, stn, pb, stn.closed || dayStart(d + 1)); changed = true;
        }
      });
    }
    s.cur[pid] = today;
    /* mua đứt trong ngày: phiên đóng ngay, thuê bắt đầu từ lúc mua */
    if (today >= s.t0) (C().kinds || []).forEach(function (k) {
      for (var n = 0; n < cnt; n++) {
        var key = skey(pid, k.id, n), L = s.slots[key]; if (L && L.end > now) continue;
        var pb = s.bids[key + '|' + today], live = pb && pb.state === 'live' ? pb : null, stn = standing(key, today, now, live);
        if (stn.closed && stn.lead !== null) { if (L && !L.fin) finalize(key, L, now); award(pid, k, n, today, stn, pb, stn.closed); changed = true; }
      }
    });
    /* hết hạn thuê */
    Object.keys(s.slots).forEach(function (key) { var L = s.slots[key]; if (key.split('|')[0] === pid && L.end <= now && !L.fin) { finalize(key, L, now); changed = true; } });
    /* bị trả giá cao hơn trong ngày: hoàn ngay */
    Object.keys(s.bids).forEach(function (bk) {
      var pb = s.bids[bk]; if (pb.pid !== pid || pb.state !== 'live' || pb.d !== today) return;
      var key = skey(pid, pb.kind, pb.n), t = standing(key, today, now, pb);
      if (t.lead !== 'me') { stones().sieu = (stones().sieu | 0) + pb.amt; pb.state = 'out'; mail('⚠ Bạn bị ' + t.lead + ' trả giá cao hơn ở ' + kname(pb.kind) + ' #' + (pb.n + 1) + ' tại ' + cityName(pid) + '. Đã hoàn ' + fmt(pb.amt) + ' Siêu; có thể ra giá lại.'); changed = true; }
    });
    Object.keys(s.bids).forEach(function (bk) { if (s.bids[bk].d < today - 14 && s.bids[bk].state !== 'live') delete s.bids[bk]; });
    return changed;
  }
  var unread = function () { return st().mail.filter(function (m) { return !m.r; }).length; };
  /* Chốt mọi thành có liên quan tới người chơi + áp hiệu ứng; thông báo toast khi có tin mới */
  S.sync = function () {
    if (!X || !S.cfg || !X.ST()) return;
    var on = VG.acct && VG.acct.on && VG.acct.on();
    if (on && (S.srvOK == null || (S.srvOK === false && Date.now() - (S._pt || 0) > 300000))) { S._pt = Date.now(); return probe().then(function () { return srvOn() ? srvSync() : localSync(); }); }
    if (srvOn()) return srvSync();
    return localSync();
  };
  function localSync() {
    var s = st(), now = Date.now(), was = unread(), pids = {};
    Object.keys(s.bids).forEach(function (bk) { pids[s.bids[bk].pid] = 1; }); Object.keys(s.slots).forEach(function (k) { pids[k.split('|')[0]] = 1; }); if (V && V.pid) pids[V.pid] = 1;
    var ch = false; Object.keys(pids).forEach(function (pid) { if (settle(pid, now)) ch = true; });
    Object.keys(s.slots).forEach(function (k) { tick(k, s.slots[k], now); });
    applyFx(); var nu = unread();
    if (ch || nu !== was) { X.persist(); if (X.renderHUD) X.renderHUD(); }
    if (nu > was) { var m = s.mail.filter(function (x) { return !x.r; }).slice(0, nu - was); m.forEach(function (x) { if (X.say) X.say(x.txt); }); X.toast(m[0].txt + (m.length > 1 ? ' (+' + (m.length - 1) + ' tin)' : '')); }
  }

  /* ===== Hiệu ứng khi đang thuê (chỉ gian hàng của chính người chơi còn hạn) ===== */
  function mine(kind, now) { var s = st(), o = []; now = now || Date.now(); Object.keys(s.slots).forEach(function (k) { var L = s.slots[k]; if (L.me && L.kind === kind && L.end > now && !L.fin) o.push({ key: k, L: L }); }); return o; }
  S.expMul = function (jobId) {
    if (!X || !S.cfg || !X.ST()) return 1; var best = 0;
    (C().kinds || []).forEach(function (k) { var u = st().use[k.id]; if (k.job === jobId && k.effect && k.effect.expPct && (mine(k.id).length || (u && u.until > Date.now()))) best = Math.max(best, +k.effect.expPct); });
    return 1 + best / 100;
  };
  function applyFx() {
    if (VG.bag && VG.bag.PETCAP != null) { if (PETBASE == null) PETBASE = VG.bag.PETCAP; var k = K('chuong'); VG.bag.PETCAP = PETBASE + (k && k.effect && mine('chuong').length ? (+k.effect.petCap || 0) : 0); }
  }

  /* ===== Hành động ===== */
  function bid(kind, n, amt) {
    var s = st(), now = Date.now(), pid = V.pid, today = dayIdx(now), key = skey(pid, kind, n), L = s.slots[key];
    settle(pid, now); L = s.slots[key];
    if (today < s.t0) return 'Phiên đấu giá đầu tiên mở vào ' + dayName(1) + ' (' + new Date(dayStart(s.t0)).toLocaleDateString('vi-VN') + ').';
    if (L && L.end > now) return 'Slot này đã có người thuê.';
    var mineHere = Object.keys(s.slots).some(function (k) { var x = s.slots[k]; return x.me && x.end > now && !x.fin && k.split('|')[0] === pid; });
    if (mineHere) return 'Bạn đã thuê một gian hàng ở thành này (mỗi người 1 slot/thành). Thành khác vẫn đấu được.';
    var live = Object.keys(s.bids).filter(function (bk) { var b = s.bids[bk]; return b.pid === pid && b.state === 'live'; })[0];
    if (live) return 'Bạn đang dẫn giá ở một slot khác của thành này (' + kname(s.bids[live].kind) + ' #' + (s.bids[live].n + 1) + '). Mỗi người chỉ 1 slot/thành.';
    var t = standing(key, today, now, null); if (amt < t.min) return 'Giá tối thiểu hiện tại là ' + fmt(t.min) + ' Siêu.'; if (amt > num(C().maxBid)) return 'Giá tối đa (mua đứt) là ' + fmt(C().maxBid) + ' Siêu.';
    if ((stones().sieu | 0) < amt) return 'Không đủ Siêu: cần ' + fmt(amt) + ', bạn có ' + fmt(stones().sieu | 0) + '. Chưa bị trừ gì.';
    stones().sieu = (stones().sieu | 0) - amt;
    s.bids[key + '|' + today] = { amt: amt, t: now, state: 'live', pid: pid, kind: kind, n: n, d: today };
    if (amt >= num(C().maxBid)) settle(pid, now);
    X.persist(); if (X.renderHUD) X.renderHUD(); return '';
  }
  function setTax(kind, n, delta) {
    var s = st(), L = s.slots[skey(V.pid, kind, n)]; if (!L || !L.me || L.end <= Date.now()) return 'Bạn không thuê slot này.';
    var now = Date.now(); tick(skey(V.pid, kind, n), L, now); L.tax = Math.max(0, Math.min(+C().taxMaxPct, Math.round((L.tax + delta) * 10) / 10)); X.persist(); return '';
  }
  function collect(kind, n) {
    var s = st(), key = skey(V.pid, kind, n), L = s.slots[key]; if (!L || !L.me) return 'Không có gian hàng.'; tick(key, L, Date.now());
    var v = Math.floor(L.vault || 0); if (v < 1) return 'Chưa có doanh thu để rút.'; L.vault -= v; stones().thuong = (stones().thuong | 0) + v; X.persist(); if (X.renderHUD) X.renderHUD(); return 'Đã rút ' + fmt(v) + ' Hạ vào túi.';
  }
  var bagList = function () { var s = X.ST(), o = []; ['inv'].forEach(function (m) { Object.keys(s[m] || {}).forEach(function (id) { if (s[m][id] > 0) o.push({ id: id, q: s[m][id] }); }); }); return o; };
  function takeBag(id, q) { var s = X.ST(); if ((s.inv[id] | 0) < q) return false; s.inv[id] -= q; if (s.inv[id] <= 0) delete s.inv[id]; return true; }

  /* ===== Giao diện (cùng khung openModal như phi thuyền/linh điền) ===== */
  function slotView(key, n, kind) {
    if (srvOn()) {
      var o = V && V.d && V.d.slots && V.d.slots[kind + '|' + n]; if (!o) return { st: 'wait' };
      if (o.st === 'mine') { var Lm = st().slots[key]; return Lm && Lm.end > Date.now() ? { st: 'mine', L: Lm } : { st: 'wait' }; }
      if (o.st === 'taken') return { st: 'taken', L: { name: o.owner, tax: o.tax, end: o.end } };
      if (o.st === 'wait') return { st: 'wait' };
      return { st: 'open', t: { hi: o.hi, lead: o.meLead ? 'me' : o.lead, min: o.min }, pb: o.meLead ? { amt: o.hi } : null };
    }
    var s = st(), now = Date.now(), L = s.slots[key], today = dayIdx(now), k = K(kind), t = standing(key, today, now, null), pb = s.bids[key + '|' + today];
    if (L && L.end > now) return { st: L.me ? 'mine' : 'taken', L: L };
    if (today < s.t0) return { st: 'wait' };
    return { st: 'open', t: pb && pb.state === 'live' ? standing(key, today, now, pb) : t, pb: pb && pb.state === 'live' ? pb : null };
  }
  function render() {
    if (!V) return; var s = st(), now = Date.now(), h = '', pid = V.pid, cnt = Math.max(1, +C().slotsPerKind || 4), today = dayIdx(now), title = '🏬 Gian hàng · ' + cityName(pid);
    var msg = V.msg ? '<div class="note" style="margin-top:0">' + esc(V.msg) + '</div>' : ''; V.msg = '';
    var nav = '<div class="tabs"><button data-a="sl:home"' + (V.view === 'home' || V.view === 'kind' || V.view === 'slot' ? ' class="on"' : '') + '>Gian hàng</button><button data-a="sl:mine"' + (V.view === 'mine' ? ' class="on"' : '') + '>Của tôi</button><button data-a="sl:mail"' + (V.view === 'mail' ? ' class="on"' : '') + '>Thông báo' + (unread() ? ' (' + unread() + ')' : '') + '</button></div>';
    var wal = srvOn() ? '<p>Kho máy chủ — Siêu: <b style="color:var(--gold)">' + fmt(V.d ? V.d.kho.sieu : 0) + '</b> · Hạ: ' + fmt(V.d ? V.d.kho.thuong : 0) + '</p>' : '<p>Siêu: <b style="color:var(--gold)">' + fmt(stones().sieu | 0) + '</b> · Hạ: ' + fmt(stones().thuong | 0) + '</p>';
    if (V.view === 'home') {
      h += '<div class="note" style="margin-top:0">Đấu giá thuê mở <b>' + dayName(1) + '</b> hàng tuần (giờ thật, UTC+' + (num(C().tzOffsetMin) / 60) + '). Slot không ai ra giá tự sang ngày hôm sau. Giá khởi điểm ' + fmt(C().startBid) + ' Siêu, mỗi lần +' + fmt(C().minStep) + ', ' + fmt(C().maxBid) + ' Siêu = mua đứt. Mỗi người 1 slot/thành. ' + (srvOn() ? '🌐 Chế độ máy chủ (đấu giá thật giữa người chơi, Siêu lấy từ Kho).' : 'Chế độ cục bộ: đối thủ là NPC mô phỏng. Đăng nhập tài khoản để đấu giá thật.') +
        (today < s.t0 ? '<br>⏳ Phiên đấu giá đầu tiên mở sau ' + dur(dayStart(s.t0) - now) + '.' : '') + '</div>';
      if (srvOn() && V.d && V.d.city) h += row('Chủ thành', V.d.city.clan ? esc(V.d.city.clan) : 'Chưa có (thuế nộp chủ thành tạm giữ)') + row('Tỷ lệ thuế nộp chủ thành', V.d.city.cut + '%') + (V.d.city.canSet ? '<div class="g2"><button class="btn" data-a="sl:cut:-1">−1%</button><button class="btn" data-a="sl:cut:1">+1%</button></div>' : '');
      (C().kinds || []).forEach(function (k) {
        var free = 0, mn = 0; for (var n = 0; n < cnt; n++) { var v = slotView(skey(pid, k.id, n), n, k.id); if (v.st === 'open' || v.st === 'wait') free++; if (v.st === 'mine') mn++; }
        h += '<button class="btn" data-a="sl:kind:' + k.id + '">' + k.icon + ' ' + esc(k.name) + '<small>' + free + '/' + cnt + ' slot đang trống/đấu giá' + (mn ? ' · có slot của bạn' : '') + '</small></button>';
      });
    } else if (V.view === 'kind') {
      var k = K(V.kind); h += '<p><b style="color:var(--gold)">' + k.icon + ' ' + esc(k.name) + '</b></p><p>' + esc(k.desc || '') + '</p>';
      for (var n2 = 0; n2 < cnt; n2++) {
        var key = skey(pid, k.id, n2), v = slotView(key, n2, k.id), sub;
        if (v.st === 'mine') sub = '✔ Của bạn · còn ' + dur(v.L.end - now);
        else if (v.st === 'taken') sub = 'Chủ: ' + esc(v.L.name) + ' · thuế ' + v.L.tax + '% · còn ' + dur(v.L.end - now);
        else if (v.st === 'wait') sub = 'Chưa mở đấu giá';
        else sub = '🔨 Đang đấu giá · ' + (v.t.lead ? 'cao nhất ' + fmt(v.t.hi) + ' Siêu (' + (v.t.lead === 'me' ? 'bạn' : esc(v.t.lead)) + ')' : 'chưa ai ra giá — khởi điểm ' + fmt(C().startBid) + ' Siêu') + ' · chốt sau ' + dur(dayStart(today + 1) - now);
        h += '<button class="btn" data-a="sl:slot:' + k.id + ':' + n2 + '">Slot #' + (n2 + 1) + '<small>' + sub + '</small></button>';
      }
      h += '<button class="btn" data-a="sl:home">← Danh sách gian hàng</button>';
    } else if (V.view === 'slot') {
      var kk = K(V.kind), key2 = skey(pid, kk.id, V.n), v2 = slotView(key2, V.n, kk.id);
      h += '<p><b style="color:var(--gold)">' + kk.icon + ' ' + esc(kk.name) + ' #' + (V.n + 1) + '</b> · ' + esc(cityName(pid)) + '</p>';
      if (v2.st === 'mine') h += manage(key2, v2.L, kk);
      else if (v2.st === 'taken') h += row('Chủ thuê', esc(v2.L.name)) + row('Thuế dịch vụ', v2.L.tax + '%') + row('Còn lại', dur(v2.L.end - now)) + (srvOn() && kk.job ? '<button class="btn pri" data-a="sl:use:' + kk.id + ':' + V.n + '">Dùng trạm 1 giờ<small>Phí ' + fmt(Math.ceil((+kk.service || 0) * v2.L.tax / 100)) + ' Hạ (trừ Kho máy chủ) · +' + ((kk.effect && kk.effect.expPct) || 0) + '% EXP nghề</small></button>' : '') + '<div class="note">Slot đã có người thuê. Phiên đấu giá kế tiếp mở sau khi hết hạn.</div>';
      else if (v2.st === 'wait') h += '<div class="note">Phiên đấu giá chưa mở.</div>';
      else {
        var t2 = v2.t; h += row('Giá cao nhất', t2.lead ? fmt(t2.hi) + ' Siêu · ' + (t2.lead === 'me' ? 'bạn' : esc(t2.lead)) : 'Chưa có (khởi điểm ' + fmt(C().startBid) + ')') + row('Phiên chốt sau', dur(dayStart(today + 1) - now)) + row('Giá tối thiểu để ra giá', fmt(t2.min) + ' Siêu');
        if (v2.pb) h += '<div class="note">✔ Bạn đang dẫn giá với ' + fmt(v2.pb.amt) + ' Siêu (đã khóa). Bị trả giá cao hơn hoặc thua khi chốt sẽ được hoàn lại.</div>';
        else { var mn2 = t2.min, mx2 = num(C().maxBid), st2 = num(C().minStep), opts = []; [0, 1, 4].forEach(function (m) { var a = mn2 + st2 * m; if (a < mx2 && opts.indexOf(a) < 0) opts.push(a); });
          h += opts.map(function (a, i) { return '<button class="btn' + (i ? '' : ' pri') + '" data-a="sl:bid:' + kk.id + ':' + V.n + ':' + a + '">Ra giá ' + fmt(a) + ' Siêu' + (i ? '' : '<small>Giá tối thiểu</small>') + '</button>'; }).join('') + '<button class="btn pri" data-a="sl:bid:' + kk.id + ':' + V.n + ':' + mx2 + '">💎 Mua đứt ' + fmt(mx2) + ' Siêu<small>Thắng ngay, không cần chờ chốt phiên</small></button><div class="note">Mỗi lần ra giá +' + fmt(st2) + ' Siêu, tối đa ' + fmt(mx2) + ' (= mua đứt). Siêu bị khóa khi ra giá và hoàn lại khi bị trả giá cao hơn / thua. Thắng: nhận thông báo trong game, thuê đến ' + dayName(1) + ' kế tiếp (tối thiểu ' + (+C().minLeaseDays || 1) + ' ngày).</div>'; }
      }
      h += '<button class="btn" data-a="sl:kind:' + kk.id + '">← ' + esc(kk.name) + '</button>';
    } else if (V.view === 'mine') {
      var any = 0; Object.keys(s.slots).forEach(function (key3) { var L = s.slots[key3]; if (!L.me || L.end <= now || L.fin) return; any = 1; var p3 = key3.split('|'); h += '<button class="btn" data-a="sl:own:' + p3[0] + ':' + p3[1] + ':' + p3[2] + '">' + K(L.kind).icon + ' ' + esc(kname(L.kind)) + ' #' + (+p3[2] + 1) + '<small>' + esc(cityName(p3[0])) + ' · còn ' + dur(L.end - now) + ' · doanh thu ' + fmt(L.vault) + ' Hạ</small></button>'; });
      (srvOn() ? (s.sbids || []).map(function (b) { return { state: 'live', kind: b.kind, n: b.n, pid: b.pid, amt: b.amt }; }) : Object.keys(s.bids).map(function (bk) { return s.bids[bk]; })).forEach(function (b) { if (b.state !== 'live') return; any = 1; h += row('🔨 ' + esc(kname(b.kind)) + ' #' + (b.n + 1) + ' · ' + esc(cityName(b.pid)), fmt(b.amt) + ' Siêu (khóa)'); });
      Object.keys(s.hold || {}).forEach(function (key4) { var o = s.hold[key4]; if (Object.keys(o).length) { any = 1; h += '<button class="btn" data-a="sl:hold:' + key4.split('|')[0] + ':' + key4.split('|')[1] + ':' + key4.split('|')[2] + '">📦 Nhận đồ kho tạm<small>' + esc(cityName(key4.split('|')[0])) + ' · ' + Object.keys(o).length + ' loại</small></button>'; } });
      var tr = s.treasury[pid]; h = (any ? '' : '<p>Bạn chưa thuê gian hàng nào.</p>') + h;
    } else if (V.view === 'mail') {
      h += s.mail.map(function (m) { return '<div class="row"><span style="color:var(--txt)">' + (m.r ? '' : '🔔 ') + esc(m.txt) + '<br><small style="color:var(--mut)">' + new Date(m.t).toLocaleString('vi-VN') + '</small></span></div>'; }).join('') || '<p>Chưa có thông báo.</p>';
      s.mail.forEach(function (m) { m.r = 1; }); X.persist();
    }
    var back = '<button class="btn" data-a="sl:city">🏯 Về thành</button>';
    X.openModal(title, msg + nav + wal + h + back);
  }
  /* Quản lý gian hàng của mình */
  function manage(key, L, k) {
    var now = Date.now(); tick(key, L, now); var pid = key.split('|')[0], n = +key.split('|')[2], h = '', tx = L.tax, cap = +C().taxMaxPct;
    h += row('Còn hạn', dur(L.end - now)) + row('Giá đã trả', fmt(L.paid) + ' Siêu') + row('Doanh thu chờ rút', fmt(L.vault) + ' Hạ') + row('Tổng đã kiếm', fmt(L.earned) + ' Hạ');
    if (!k.sap) {
      h += row('Thuế dịch vụ', '<b>' + tx + '%</b> (tối đa ' + cap + '%)') + '<div class="g2">' + [-5, -1, 1, 5].map(function (d) { return '<button class="btn" data-a="sl:tax:' + k.id + ':' + n + ':' + d + '">' + (d > 0 ? '+' : '') + d + '%</button>'; }).join('') + '</div>' +
        '<div class="note">Thuế áp dụng từ lượt dùng kế tiếp. ' + cityCut(pid) + '% thuế nộp chủ thành. Giai đoạn 1: khách là NPC mô phỏng (thuế càng cao khách càng ít); người chơi khác dùng gian hàng khi có máy chủ.</div>';
    }
    h += '<button class="btn pri" data-a="sl:col:' + k.id + ':' + n + '">💰 Rút doanh thu</button>';
    if (k.effect && k.effect.expPct) h += '<div class="note">Hiệu ứng: +' + k.effect.expPct + '% EXP nghề khi chế tạo (đang hiệu lực).</div>';
    if (k.effect && k.effect.petCap) h += '<div class="note">Hiệu ứng: túi Pet +' + k.effect.petCap + ' ô (đang hiệu lực).</div>';
    if (k.effect && k.effect.restStamina) { var cd = (st().cd[key] || 0) - now; h += '<button class="btn" data-a="sl:rest:' + n + '"' + (cd > 0 ? ' disabled' : '') + '>🧘 Bế quan<small>' + (cd > 0 ? 'Hồi chiêu ' + dur(cd) : 'Hồi đầy HP, linh lực, hồn lực và thể lực') + '</small></button>'; }
    if (k.effect && k.effect.capacity) {
      var sto = L.store = L.store || {}, used = Object.keys(sto).length, cap2 = +k.effect.capacity;
      h += row('Kho', used + '/' + cap2 + ' loại') + Object.keys(sto).map(function (id) { return '<div class="row"><span>' + esc(X.nameOf(id) || id) + ' ×' + sto[id] + '</span><span><button class="btn" style="width:auto;margin:0;min-height:36px" data-a="sl:wd:' + n + ':' + id + '">Lấy ra</button></span></div>'; }).join('') +
        '<h2 style="font-size:13px;margin:10px 0 2px;color:var(--gold)">Gửi từ túi</h2>' + (bagList().slice(0, 30).map(function (b) { return '<div class="row"><span>' + esc(X.nameOf(b.id) || b.id) + ' ×' + b.q + '</span><span><button class="btn" style="width:auto;margin:0;min-height:36px" data-a="sl:dep:' + n + ':' + b.id + '">Gửi hết</button></span></div>'; }).join('') || '<p>Túi trống.</p>');
    }
    if (k.sap) {
      h += row('Phí sạp nộp chủ thành', (+k.sap.feePct || 0) + '%') + '<h2 style="font-size:13px;margin:10px 0 2px;color:var(--gold)">Đang niêm yết (' + (L.list || []).length + '/' + k.sap.maxListings + ')</h2>' +
        ((L.list || []).map(function (l, i) { var ref = X.refPrice ? num(X.refPrice(l.id)) : 0; return '<div class="row"><span>' + esc(X.nameOf(l.id) || l.id) + ' ×' + l.qty + '<br><small style="color:var(--mut)">' + fmt(l.price) + ' Hạ/cái' + (ref ? ' · tham chiếu ' + fmt(ref) : ' · chưa có giá tham chiếu, khách NPC không mua') + '</small></span><span><button class="btn" style="width:auto;margin:0 4px 0 0;min-height:36px" data-a="sl:pr:' + n + ':' + i + ':-10">−10%</button><button class="btn" style="width:auto;margin:0 4px 0 0;min-height:36px" data-a="sl:pr:' + n + ':' + i + ':10">+10%</button><button class="btn" style="width:auto;margin:0;min-height:36px" data-a="sl:un:' + n + ':' + i + '">Gỡ</button></span></div>'; }).join('') || '<p>Chưa niêm yết gì.</p>') +
        '<h2 style="font-size:13px;margin:10px 0 2px;color:var(--gold)">Niêm yết từ túi (giá = tham chiếu)</h2>' + (bagList().filter(function (b) { return X.refPrice && num(X.refPrice(b.id)) > 0; }).slice(0, 30).map(function (b) { return '<div class="row"><span>' + esc(X.nameOf(b.id) || b.id) + ' ×' + b.q + '</span><span><button class="btn" style="width:auto;margin:0;min-height:36px" data-a="sl:ls:' + n + ':' + b.id + '">Bán hết</button></span></div>'; }).join('') || '<p>Không có vật phẩm có giá tham chiếu trong túi.</p>');
    }
    return h;
  }
  S.entry = function (cfg) {
    if (!X || !S.cfg || !cfg || !cfg.placeId) return ''; var p = place(cfg.placeId); if (!p || (C().placeKinds || []).indexOf(p.kind) < 0) return '';
    var n = X.ST() ? unread() : 0;
    return '<button class="cu-b" data-a="stlx"><b>🏬 Gian hàng cho thuê</b><small>Đấu giá thuê mỗi ' + dayName(1) + ' · ' + (+C().slotsPerKind || 4) + ' slot mỗi loại' + (n ? ' · 📬 ' + n + ' thông báo mới' : '') + '</small></button>';
  };
  S.open = function (cfg) {
    if (!X || !S.cfg) return X && X.toast('Chưa tải được cấu hình gian hàng (database/stalls.json).');
    V = { pid: cfg.placeId, view: 'home', msg: '', d: null };
    var go = function () { if (srvOn()) { V.msg = 'Đang tải…'; render(); refresh().then(function () { if (V && V.msg === 'Đang tải…') V.msg = ''; render(); }); } else { S.sync(); render(); } };
    if (S.srvOK == null && VG.acct && VG.acct.on && VG.acct.on()) probe().then(go); else go();
  };
  S.act = function (a) {
    if (!V || !X.ST()) return; var p = a.split(':'), c = p[1], s = st(), now = Date.now(), r = '';
    if (srvOn() && (c === 'bid' || c === 'tax' || c === 'cut' || c === 'use' || (c === 'col' && !(K(p[2]) || {}).sap))) return srvCmd(c, p);
    if (!srvOn()) S.sync();
    if (c === 'city') { V = null; return X.enter(); }
    if (c === 'home' || c === 'mine' || c === 'mail') V.view = c;
    else if (c === 'kind') { V.view = 'kind'; V.kind = p[2]; }
    else if (c === 'slot') { V.view = 'slot'; V.kind = p[2]; V.n = +p[3]; }
    else if (c === 'own') { var chg = V.pid !== p[2]; V.pid = p[2]; V.view = 'slot'; V.kind = p[3]; V.n = +p[4]; if (chg && srvOn()) return refresh().then(render); }
    else if (c === 'bid') { r = bid(p[2], +p[3], +p[4]); V.view = 'slot'; V.kind = p[2]; V.n = +p[3]; V.msg = r || (+p[4] >= num(C().maxBid) ? 'Mua đứt thành công! Gian hàng đã là của bạn.' : 'Đã ra giá ' + fmt(+p[4]) + ' Siêu (đã khóa). Kết quả được thông báo khi phiên chốt hoặc khi bị trả giá cao hơn.'); }
    else if (c === 'tax') { r = setTax(p[2], +p[3], +p[4]); V.msg = r; }
    else if (c === 'col') { V.msg = collect(p[2], +p[3]); }
    else if (c === 'rest') {
      var key = skey(V.pid, 'dongphu', +p[2]), L = s.slots[key], k = K('dongphu');
      if (!L || !L.me || L.end <= now) V.msg = 'Bạn không thuê Động phủ này.'; else if ((s.cd[key] || 0) > now) V.msg = 'Đang hồi chiêu.';
      else { X.rest(true); if (VG.wallet) { var W = VG.wallet.cfg().stamina; X.ST().sta = { v: W.max, t: now }; VG.wallet.hud(X.ST()); } s.cd[key] = now + (+k.effect.cooldownHours || 6) * 3600000; X.persist(); V.msg = 'Đã bế quan: hồi đầy HP, linh lực, hồn lực và thể lực.'; }
    }
    else if (c === 'dep' || c === 'wd' || c === 'ls' || c === 'pr' || c === 'un') { V.msg = manageAct(p, s, now); }
    else if (c === 'hold') { V.msg = holdAct(p[2], p[3], p[4]); }
    if (srvOn() && (c === 'kind' || c === 'slot' || c === 'home' || c === 'mine')) return refresh().then(render); /* dữ liệu máy chủ luôn mới khi chuyển màn */
    render();
  };
  function lease(n, kind) { var L = st().slots[skey(V.pid, kind, n)]; return L && L.me && L.end > Date.now() ? L : null; }
  function manageAct(p, s, now) {
    var c = p[1], n = +p[2], k, L;
    if (c === 'dep' || c === 'wd') { k = K('kho'); L = lease(n, 'kho'); if (!L) return 'Bạn không thuê Kho này.'; L.store = L.store || {}; }
    if (c === 'dep') { var id = p[3], q = X.ST().inv[id] | 0; if (q < 1) return 'Vật phẩm không còn trong túi.'; if (!(id in L.store) && Object.keys(L.store).length >= +k.effect.capacity) return 'Kho đầy.'; if (!takeBag(id, q)) return 'Không lấy được vật phẩm khỏi túi.'; L.store[id] = (L.store[id] || 0) + q; X.persist(); return 'Đã gửi ' + q + ' × ' + (X.nameOf(id) || id) + '.'; }
    if (c === 'wd') { var id2 = p[3], q2 = L.store[id2] | 0; if (q2 < 1) return ''; var r = X.bagAdd(X.ST(), id2, q2); if (!r || !r.ok) return (r && r.msg) || 'Túi đầy, chưa lấy ra được. Kho không bị mất đồ.'; delete L.store[id2]; X.persist(); return 'Đã lấy ' + q2 + ' × ' + (X.nameOf(id2) || id2) + ' ra túi.'; }
    k = K('sap'); L = lease(n, 'sap'); if (!L) return 'Bạn không thuê Sạp này.'; tick(skey(V.pid, 'sap', n), L, now); L.list = L.list || [];
    if (c === 'ls') { var id3 = p[3], q3 = X.ST().inv[id3] | 0, ref = X.refPrice ? num(X.refPrice(id3)) : 0; if (q3 < 1) return 'Vật phẩm không còn trong túi.'; if (!(ref > 0)) return 'Vật phẩm chưa có giá tham chiếu nên không niêm yết được.'; var ex = L.list.filter(function (l) { return l.id === id3; })[0]; if (!ex && L.list.length >= +k.sap.maxListings) return 'Sạp đã đủ ' + k.sap.maxListings + ' vị trí niêm yết.'; if (!takeBag(id3, q3)) return 'Không lấy được vật phẩm khỏi túi.'; if (ex) ex.qty += q3; else L.list.push({ id: id3, qty: q3, price: Math.max(1, Math.round(ref)), carry: 0 }); X.persist(); return 'Đã niêm yết ' + q3 + ' × ' + (X.nameOf(id3) || id3) + '.'; }
    var i = +p[3], l = L.list[i]; if (!l) return '';
    if (c === 'pr') { l.price = Math.max(1, Math.round(l.price * (1 + (+p[4]) / 100))); X.persist(); return 'Đã đổi giá: ' + fmt(l.price) + ' Hạ/cái.'; }
    if (c === 'un') { var r2 = X.bagAdd(X.ST(), l.id, l.qty); if (!r2 || !r2.ok) return (r2 && r2.msg) || 'Túi đầy, chưa gỡ được.'; L.list.splice(i, 1); X.persist(); return 'Đã gỡ khỏi sạp.'; }
    return '';
  }
  function holdAct(pid, kind, n) {
    var s = st(), key = skey(pid, kind, n), o = s.hold && s.hold[key]; if (!o) return 'Không có đồ kho tạm.'; var got = 0;
    Object.keys(o).forEach(function (id) { var r = X.bagAdd(X.ST(), id, o[id]); if (r && r.ok) { got++; delete o[id]; } });
    X.persist(); return got ? 'Đã nhận ' + got + ' loại vật phẩm.' + (Object.keys(o).length ? ' Còn ' + Object.keys(o).length + ' loại (túi đầy).' : '') : 'Túi đầy, chưa nhận được.';
  }

  /* ===== Chế độ máy chủ (giai đoạn 2): đăng nhập tài khoản + Worker /api/stall. Siêu lấy từ Kho máy chủ. ===== */
  function srvOn() { return !!(S.srvOK && VG.acct && VG.acct.on && VG.acct.on()); }
  function api(path, m, b) { return VG.acct.api(path, m, b); }
  function probe() { return api('/stall/mine').then(function (j) { S.srvOK = !!(j && j.ok); return S.srvOK; }); }
  function mirror(m) {
    var s = st(), key = skey(m.pid, m.kind, m.n), L = s.slots[key], k = K(m.kind) || {};
    if (!L || !L.srv) L = s.slots[key] = { me: 1, srv: 1, kind: m.kind, n: m.n, store: (L && L.store) || {}, list: (L && L.list) || [], vault: 0, last: Date.now() };
    L.since = m.since; L.end = m.end; L.tax = m.tax; L.earned = m.earned; L.paid = m.paid; L.fin = 0; L.name = (X.ST().char && X.ST().char.name) || 'Bạn';
    if (!k.sap) L.vault = m.vault; return L;
  }
  function applyMine(list) {
    var s = st(), seen = {}, now = Date.now(); (list || []).forEach(function (m) { seen[skey(m.pid, m.kind, m.n)] = 1; mirror(m); });
    Object.keys(s.slots).forEach(function (key) { var L = s.slots[key]; if (L.srv && !seen[key] && !L.fin) { if (!(K(L.kind) || {}).sap) L.vault = 0; L.end = Math.min(L.end, now); finalize(key, L, now); } });
  }
  function refresh() { return api('/stall?pid=' + encodeURIComponent(V.pid)).then(function (j) { if (j && j.ok) { V.d = j; applyMine(j.mine); applyFx(); } else V.msg = (j && j.err) || 'Không kết nối được máy chủ.'; }); }
  function srvSync() {
    var s = st(); return api('/stall/mine?since=' + (s.nseen || 0)).then(function (j) {
      if (!j || !j.ok) { if (j && (j._s === 404 || j._s === 503)) S.srvOK = false; return; }
      s.sbids = j.bids || []; applyMine(j.mine);
      var ns = j.notes || [], fresh = s.nseen == null ? [] : ns;
      s.nseen = Math.max(s.nseen || 0, j.now || 0, ns.reduce(function (m, x) { return Math.max(m, x.ts); }, 0));
      fresh.forEach(function (x) { s.mail.unshift({ t: x.ts, txt: x.x, r: 0 }); if (X.say) X.say(x.x); });
      if (fresh.length) X.toast(fresh[fresh.length - 1].x + (fresh.length > 1 ? ' (+' + (fresh.length - 1) + ' tin)' : ''));
      applyFx(); X.persist(); if (V && V.d) { /* giữ dữ liệu thành đang mở mới nhất */ }
    });
  }
  function srvCmd(c, p) {
    var pid = V.pid, kind = p[2], n = +p[3], req;
    if (c === 'bid') req = api('/stall/bid', 'POST', { pid: pid, kind: kind, n: n, amt: +p[4] }).then(function (j) { V.view = 'slot'; V.kind = kind; V.n = n; V.msg = j.err ? j.err : j.buyout ? 'Mua đứt thành công! Gian hàng đã là của bạn.' : 'Đã ra giá ' + fmt(+p[4]) + ' Siêu (khóa trong Kho). Bị trả giá cao hơn sẽ được hoàn và thông báo.'; });
    else if (c === 'tax') { var L = st().slots[skey(pid, kind, n)]; req = api('/stall/tax', 'POST', { pid: pid, kind: kind, n: n, tax: (L ? L.tax : 0) + (+p[4]) }).then(function (j) { V.msg = j.err || ''; }); }
    else if (c === 'col') req = api('/stall/col', 'POST', { pid: pid, kind: kind, n: n }).then(function (j) { V.msg = j.err || 'Đã rút ' + fmt(j.got) + ' Hạ vào Kho máy chủ.'; });
    else if (c === 'cut') req = api('/stall/city', 'POST', { pid: pid, cut: ((V.d && V.d.city && V.d.city.cut) || 0) + (+p[2]) }).then(function (j) { V.msg = j.err || 'Đã đặt tỷ lệ nộp thành ' + j.cut + '%.'; });
    else if (c === 'use') req = api('/stall/use', 'POST', { pid: pid, kind: kind, n: n }).then(function (j) { if (j.ok) { st().use[j.kind] = { until: j.until }; X.persist(); } V.msg = j.err || 'Đã dùng trạm 1 giờ (phí ' + fmt(j.fee) + ' Hạ). Hiệu ứng áp dụng khi chế tạo.'; });
    return req.then(function () { return refresh(); }).then(render);
  }

  S.bind = function (ctx) { X = ctx; };
  S.load = function () {
    return fetch('database/stalls.json?t=' + Date.now()).then(function (r) { if (!r.ok) throw 0; return r.json(); })
      .catch(function () { return VG.fetchJSON ? VG.fetchJSON('database/stalls.json').catch(function () { return null; }) : null; })
      .then(function (j) { S.cfg = j && Array.isArray(j.kinds) && j.kinds.length ? j : null; return S.cfg; });
  };
  /* test/dev: dùng nội bộ */
  S._t = { srvOn: srvOn, standing: standing, dayIdx: dayIdx, dow: dow, nextMonday: nextMonday, leaseEndDay: leaseEndDay, settle: settle, st: st, bid: function (pid, kind, n, amt) { V = { pid: pid }; return bid(kind, n, amt); }, tick: tick, setV: function (v) { V = v; } };
})(typeof window != 'undefined' ? window : globalThis);
