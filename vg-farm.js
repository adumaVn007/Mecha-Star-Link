/* vg-farm.js — Linh điền (nông trại) cho Vân Giáp.
   Địa điểm kind 'farm' trên worldmap. Dữ liệu: database/linh-dien.json (cấu hình) + database/linh-duoc.json (growH = giờ thật để mọc).
   Save: ST.farm = { <placeId>: { rentEnd: ms, slots: n, plots: [null | {id, t0, t1, q}] } } — nằm trong save thường (vg_save_v1), không ghi GitHub.
   Trồng 1 linh dược -> thu q (>=2) sau growH giờ thật (tính cả lúc offline). Thuê hết hạn: cây giữ nguyên, chỉ không trồng/thu được cho tới khi thuê lại. */
(function (g) {
  var VG = g.VG = g.VG || {}, F = VG.farm = { cfg: null, herbs: {} }, X = null, V = null, tmr = 0;
  var SN = ['thuong', 'trung', 'cao', 'sieu'], SL = { thuong: 'Thường', trung: 'Trung', cao: 'Cao', sieu: 'Siêu' };
  var TN = ['', 'Hoàng', 'Huyền', 'Địa', 'Thiên', 'Thánh', 'Thần'];
  var DEF = { slots: { base: 2, max: 10, unlock: [{ thuong: 300 }, { thuong: 1000 }, { trung: 30 }, { trung: 100 }, { cao: 3 }, { cao: 10 }, { cao: 30 }, { sieu: 1 }] },
    rent: { maxDays: 30, options: [{ days: 3, cost: { thuong: 100 } }, { days: 7, cost: { thuong: 200 } }, { days: 30, cost: { trung: 8 } }] }, yield: { base: 2, perDay: 1 }, plantTiers: [1, 2, 3, 4, 5] };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  function J(p) {
    return fetch(p + '?t=' + Date.now()).then(function (r) { if (!r.ok) throw 0; return r.json(); })
      .catch(function () { return VG.fetchJSON ? VG.fetchJSON(p).catch(function () { return null; }) : null; });
  }
  F.load = function () {
    return Promise.all([J('database/linh-dien.json'), J('database/linh-duoc.json')]).then(function (a) {
      var c = a[0] || {}; F.cfg = { slots: Object.assign({}, DEF.slots, c.slots || {}), rent: Object.assign({}, DEF.rent, c.rent || {}), yield: Object.assign({}, DEF.yield, c.yield || {}), plantTiers: c.plantTiers || DEF.plantTiers };
      F.herbs = {}; ((a[1] && a[1].materials) || []).forEach(function (m) { if (m && m.id) F.herbs[m.id] = m; });
    });
  };
  F.init = function (ctx) { X = ctx; };
  var ST = function () { return X.ST(); };
  function plantable(h) { return h && +h.growH > 0 && F.cfg.plantTiers.indexOf(h.tier | 0) >= 0; }
  F.yieldOf = function (h) { var y = F.cfg.yield; return Math.max(2, Math.floor(+y.base || 2) + Math.floor((+h.growH || 0) / 24 * (+y.perDay || 0))); };
  function farmOf(id) {
    var S = ST(), f = S.farm = S.farm && typeof S.farm === 'object' ? S.farm : {}, b = +F.cfg.slots.base || 2, mx = +F.cfg.slots.max || 10;
    var o = f[id] = f[id] || { rentEnd: 0, slots: b, plots: [] };
    o.slots = Math.max(b, Math.min(mx, o.slots | 0 || b)); if (!Array.isArray(o.plots)) o.plots = [];
    while (o.plots.length < o.slots) o.plots.push(null); return o;
  }
  var cost = function (c) { return SN.filter(function (k) { return +c[k] > 0; }).map(function (k) { return c[k] + ' LT ' + SL[k]; }).join(' + ') || 'Miễn phí'; };
  var afford = function (c) { var S = ST(); return SN.every(function (k) { return (S.stones[k] | 0) >= (+c[k] || 0); }); };
  var pay = function (c) { var S = ST(); SN.forEach(function (k) { if (+c[k] > 0) S.stones[k] = (S.stones[k] | 0) - Math.floor(+c[k]); }); };
  var have = function (id) { var S = ST(); return (S.inv && S.inv[id] | 0) + (S.petBag && S.petBag[id] | 0); };
  function take(id, n) { var S = ST(), t = n; ['inv', 'petBag'].forEach(function (k) { if (t > 0 && S[k] && S[k][id]) { var d = Math.min(t, S[k][id]); S[k][id] -= d; t -= d; if (S[k][id] <= 0) delete S[k][id]; } }); }
  function dur(ms) {
    var s = Math.max(0, Math.ceil(ms / 1000)), d = Math.floor(s / 86400), h = Math.floor(s % 86400 / 3600), m = Math.floor(s % 3600 / 60);
    return d ? d + 'n ' + h + 'g' : h ? h + 'g ' + m + 'p' : m ? m + 'p ' + (s % 60) + 's' : s + 's';
  }
  F.open = function (pl) { V = { id: pl.id, name: pl.name, view: 'main', msg: '' }; farmOf(pl.id).name = pl.name; F.render(); };
  F.render = function () {
    if (!V || !F.cfg) return; var S = ST(), o = farmOf(V.id), now = Date.now(), rented = o.rentEnd > now, h = '', mx = +F.cfg.slots.max || 10;
    if (V.msg) h += '<div class="note" style="margin:0 0 8px;color:var(--gold)">' + esc(V.msg) + '</div>';
    h += '<p>Linh thạch: ' + SN.map(function (k) { return (S.stones[k] | 0) + ' ' + SL[k]; }).join(' · ') + '</p>';
    if (V.view === 'pick') {
      var L = Object.keys(F.herbs).map(function (i) { return F.herbs[i]; }).filter(function (m) { return plantable(m) && have(m.id) > 0; }).sort(function (a, b) { return a.tier - b.tier || a.stt - b.stt; });
      h += '<p>Chọn linh dược gieo vào ô ' + (V.slot + 1) + ' (tốn 1 cây, thu hoạch nhiều hơn):</p>';
      h += L.map(function (m) { return '<button class="btn" data-a="f:p:' + V.slot + ':' + esc(m.id) + '">' + esc(m.name) + ' ×' + have(m.id) + '<small>' + TN[m.tier] + ' Giai · mọc ' + dur(m.growH * 3600000) + ' → thu ' + F.yieldOf(m) + '</small></button>'; }).join('') || '<div class="note">Trong túi chưa có linh dược trồng được (Hoàng → Thánh Giai). Thần Giai không trồng được.</div>';
      return X.openModal(V.name, h + '<button class="btn" data-a="f:main">← Quay lại</button>');
    }
    h += row('Thuê linh điền', rented ? '<span class="ftm" data-t="' + o.rentEnd + '">còn ' + dur(o.rentEnd - now) + '</span>' : (o.rentEnd ? 'Đã hết hạn (cây vẫn giữ)' : 'Chưa thuê')) + row('Số ô trồng', o.slots + '/' + mx);
    h += (F.cfg.rent.options || []).map(function (r, i) { return '<button class="btn" data-a="f:r:' + i + '"' + (afford(r.cost) ? '' : ' disabled') + '>🏡 Thuê ' + r.days + ' ngày<small>' + esc(cost(r.cost)) + (rented ? ' · cộng dồn thời hạn' : '') + '</small></button>'; }).join('');
    h += '<h2 style="font-size:13px;margin:12px 0 2px;color:var(--gold)">Ô trồng</h2>';
    o.plots.forEach(function (p, i) {
      var m = p && F.herbs[p.id], nm = p ? esc(m ? m.name : p.id) : '';
      if (!p) h += '<button class="btn" data-a="f:s:' + i + '"' + (rented ? '' : ' disabled') + '>🌱 Ô ' + (i + 1) + ' — trống<small>' + (rented ? 'Chạm để gieo linh dược' : 'Cần thuê linh điền') + '</small></button>';
      else if (now >= p.t1) h += '<button class="btn pri" data-a="f:h:' + i + '"' + (rented ? '' : ' disabled') + '>🌾 Ô ' + (i + 1) + ' — ' + nm + ' đã chín<small>Thu hoạch ×' + p.q + (rented ? '' : ' · cần thuê lại') + '</small></button>';
      else h += '<div class="row"><span>🌿 Ô ' + (i + 1) + ' — ' + nm + '</span><span class="ftm" data-t="' + p.t1 + '">' + dur(p.t1 - now) + '</span></div>';
    });
    if (o.slots < mx) { var c = F.cfg.slots.unlock[o.slots - (+F.cfg.slots.base || 2)] || {}; h += '<button class="btn" data-a="f:u"' + (afford(c) ? '' : ' disabled') + '>➕ Mở ô ' + (o.slots + 1) + '<small>' + esc(cost(c)) + '</small></button>'; }
    h += '<div class="note">Thời gian mọc tính theo giờ thật (kể cả khi tắt game), từ 2 giờ đến 7 ngày tùy linh dược. Trồng 1 thu tối thiểu 2; mọc càng lâu thu càng nhiều.</div><button class="btn" data-a="close">Rời đi</button>';
    X.openModal(V.name, h); clearInterval(tmr);
    tmr = setInterval(function () {
      var ov = document.getElementById('ov'); if (!V || !ov || !ov.classList.contains('show') || document.getElementById('oT').textContent !== V.name) return clearInterval(tmr);
      var done = false; ov.querySelectorAll('.ftm').forEach(function (e) { var l = +e.dataset.t - Date.now(); if (l <= 0) done = true; else e.textContent = (e.textContent.indexOf('còn') === 0 ? 'còn ' : '') + dur(l); });
      if (done) F.render();
    }, 1000);
  };
  /* Thông báo hệ thống khi sắp hết hạn thuê: còn <24 giờ, còn <3 giờ, đã hết hạn (mỗi mốc 1 lần cho mỗi lần thuê) */
  F.check = function () {
    if (!X || !F.cfg) return; var S = ST(), f = S.farm, now = Date.now(), ch = false; if (!f) return;
    Object.keys(f).forEach(function (id) {
      var o = f[id]; if (!o || !(o.rentEnd > 0)) return; var left = o.rentEnd - now, nm = o.name || 'Linh điền', m = '';
      if (left <= 0) { if (!o.w0) { o.w0 = o.w3 = o.w24 = 1; m = '⚠ ' + nm + ': đã hết hạn thuê. Cây vẫn giữ, hãy thuê lại để thu hoạch.'; } }
      else if (left <= 3 * 3600000) { if (!o.w3) { o.w3 = o.w24 = 1; m = '⚠ ' + nm + ': chỉ còn ' + dur(left) + ' là hết hạn thuê!'; } }
      else if (left <= 24 * 3600000) { if (!o.w24) { o.w24 = 1; m = '⚠ ' + nm + ': còn ' + dur(left) + ' là hết hạn thuê, nhớ gia hạn.'; } }
      if (m) { ch = true; X.toast(m); X.say(m); }
    });
    if (ch) X.persist();
  };
  F.watch = function () { clearInterval(F._w); F.check(); F._w = setInterval(F.check, 60000); };
  var row = function (a, b) { return '<div class="row"><span>' + a + '</span><span>' + b + '</span></div>'; };
  F.act = function (a) {
    var p = a.split(':'), S = ST(), o, now = Date.now(); if (!V) return true; o = farmOf(V.id); V.msg = '';
    if (p[1] === 'main') V.view = 'main';
    else if (p[1] === 'r') {
      var r = F.cfg.rent.options[+p[2]], cap = (+F.cfg.rent.maxDays || 30) * 86400000;
      if (!r) V.msg = 'Gói thuê không hợp lệ.'; else if (!afford(r.cost)) V.msg = 'Không đủ linh thạch.';
      else if (Math.max(o.rentEnd, now) + r.days * 86400000 - now > cap) V.msg = 'Thời hạn thuê tối đa ' + (+F.cfg.rent.maxDays || 30) + ' ngày.';
      else { pay(r.cost); o.rentEnd = Math.max(o.rentEnd, now) + r.days * 86400000; o.w24 = o.w3 = o.w0 = 0; V.msg = 'Đã thuê thêm ' + r.days + ' ngày.'; }
    } else if (p[1] === 's') { if (o.rentEnd > now && !o.plots[+p[2]]) { V.view = 'pick'; V.slot = +p[2]; } }
    else if (p[1] === 'p') {
      var i = +p[2], id = p.slice(3).join(':'), m = F.herbs[id];
      if (o.rentEnd <= now) V.msg = 'Cần thuê linh điền.'; else if (o.plots[i]) V.msg = 'Ô này đã có cây.';
      else if (!plantable(m) || have(id) < 1) V.msg = 'Không thể trồng linh dược này.';
      else { take(id, 1); o.plots[i] = { id: id, t0: now, t1: now + m.growH * 3600000, q: F.yieldOf(m) }; if (VG.quest && VG.quest.plant) VG.quest.plant(id); V.msg = 'Đã gieo ' + m.name + ': chín sau ' + dur(m.growH * 3600000) + '.'; V.view = 'main'; }
    } else if (p[1] === 'h') {
      var k = +p[2], c = o.plots[k], hm = c && F.herbs[c.id];
      if (o.rentEnd <= now) V.msg = 'Cần thuê lại linh điền để thu hoạch.'; else if (!c || now < c.t1) V.msg = 'Cây chưa chín.';
      else if (!VG.bag || !VG.bag.add) V.msg = 'Chưa có hệ thống túi đồ.';
      else {
        var snap = JSON.stringify({ inv: S.inv, petBag: S.petBag, items: S.items }), res = VG.bag.add(S, c.id, c.q);
        if (!res.ok) { var d = JSON.parse(snap); S.inv = d.inv; S.petBag = d.petBag; S.items = d.items; V.msg = 'Chưa thu hoạch: ' + (res.msg || 'túi đầy.'); }
        else { o.plots[k] = null; if (VG.quest && VG.quest.harvest) VG.quest.harvest(c.id, 1); V.msg = 'Thu hoạch ' + c.q + '× ' + (hm ? hm.name : c.id) + '.' + (res.msg ? ' ' + res.msg : ''); X.say('Thu hoạch ' + c.q + '× ' + (hm ? hm.name : c.id) + ' tại ' + V.name + '.'); }
      }
    } else if (p[1] === 'u') {
      var mx = +F.cfg.slots.max || 10, cc = F.cfg.slots.unlock[o.slots - (+F.cfg.slots.base || 2)] || {};
      if (o.slots >= mx) V.msg = 'Đã mở tối đa.'; else if (!afford(cc)) V.msg = 'Không đủ linh thạch.'; else { pay(cc); o.slots++; o.plots.push(null); V.msg = 'Đã mở ô ' + o.slots + '.'; }
    }
    X.persist(); X.renderHUD(); F.render(); return true;
  };
})(typeof window != 'undefined' ? window : globalThis);
