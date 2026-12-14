/* vg-forge-common.js — phần dùng chung cho Luyện Kỹ Đài (vg-skillforge.js) và Prime Hangar (vg-prime.js).
   - Khung lớp phủ toàn màn hình theo màu game, icon nguyên liệu, tên/phẩm nguyên liệu (database/city-items.json),
     ngữ cảnh save: ctx = {get, persist, toast, onClose} (Túi đồ truyền vào); thiếu thì lấy VG.bag.state() + VG.game.save.
   - VG.forge.load(src) nạp script theo nhu cầu (Túi đồ gọi, nên index.html không phải thêm thẻ <script>). */
(function (g) {
  var VG = g.VG = g.VG || {};
  if (VG.forge) return;
  var F = VG.forge = {};
  var num = F.num = function (v) { v = +v; return isFinite(v) ? v : 0; };
  F.esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  F.fmt = function (n) { return Math.floor(num(n)).toLocaleString('vi-VN'); };
  var loaded = {};
  F.load = function (src) {
    if (loaded[src]) return loaded[src];
    loaded[src] = new Promise(function (ok, no) {
      var s = document.createElement('script'); s.src = src; s.onload = function () { ok(true); };
      s.onerror = function () { delete loaded[src]; no(new Error('Không tải được ' + src)); };
      document.head.appendChild(s);
    });
    return loaded[src];
  };
  /* ===== Ngữ cảnh save ===== */
  F.ctx = function (ctx) {
    ctx = ctx || {};
    var get = ctx.get || function () { return VG.bag && VG.bag.state ? VG.bag.state() : null; };
    return {
      get: function () { var ST = get(); if (ST && VG.bag && VG.bag.init) VG.bag.init(ST); return ST; },
      persist: function () { try { if (ctx.persist) ctx.persist(); else if (VG.game && VG.game.save) VG.game.save(get()); } catch (e) {} },
      toast: function (m) { try { if (ctx.toast) ctx.toast(m); else F.toast(m); } catch (e) { F.toast(m); } },
      onClose: ctx.onClose || function () {}
    };
  };
  F.toast = function (m) {
    var t = document.getElementById('vgf-toast');
    if (!t) { t = document.createElement('div'); t.id = 'vgf-toast'; document.body.appendChild(t); }
    t.textContent = m; t.className = 'show'; clearTimeout(F._tt); F._tt = setTimeout(function () { t.className = ''; }, 2600);
  };
  /* ===== Nguyên liệu ===== */
  var MAT = {}, matP = null;
  F.loadMats = function () {
    if (matP) return matP;
    var get = function (p) { return fetch(p + '?t=' + Date.now()).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }); };
    matP = get('database/city-items.json').catch(function () { return VG.fetchJSON ? VG.fetchJSON('database/city-items.json') : null; })
      .then(function (j) { ['materials', 'items'].forEach(function (k) { ((j && j[k]) || []).forEach(function (x) { if (x && x.id) MAT[x.id] = x; }); }); return MAT; })
      .catch(function () { return MAT; });
    return matP;
  };
  F.mat = function (id) { return MAT[id] || null; };
  F.name = function (id) {
    var n = VG.bag && VG.bag.nameOf ? VG.bag.nameOf(id) : null;
    return n || (MAT[id] && MAT[id].name) || id;
  };
  F.rarity = function (id) {
    if (MAT[id]) return num(MAT[id].rarity) || 1;
    var it = VG.bag && VG.bag.findItem ? VG.bag.findItem(id) : null;
    return it && it.d ? num(it.d.rarity) || 1 : 1;
  };
  F.color = function (r) { return VG.grade && VG.grade.color ? VG.grade.color(r) : '#a89f8d'; };
  F.gname = function (r) { return VG.grade && VG.grade.name ? VG.grade.name(r) : 'Phẩm ' + r; };
  F.have = function (ST, id) { return num(ST && ST.inv && ST.inv[id]) + num(ST && ST.petBag && ST.petBag[id]); };
  var ICON = [[/yêu hạch/i, '🔮'], [/huyết/i, '🩸'], [/nanh|răng|nha\b/i, '🦷'], [/vuốt|trảo|càng|châm/i, '🐾'], [/xương|cốt|đốt|chân đốt/i, '🦴'],
    [/độc|dịch|đảm|nang|lệ/i, '🧪'], [/tâm|hạch|châu|phách|hồn|nhãn|tinh túy/i, '💠'], [/vảy|lân|giáp|mai|vỏ|mảnh|đinh|mũ|quyền/i, '🛡️'],
    [/lông|mao|vũ|tơ|râu|tu\b|đuôi|vĩ/i, '🪶'], [/da\b|vải|sợi/i, '🧶'], [/nham|xỉ|sa\b|bùn|tro|lưu huỳnh|sương/i, '🪨'],
    [/lá|diệp|chi\b|căn|nhựa|mộc/i, '🌿'], [/phù|ấn|ngọc|luân/i, '📜'], [/gân|xích|khung|cánh/i, '⛓️'], [/kiếm/i, '🗡️'], [/mỏ/i, '🔩']];
  F.icon = function (id) {
    if (/^stone:/.test(id)) return '💎';
    var n = F.name(id);
    for (var i = 0; i < ICON.length; i++) if (ICON[i][0].test(n)) return ICON[i][1];
    return '🔹';
  };
  F.STN = { thuong: 'Hạ', trung: 'Trung', cao: 'Cao', sieu: 'Siêu' };
  /* Danh sách cần cho một bản vẽ: [{id, name, need, have, ok, r, stone}] — linh thạch trước, rồi nguyên liệu */
  F.needs = function (ST, bp) {
    var out = [], st = (bp && bp.stones) || {};
    Object.keys(F.STN).forEach(function (k) {
      if (num(st[k]) > 0) { var h = num(ST && ST.stones && ST.stones[k]); out.push({ id: 'stone:' + k, name: 'Linh thạch ' + F.STN[k], need: num(st[k]), have: h, ok: h >= num(st[k]), r: 1, stone: true }); }
    });
    var m = {};
    ['cores', 'monmats', 'extra'].forEach(function (k) { ((bp && bp[k]) || []).forEach(function (x) { if (x && x.id && num(x.q) > 0) m[x.id] = (m[x.id] || 0) + Math.floor(num(x.q)); }); });
    Object.keys(m).forEach(function (id) { var h = F.have(ST, id); out.push({ id: id, name: F.name(id), need: m[id], have: h, ok: h >= m[id], r: F.rarity(id) }); });
    return out;
  };
  /* ===== Nghề ===== */
  var JOBS = null, jobP = null;
  F.loadJobs = function () {
    if (jobP) return jobP;
    jobP = fetch('database/jobs.json?t=' + Date.now()).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .catch(function () { return VG.fetchJSON ? VG.fetchJSON('database/jobs.json') : null; })
      .then(function (j) { JOBS = j && Array.isArray(j.jobs) ? j : null; return JOBS; }).catch(function () { return null; });
    return jobP;
  };
  F.job = function (id) { return JOBS ? JOBS.jobs.filter(function (j) { return j.id === id; })[0] || null : null; };
  F.jobInfo = function (ST, id) {
    var job = F.job(id), pr = ST && ST.jobs && ST.jobs[id];
    if (!job) return { name: id, learned: !!pr, lv: pr ? (pr.lv | 0 || 1) : 0, xp: pr ? pr.xp | 0 : 0, next: 0 };
    var lvs = job.levels || [], lv = pr ? Math.max(1, Math.min(lvs.length || 1, pr.lv | 0 || 1)) : 0;
    return { name: job.name, learned: !!pr, lv: lv, xp: pr ? pr.xp | 0 : 0, next: lv && lvs[lv - 1] ? num(lvs[lv - 1].exp) : 0, max: lvs.length };
  };
  /* ===== Khung lớp phủ ===== */
  F.CSS = '' +
    '.vgf{position:fixed;inset:0;z-index:2147483000;display:flex;align-items:center;justify-content:center;background:rgba(3,7,10,.78);font:14px/1.45 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:#f3e7c9;padding:max(6px,env(safe-area-inset-top)) max(6px,env(safe-area-inset-right)) max(6px,env(safe-area-inset-bottom)) max(6px,env(safe-area-inset-left))}' +
    '.vgf *{box-sizing:border-box}.vgf button{font:inherit;color:inherit;cursor:pointer}' +
    '.vgf .f-fx{position:relative;width:min(1280px,100%);height:min(760px,100%);display:flex;flex-direction:column;border:1px solid #98794b;border-radius:14px;overflow:hidden;' +
    'background:radial-gradient(1200px 600px at 50% 40%,#12222b 0%,#0a1117 60%,#070c10 100%);box-shadow:0 20px 80px rgba(0,0,0,.6),inset 0 0 0 1px rgba(228,194,123,.12)}' +
    '.vgf .f-fh{display:flex;align-items:center;gap:10px;padding:8px 12px;border-bottom:1px solid #2b4450;flex:none;min-width:0}' +
    '.vgf .f-fh h2{margin:0;font-size:clamp(15px,2.2vw,21px);color:#e4c27b;white-space:nowrap}' +
    '.vgf .f-fh .f-sub{color:#aab8b7;font-size:12.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0;flex:1}' +
    '.vgf .f-pill{display:inline-flex;align-items:center;gap:5px;border:1px solid #2b4450;background:#14242d;border-radius:999px;padding:3px 10px;font-size:12.5px;white-space:nowrap}' +
    '.vgf .f-xb{flex:none;width:34px;height:34px;border-radius:9px;border:1px solid #98794b;background:#14242d;color:#e4c27b;font-size:16px}' +
    '.vgf .f-fb{flex:1;min-height:0;display:grid;gap:10px;padding:10px}' +
    '.vgf .f-pn{min-height:0;display:flex;flex-direction:column;background:linear-gradient(180deg,rgba(38,62,71,.55),rgba(20,36,45,.85));border:1px solid #2b4450;border-radius:12px;padding:10px;overflow:hidden}' +
    '.vgf .f-ph{font-size:11.5px;letter-spacing:1.4px;text-transform:uppercase;color:#98794b;margin:0 0 7px}' +
    '.vgf .f-sc{overflow:auto;min-height:0;flex:1;scrollbar-width:thin}' +
    '.vgf .f-btn{border:1px solid #e4c27b;background:linear-gradient(180deg,#f0d394,#c99c4e);color:#231806;font-weight:800;letter-spacing:1px;border-radius:10px;padding:10px 8px;width:100%;box-shadow:0 0 18px rgba(228,194,123,.25)}' +
    '.vgf .f-btn:disabled{opacity:.45;cursor:not-allowed;box-shadow:none}' +
    '.vgf .f-btn2{border:1px solid #98794b;background:#14242d;color:#e4c27b;font-weight:700;border-radius:10px;padding:8px;width:100%}' +
    '.vgf .f-ok{color:#8fd19e}.vgf .f-no{color:#ff8f80}.vgf .f-mut{color:#aab8b7}' +
    '.vgf .f-chip{display:inline-block;font-size:11.5px;border:1px solid #2b4450;background:#14242d;border-radius:6px;padding:1px 7px;color:#aab8b7;margin:2px 3px 0 0}' +
    '.vgf .f-kv{display:grid;grid-template-columns:auto 1fr;gap:4px 10px;font-size:13px;margin:0}.vgf .f-kv dt{color:#aab8b7}.vgf .f-kv dd{margin:0;text-align:right}' +
    '.vgf a{color:#e4c27b}' +
    '#vgf-toast{position:fixed;left:50%;bottom:24px;transform:translateX(-50%) translateY(20px);z-index:2147483600;background:#14242d;border:1px solid #e4c27b;color:#f3e7c9;padding:9px 16px;border-radius:10px;font:14px system-ui,sans-serif;opacity:0;transition:.25s;pointer-events:none;max-width:90vw;text-align:center}' +
    '#vgf-toast.show{opacity:1;transform:translateX(-50%)}' +
    '@keyframes vgfpulse{0%{box-shadow:0 0 0 0 rgba(228,194,123,.7)}100%{box-shadow:0 0 0 30px rgba(228,194,123,0)}}';
  F.css = function () { if (document.getElementById('vgf-css')) return; var s = document.createElement('style'); s.id = 'vgf-css'; s.textContent = F.CSS; document.head.appendChild(s); };
  /* Mở lớp phủ: trả về {root, body, close}. Esc / ✕ / bấm nền đều đóng. */
  F.overlay = function (id, onClose) {
    F.css();
    var old = document.getElementById(id); if (old) old.remove();
    var root = document.createElement('div'); root.className = 'vgf'; root.id = id;
    root.innerHTML = '<div class="f-fx" role="dialog" aria-modal="true"></div>';
    document.body.appendChild(root);
    var closed = false, key = function (e) { if (e.key === 'Escape') { e.stopImmediatePropagation(); e.preventDefault(); close(); } };
    function close() { if (closed) return; closed = true; document.removeEventListener('keydown', key, true); root.remove(); try { onClose && onClose(); } catch (e) {} }
    document.addEventListener('keydown', key, true);
    root.addEventListener('click', function (e) { if (e.target === root) close(); });
    return { root: root, box: root.firstChild, close: close };
  };
})(typeof window != 'undefined' ? window : globalThis);
