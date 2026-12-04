/* vg-wallet.js — Thể lực di chuyển + Tiền tệ 3 quốc gia cho Vân Giáp.
   Cấu hình: database/currency.json (thiếu file thì dùng mặc định bên dưới).
   Save (vg_save_v1): ST.sta = {v, t} thể lực + mốc hồi (ms); ST.cur = {1:n,2:n,3:n} tiền theo id quốc gia. Save cũ không có khóa này vẫn chạy (khởi tạo khi vào game). */
(function (g) {
  var VG = g.VG = g.VG || {}, W = VG.wallet = {};
  var CFG = { stamina: { max: 400, regenPerHour: 50, costPerStep: 1 }, rate: 10,
    currencies: [{ country: 1, id: 'lam_te', name: 'Lam Tệ', color: '#3a8dff' }, { country: 2, id: 'kim_te', name: 'Kim Tệ', color: '#f2c230' }, { country: 3, id: 'xich_te', name: 'Xích Tệ', color: '#e0463c' }] };
  var TIERS = [['thuong', 'Thường', 1], ['trung', 'Trung', 100], ['cao', 'Cao', 1e4], ['sieu', 'Siêu', 1e6]];
  var X = null, esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var fmt = function (n) { return Math.round(n).toLocaleString('en-US'); };
  W.cfg = function () { return CFG; };
  W.bind = function (ctx) { X = ctx; };           /* ctx: {ST:()=>ST, persist, renderHUD, toast} */
  W.load = function () {
    var get = function (p) { return fetch(p + '?t=' + Date.now()).then(function (r) { if (!r.ok) throw 0; return r.json(); }).catch(function () { return VG.fetchJSON ? VG.fetchJSON(p).catch(function () { return null; }) : null; }); };
    return get('database/currency.json').then(function (j) {
      if (!j || typeof j !== 'object') return;
      var s = j.stamina || {};
      if (+s.max > 0) CFG.stamina.max = Math.floor(+s.max);
      if (+s.regenPerHour > 0) CFG.stamina.regenPerHour = +s.regenPerHour;
      if (+s.costPerStep > 0) CFG.stamina.costPerStep = Math.floor(+s.costPerStep);
      if (+j.rate > 0) CFG.rate = +j.rate;
      if (Array.isArray(j.currencies) && j.currencies.length) CFG.currencies = j.currencies.filter(function (c) { return c && +c.country > 0 && c.name; });
    }).catch(function () {});
  };

  /* ===== Thể lực ===== */
  W.init = function (ST) {
    if (!ST.sta || typeof ST.sta !== 'object' || !isFinite(+ST.sta.v)) ST.sta = { v: CFG.stamina.max, t: Date.now() };
    if (!ST.cur || typeof ST.cur !== 'object' || Array.isArray(ST.cur)) ST.cur = {};
    CFG.currencies.forEach(function (c) { if (!(+ST.cur[c.country] >= 0)) ST.cur[c.country] = 0; });
    return ST;
  };
  W.sta = function (ST) {
    W.init(ST); var s = ST.sta, max = CFG.stamina.max, now = Date.now(), per = 3600000 / CFG.stamina.regenPerHour;
    if (s.t > now) s.t = now;
    if (s.v >= max) { s.v = Math.min(s.v, Math.max(s.v, max)); s.t = now; return { v: s.v, max: max, next: 0 }; }
    var gain = Math.floor((now - s.t) / per);
    if (gain > 0) { s.v = Math.min(max, s.v + gain); s.t = s.v >= max ? now : s.t + gain * per; }
    return { v: s.v, max: max, next: s.v >= max ? 0 : Math.ceil(per - (now - s.t)) };
  };
  W.useSta = function (ST, n) {
    n = n || CFG.stamina.costPerStep; var r = W.sta(ST);
    if (r.v < n) return false;
    if (r.v >= r.max) ST.sta.t = Date.now();
    ST.sta.v = r.v - n; return true;
  };
  W.hud = function (ST) {
    var el = document.getElementById('pSta'); if (!el || !ST) return;
    if (ST.realm) { el.style.display = 'none'; return; }
    var r = W.sta(ST); el.style.display = ''; el.textContent = '⚡ ' + r.v + '/' + r.max;
    el.style.color = r.v <= 0 ? '#ff9a8f' : r.v < r.max * .15 ? '#ffd34d' : '';
    el.title = 'Thể lực di chuyển: mỗi ô đi tốn ' + CFG.stamina.costPerStep + '. Hồi ' + CFG.stamina.regenPerHour + ' mỗi giờ.' + (r.next ? ' Còn ' + Math.ceil(r.next / 1000) + ' giây nữa hồi +1.' : '');
  };

  /* ===== Tiền tệ quốc gia ===== */
  W.have = function (ST, cid) { return Math.max(0, Math.floor(+(W.init(ST).cur[cid]) || 0)); };
  W.name = function (cid) { var c = CFG.currencies.filter(function (x) { return +x.country === +cid; })[0]; return c ? c.name : 'Tiền tệ'; };
  W.add = function (ST, cid, n) { W.init(ST); ST.cur[cid] = Math.max(0, W.have(ST, cid) + Math.floor(n)); };
  W.pay = function (ST, cid, n) { n = Math.floor(n); if (W.have(ST, cid) < n) return false; ST.cur[cid] -= n; return true; };
  /* Linh thạch: tổng giá trị quy về LT Thường; trả tiền lấy từ bậc thấp trước, thối lại bằng bậc cao nhất có thể */
  W.wealth = function (ST) { return TIERS.reduce(function (t, x) { return t + Math.floor(+ST.stones[x[0]] || 0) * x[2]; }, 0); };
  W.payStones = function (ST, n) {
    n = Math.ceil(n); if (!(n >= 0) || W.wealth(ST) < n) return false;
    var r = n, i, use;
    for (i = 0; i < TIERS.length && r > 0; i++) { use = Math.min(Math.floor(+ST.stones[TIERS[i][0]] || 0), Math.ceil(r / TIERS[i][2])); ST.stones[TIERS[i][0]] = Math.floor(+ST.stones[TIERS[i][0]] || 0) - use; r -= use * TIERS[i][2]; }
    var c = -r; for (i = TIERS.length - 1; i >= 0 && c > 0; i--) { use = Math.floor(c / TIERS[i][2]); if (use) { ST.stones[TIERS[i][0]] = Math.floor(+ST.stones[TIERS[i][0]] || 0) + use; c -= use * TIERS[i][2]; } }
    return true;
  };
  /* Đổi linh thạch → tiền quốc gia (một chiều). Trả {ok,msg} */
  W.exchange = function (ST, cid, tier, qty) {
    W.init(ST); qty = Math.floor(+qty);
    var t = TIERS.filter(function (x) { return x[0] === tier; })[0], c = CFG.currencies.filter(function (x) { return +x.country === +cid; })[0];
    if (!c || !t) return { ok: false, msg: 'Loại tiền hoặc loại linh thạch không hợp lệ.' };
    if (!(qty > 0)) return { ok: false, msg: 'Hãy nhập số lượng linh thạch muốn đổi (≥ 1).' };
    var have = Math.floor(+ST.stones[tier] || 0);
    if (have < qty) return { ok: false, msg: 'Không đủ Linh thạch ' + t[1] + ': cần ' + fmt(qty) + ', đang có ' + fmt(have) + '.' };
    var gain = Math.round(qty * t[2] * CFG.rate);
    ST.stones[tier] = have - qty; ST.cur[cid] = W.have(ST, cid) + gain;
    return { ok: true, gain: gain, msg: 'Đã đổi ' + fmt(qty) + ' LT ' + t[1] + ' → +' + fmt(gain) + ' ' + c.name + '.' };
  };

  /* ===== Giao diện trong Túi đồ ===== */
  var CSS = '#vgb-wal{display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin:0 0 6px;padding:5px 8px;border:1px solid #225468;border-radius:8px;background:#0b1a24;font:11px system-ui,sans-serif;color:#cfe3ec}' +
    '#vgb-wal .cu{display:inline-flex;align-items:center;gap:4px;white-space:nowrap}#vgb-wal .cu i{width:9px;height:9px;border-radius:50%;display:inline-block}#vgb-wal b{font-weight:700}' +
    '#vgb-wal button{margin-left:auto;min-height:32px;padding:0 10px;border-radius:7px;border:1px solid #c9a25e;background:linear-gradient(#b78f50,#77552d);color:#fff;font:bold 11px system-ui;cursor:pointer}' +
    '#wxo{position:fixed;inset:0;z-index:9999;background:#000b;display:flex;align-items:center;justify-content:center;padding:calc(10px + env(safe-area-inset-top,0px)) 10px calc(10px + env(safe-area-inset-bottom,0px))}' +
    '#wxo .bx{width:100%;max-width:420px;max-height:100%;overflow:auto;background:linear-gradient(145deg,#263e47,#101d25);border:1px solid #e4c27b;border-radius:12px;padding:12px 14px;color:#f3e7c9;font:13px/1.4 system-ui,sans-serif}' +
    '#wxo h3{margin:0 0 6px;color:#e4c27b;font-size:15px}#wxo h5{margin:10px 0 4px;color:#e4c27b;font-size:12px}#wxo .rw{display:flex;gap:6px;flex-wrap:wrap}' +
    '#wxo .rw button{flex:1 1 40%;min-height:44px;border-radius:8px;border:1px solid #8d754b;background:#1a2d36;color:#f3e7c9;font:inherit;cursor:pointer}#wxo .rw button.on{background:linear-gradient(#b68d4d,#75542c);font-weight:bold}' +
    '#wxo input{width:100%;box-sizing:border-box;min-height:44px;border-radius:8px;border:1px solid #8d754b;background:#14242d;color:#f3e7c9;font-size:16px;padding:0 10px}' +
    '#wxo .pv{margin:8px 0;color:#e4c27b}#wxo .er{color:#ff9a8f;min-height:16px;font-size:12px}#wxo .go{display:block;width:100%;min-height:46px;margin-top:6px;border-radius:8px;border:1px solid #c9a25e;background:linear-gradient(#b78f50,#77552d);color:#fff;font:bold 14px system-ui;cursor:pointer}#wxo .go.cl{background:#1a2d36;border-color:#8d754b}';
  function css() { if (document.getElementById('vgwal-css')) return; var s = document.createElement('style'); s.id = 'vgwal-css'; s.textContent = CSS; document.head.appendChild(s); }
  W.stripHtml = function (ST) {
    css(); W.init(ST);
    return '<div id="vgb-wal">' + CFG.currencies.map(function (c) { return '<span class="cu" title="' + esc(c.name) + '"><i style="background:' + esc(c.color || '#aaa') + '"></i>' + esc(c.name) + ' <b>' + fmt(W.have(ST, c.country)) + '</b></span>'; }).join('') +
      '<button type="button" data-wal="ex">⇄ Đổi linh thạch</button></div>';
  };
  W.refresh = function () { var el = document.getElementById('vgb-wal'); if (el && X) { var tmp = document.createElement('div'); tmp.innerHTML = W.stripHtml(X.ST()); el.innerHTML = tmp.firstChild.innerHTML; } if (X) W.hud(X.ST()); };
  var sel = { cid: 0, tier: 'thuong' };
  W.openExchange = function () {
    if (!X) return; css(); var ST = W.init(X.ST()); if (!sel.cid) sel.cid = CFG.currencies[0].country;
    var old = document.getElementById('wxo'); if (old) old.remove();
    var o = document.createElement('div'); o.id = 'wxo';
    function draw(msg, bad) {
      var t = TIERS.filter(function (x) { return x[0] === sel.tier; })[0], qv = (o.querySelector('input') || {}).value || '';
      o.innerHTML = '<div class="bx"><h3>Đổi linh thạch sang tiền quốc gia</h3><div>Tỉ lệ: 1 LT Thường = ' + fmt(CFG.rate) + ' tiền · Trung ×100 · Cao ×10.000 · Siêu ×1.000.000. Đổi một chiều, không đổi ngược lại.</div>' +
        '<h5>Loại tiền</h5><div class="rw">' + CFG.currencies.map(function (c) { return '<button data-c="' + c.country + '" class="' + (+c.country === +sel.cid ? 'on' : '') + '">' + esc(c.name) + '<br><small>Có ' + fmt(W.have(ST, c.country)) + '</small></button>'; }).join('') + '</div>' +
        '<h5>Linh thạch dùng để đổi</h5><div class="rw">' + TIERS.map(function (x) { return '<button data-t="' + x[0] + '" class="' + (x[0] === sel.tier ? 'on' : '') + '">' + x[1] + '<br><small>Có ' + fmt(ST.stones[x[0]] || 0) + '</small></button>'; }).join('') + '</div>' +
        '<h5>Số lượng linh thạch ' + t[1] + '</h5><input type="number" inputmode="numeric" min="1" step="1" value="' + esc(qv) + '" placeholder="Nhập số lượng">' +
        '<div class="pv" id="wxp"></div><div class="er" id="wxe" style="' + (msg && !bad ? 'color:#9fe6c8' : '') + '">' + esc(msg || '') + '</div>' +
        '<button class="go" data-w="do">Đổi</button><button class="go cl" data-w="close">Đóng</button></div>';
      var inp = o.querySelector('input'), pv = o.querySelector('#wxp');
      var upd = function () { var q = Math.floor(+inp.value); pv.textContent = q > 0 ? 'Nhận: +' + fmt(q * t[2] * CFG.rate) + ' ' + W.name(sel.cid) : ''; };
      inp.addEventListener('input', upd); upd();
    }
    o.addEventListener('click', function (e) {
      if (e.target === o) return o.remove();
      var b = e.target.closest('button'); if (!b) return;
      if (b.dataset.c) { sel.cid = +b.dataset.c; draw(); }
      else if (b.dataset.t) { sel.tier = b.dataset.t; draw(); }
      else if (b.dataset.w === 'close') o.remove();
      else if (b.dataset.w === 'do') {
        var r = W.exchange(X.ST(), sel.cid, sel.tier, o.querySelector('input').value);
        if (r.ok) { X.persist(); X.renderHUD && X.renderHUD(); W.refresh(); o.querySelector('input').value = ''; X.toast && X.toast(r.msg); }
        draw(r.msg, !r.ok);
      }
    });
    document.body.appendChild(o); draw();
  };
  document.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('[data-wal="ex"]'); if (b) { e.preventDefault(); W.openExchange(); } });
})(typeof window != 'undefined' ? window : globalThis);
