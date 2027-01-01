/* vg-core.js — module dùng chung cho index.html (bản đồ) và battle.html (chiến đấu).
   Không đổi vg-github.js. Dùng chung 1 bản lưu: localStorage 'vg_save_v1'. */
(function (g) {
  var VG = g.VG = g.VG || {}, GM = VG.game = {};
  var KEY = 'vg_save_v1', mem = null;
  GM.MAXR = 48;
  var GR = ['Hoàng Giai', 'Huyền Giai', 'Địa Giai', 'Thiên Giai'], PH = ['Sơ kỳ', 'Trung kỳ', 'Hậu kỳ'];
  GM.RK = []; GM.RS = [];
  GR.forEach(function (gr) { PH.forEach(function (p) { GM.RK.push(gr + ' ' + p); GM.RS.push(gr.split(' ')[0] + ' ' + p.split(' ')[0]); }); });
  for (var t = 1; t <= 12; t++) PH.forEach(function (p) { GM.RK.push('Thánh Giai Tầng ' + t + ' ' + p); GM.RS.push('Thánh T' + t + ' ' + p.split(' ')[0]); });
  GM.RK.push('Thần Giai'); GM.RS.push('Thần Giai');
  GM.rankName = function (i) { return GM.RK[i] || ('Cảnh giới ' + i); };
  GM.rankShort = function (i) { return GM.RS[i] || ('Cảnh giới ' + i); };
  /* ===== Đột phá (bình cảnh) =====
     Lên tiểu cảnh giới (Sơ → Trung → Hậu kỳ) vẫn tự động khi đủ EXP. Riêng 6 mốc dưới đây là BÌNH CẢNH: EXP dừng ở mức đầy,
     phải dùng đúng Tiên Đan (database/pills.json, type "brk", gate = khóa bên dưới) mới lên được cảnh giới kế:
       Hoàng Hậu kỳ → Huyền (Hoàng Tiên Đan) · Huyền → Địa (Huyền) · Địa → Thiên (Địa) · Thiên → Thánh (Thiên)
       · mỗi Tầng Thánh Giai → Tầng kế, 11 lần (Thánh Tiên Đan) · Thánh T12 Hậu kỳ → Thần Giai (Thần Quang Tiên Đan). */
  GM.BRK = { hoang: 'pill_021', huyen: 'pill_022', dia: 'pill_023', thien: 'pill_024', thanh: 'pill_025', than: 'pill_026' };
  GM.gateKey = function (lv) {
    lv = Math.floor(+lv) || 0; if (lv < 0 || lv >= GM.MAXR) return '';
    if (lv === GM.MAXR - 1) return 'than';
    if (lv < 12) return lv % 3 === 2 ? ['hoang', 'huyen', 'dia', 'thien'][Math.floor(lv / 3)] : '';
    return (lv - 12) % 3 === 2 ? 'thanh' : '';
  };
  GM.gate = function (lv) { var k = GM.gateKey(lv); return k ? GM.BRK[k] : ''; };   /* id Tiên Đan cần để đi từ lv lên lv+1, '' = tự động */
  GM.atGate = function (p) { return !!(p && GM.gate(p.lv) && +p.xp >= GM.need(p.lv)); };
  /* ===== Công thức EXP (nguồn DUY NHẤT, chỉnh ở GM.EXP rồi gọi GM.buildExp()) =====
     Cảnh giới 0 (Hoàng Giai Sơ kỳ) cần EXP.first. Hoàng/Huyền/Địa ×hdd mỗi cấp, Thiên ×thien mỗi cấp.
     Từ Thánh Giai trở lên: MỘT hệ số chung cho mọi cấp (chia đều), tự tính sao cho cấp đột phá cuối cùng (47 → Thần Giai) cần ≈ EXP.top. */
  GM.EXP = { first: 100, hdd: 1.5, thien: 2, top: 1e10 };
  var NEEDT = [], RTHANH = 1;
  GM.buildExp = function () {
    var E = GM.EXP, v = +E.first || 100, i; NEEDT = [];
    for (i = 0; i <= 11; i++) { if (i > 0) v *= i <= 8 ? E.hdd : E.thien; NEEDT[i] = Math.max(1, Math.round(v)); }
    var steps = GM.MAXR - 1 - 11; RTHANH = steps > 0 && +E.top > v ? Math.pow(+E.top / v, 1 / steps) : 1.05;
    for (i = 12; i <= GM.MAXR; i++) { v *= RTHANH; NEEDT[i] = Math.max(1, Math.round(v)); }
    return NEEDT;
  };
  GM.expMult = function (i) { if (!NEEDT.length) GM.buildExp(); return i <= 0 ? 1 : i <= 8 ? GM.EXP.hdd : i <= 11 ? GM.EXP.thien : RTHANH; };
  GM.need = function (lv) { if (!NEEDT.length) GM.buildExp(); lv = Math.max(0, Math.min(GM.MAXR, Math.floor(+lv) || 0)); return NEEDT[lv]; };
  /* Hệ số EXP theo cảnh giới của quái: EXP gốc của quái/sự kiện (tính ở cảnh giới 0) × need(cảnh giới quái) / need(0) */
  GM.xpScale = function (rank) { return GM.need(rank) / GM.need(0); };
  /* Số lớn gọn cho thanh HUD: 12.3K, 4.5M, 6.7B, 8.9T, 1.2Qa… */
  GM.abbr = function (n) {
    n = +n || 0; if (Math.abs(n) < 10000) return String(Math.round(n));
    var U = ['', 'K', 'M', 'B', 'T', 'Qa', 'Qi', 'Sx', 'Sp', 'Oc', 'No', 'Dc'], k = Math.min(U.length - 1, Math.floor(Math.log10(Math.abs(n)) / 3)), v = n / Math.pow(1000, k);
    return (v >= 100 ? v.toFixed(0) : v >= 10 ? v.toFixed(1) : v.toFixed(2)).replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, '') + U[k];
  };
  GM.rnd = function (a) { return a[Math.floor(Math.random() * a.length)]; };
  GM.ri = function (a, b) { return a + Math.floor(Math.random() * (b - a + 1)); };
  GM.fmt = function (n) { return Math.round(n).toLocaleString('en-US'); };
  GM.defaults = function (zone) {
    var D = GM.defaults0(zone); if (VG.stats) { VG.stats.initAttr(D.p); VG.stats.sync(D); D.p.hp = D.p.max; D.p.en = D.p.enMax; D.p.sh = D.p.shMax; } return D;
  };
  GM.defaults0 = function (zone) {
    var sp = (zone && zone.spawn) || { x: 8, y: 8 };
    return { v: 1,
      p: { lv: 0, xp: 0, hp: 400, max: 400, atk: 40, en: 100, enMax: 100, reg: 8, soul: 100, soulMax: 100, sh: 120, shMax: 120, gear: true, spd: 600 },
      items: { cell: 3, tonic: 3, nano: 3, shcell: 2 },
      stones: { thuong: 0, trung: 0, cao: 0, sieu: 0 },
      auto: true, pos: { x: sp.x, y: sp.y }, zone: zone ? zone.id : '', events: [], day: 1, kills: 0, cleared: 0,
      pending: null, result: null, log: [] };
  };
  function store() { try { var s = g.localStorage; s.setItem('__t', '1'); s.removeItem('__t'); return s; } catch (e) { try { return g.sessionStorage; } catch (e2) { return null; } } }
  GM.load = function (zone) {
    var d = GM.defaults(zone), s = store(), o = null;
    if (g.__VG_EMBED) o = g.__VG_STATE || null; else
    try { var raw = s && s.getItem(KEY); if (raw) o = JSON.parse(raw); } catch (e) {}
    if (!o && mem) o = mem;
    if (!o || typeof o !== 'object') return d;
    /* Save tạo trước khi đổi gốc cảnh giới (12 → 0) chưa có p.rb: đánh dấu 12 TRƯỚC khi trộn với mặc định để không bị cấp thêm điểm */
    if (o.p && typeof o.p === 'object' && o.p.rb == null) o.p.rb = (VG.stats && VG.stats.LEGACY_RANK_BASE) || 12;
    ['p', 'items', 'stones', 'pos'].forEach(function (k) { o[k] = Object.assign({}, d[k], o[k] || {}); });
    var r = Object.assign(d, o);
    if (VG.stats) VG.stats.migrate(r);   /* save cũ chưa có Str/Agi/Int → quy đổi, giữ nguyên tiến trình */
    return r;
  };
  /* ===== Lưu bền: localStorage chính + bản dự phòng (trạng thái liền trước) + IndexedDB. Không mất khi cập nhật code/game. ===== */
  var BAK = 'vg_save_bak', IDB = 'vg_db', idbT = 0;
  GM.SV = 2;
  function idb(fn) {
    return new Promise(function (res) {
      try {
        var q = g.indexedDB.open(IDB, 1);
        q.onupgradeneeded = function () { q.result.createObjectStore('s'); };
        q.onerror = function () { res(null); };
        q.onsuccess = function () { var db = q.result; try { fn(db, function (v) { db.close(); res(v); }); } catch (e) { db.close(); res(null); } };
      } catch (e) { res(null); }
    });
  }
  function idbPut(txt) { clearTimeout(idbT); idbT = setTimeout(function () { idb(function (db, done) { var t = db.transaction('s', 'readwrite'); t.objectStore('s').put(txt, KEY); t.oncomplete = function () { done(1); }; t.onerror = function () { done(null); }; }); }, 400); }
  function ok(txt) { try { var o = JSON.parse(txt); return o && typeof o === 'object' && o.p && o.pos ? txt : null; } catch (e) { return null; } }
  GM.save = function (st) {
    mem = st; if (g.__VG_EMBED) { try { g.parent.postMessage({ vgsave: st }, '*'); } catch (e) {} return true; }
    st.sv = GM.SV;
    var s = store();
    try {
      if (s) {
        var cur = JSON.stringify(st), prev = s.getItem(KEY);
        if (prev && prev !== cur && ok(prev)) s.setItem(BAK, prev);
        s.setItem(KEY, cur); idbPut(cur); return true;
      }
    } catch (e) {}
    try { idbPut(JSON.stringify(st)); } catch (e2) {}
    return false;
  };
  /* Gọi 1 lần lúc khởi động (trước GM.load): nếu bản chính mất/hỏng thì khôi phục từ bản dự phòng hoặc IndexedDB. */
  GM.restore = function () {
    if (g.__VG_EMBED) return Promise.resolve('embed');
    try { if (g.navigator && navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) {}
    var s = store(); if (!s) return Promise.resolve('nostore');
    var main = null, bak = null;
    try { main = ok(s.getItem(KEY)); bak = ok(s.getItem(BAK)); } catch (e) {}
    if (main) { idbPut(main); return Promise.resolve('main'); }
    if (bak) { try { s.setItem(KEY, bak); } catch (e) {} return Promise.resolve('bak'); }
    return idb(function (db, done) { var r = db.transaction('s').objectStore('s').get(KEY); r.onsuccess = function () { done(r.result || null); }; r.onerror = function () { done(null); }; })
      .then(function (txt) { if (txt && ok(txt)) { try { s.setItem(KEY, txt); } catch (e) {} return 'idb'; } return 'none'; });
  };
  GM.setSave = function (st) { /* nạp bản save từ file */ st.sv = GM.SV; return GM.save(st); };
  GM.reset = function () {
    mem = null; clearTimeout(idbT);
    if (g.__VG_EMBED) { try { g.parent.postMessage({ vgsave: null }, '*'); } catch (e) {} return Promise.resolve(); }
    var s = store(); try { if (s) { s.removeItem(KEY); s.removeItem(BAK); } } catch (e) {}
    return idb(function (db, done) { var t = db.transaction('s', 'readwrite'); t.objectStore('s').delete(KEY); t.oncomplete = function () { done(1); }; t.onerror = function () { done(null); }; });
  };
  /* Dữ liệu: ưu tiên cùng thư mục (Cloudflare/GitHub Pages), sau đó raw GitHub. */
  function getJSON(path) {
    if (g.__VG_DATA && g.__VG_DATA[path]) return Promise.resolve(g.__VG_DATA[path]);
    return fetch(path, { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .catch(function () { return VG.fetchJSON ? VG.fetchJSON(path) : null; });
  }
  GM.loadWorld = function () {
    return getJSON('database/world-events.json').then(function (w) {
      if (!w || !w.events || !w.zones || !w.zones.length) throw new Error('Không đọc được database/world-events.json');
      return w;
    });
  };
  /* Skill ghi đè (database/skills.json, sửa bằng EditSkill.html): equips[<id trang bị>] thay skills của trang bị đó; basic[] chỉnh skill cơ bản. Thiếu file = dùng nguyên mecha-studio.json. */
  GM.applySkills = function (lib, ov) {
    if (!lib || !ov || typeof ov !== 'object') return lib;
    if (ov.equips && Array.isArray(lib.equips)) lib.equips.forEach(function (e) { if (e && e.id && Array.isArray(ov.equips[e.id])) e.skills = JSON.parse(JSON.stringify(ov.equips[e.id])); });
    if (Array.isArray(ov.basic) && VG.skill && VG.skill.applyBasic) VG.skill.applyBasic(ov.basic);
    return lib;
  };
  GM.mergeLib = function (base, extra) {
    if (!extra || typeof extra !== 'object') return base;
    base = base || {};
    ['humans', 'mechas', 'equips', 'items', 'materials'].forEach(function (k) {
      var list = Array.isArray(extra[k]) ? extra[k] : [];
      if (!list.length) return;
      base[k] = Array.isArray(base[k]) ? base[k].slice() : [];
      var seen = {};
      base[k].forEach(function (x) { if (x && x.id) seen[x.id] = 1; });
      list.forEach(function (x) { if (x && x.id && !seen[x.id]) { seen[x.id] = 1; base[k].push(x); } });
    });
    return base;
  };
  GM.loadLib = function () {
    return Promise.all([
      getJSON('database/mecha-studio.json').catch(function () { return null; }),
      getJSON('mecha-studio.json').catch(function () { return null; }),
      getJSON('database/skills.json').catch(function () { return null; })
    ]).then(function (res) {
      var lib = res[0], sup = res[1], ov = res[2];
      if (!lib && !sup) return null;
      lib = GM.mergeLib(lib || {}, sup);
      /* Solomon (main): trộn trang bị Solomon vào lib.equips trước khi áp skills.json */
      var sol = VG.solomon && VG.solomon.merge ? VG.solomon.merge(lib) : Promise.resolve(lib);
      return sol.catch(function () { return lib; }).then(function () {
        try { GM.applySkills(lib, ov); } catch (e) {}
        return lib;
      });
    });
  };
  /* ===== Quái vật mở rộng (MỚI): database/monsters.json, trộn vào w.monsters theo id (trùng id = ghi đè). =====
     Quái cũ trong world-events.json giữ nguyên. Trường mới: rank 0-48, kind 'monster'|'boss', terrain[], weight, roam, img, bossMap{x,y,roam,respawnDays,respawnKills,tier}. */
  GM.monRank = function (m) { var r = m && (m.rank != null ? m.rank : m.lv); r = +r; return isFinite(r) ? Math.max(0, Math.min(GM.MAXR, Math.round(r))) : 0; };
  GM.monFoot = function (m) { return GM.monRank(m) >= GM.MAXR ? 1 : 0; };            /* bán kính ô: Thần Giai chiếm 3×3 ô */
  GM.monScale = function (m) { var r = GM.monRank(m); return r >= GM.MAXR ? 4 : 0.8 + 0.025 * r; };  /* bậc càng cao càng to */
  /* Angry 0-100: độ hung dữ (di chuyển nhiều hơn, truy đuổi nhanh hơn, tầm phát hiện rộng hơn). */
  GM.monAngry = function (m) { var a = +(m && m.angry); return isFinite(a) ? Math.max(0, Math.min(100, a)) : 0; };
  /* Phạm vi tấn công (ô): m.range nếu có, mặc định theo bậc: Hoàng-Thiên giai 1, Thánh giai 2, Thần giai 5-10 (theo Angry). */
  GM.monRange = function (m) {
    var v = +(m && m.range);
    if (isFinite(v) && v > 0) return Math.max(1, Math.min(20, Math.round(v)));
    var r = GM.monRank(m);
    if (r >= GM.MAXR) return 5 + Math.round(GM.monAngry(m) / 20);
    return r >= 12 ? 2 : 1;
  };
  GM.loadMonsters = function (w) {
    return getJSON('database/monsters.json').catch(function () { return null; }).then(function (j) {
      if (!w) return w;
      w.monsters = w.monsters || [];
      var list = j && Array.isArray(j.monsters) ? j.monsters : [];
      list.forEach(function (m) {
        if (!m || !m.id || !m.name) return;
        /* HP/ATK/SPD để trống -> tự tính theo công thức Player (10/10/10 + điểm theo cảnh giới) × hệ số quái 1.5→4 (VG.stats.monStats) */
        var dst = VG.stats && VG.stats.monStats ? VG.stats.monStats(m, GM.monRank(m)) : null,
          hp0 = +m.hp > 0 ? +m.hp : (dst ? dst.hp : 0), atk0 = +m.atk > 0 ? +m.atk : (dst ? dst.atk : 0), spd0 = +m.spd > 0 ? +m.spd : (dst ? dst.spd : 0);
        if (!(hp0 > 0) || !(atk0 > 0) || !(spd0 > 0)) return;
        var o = { id: String(m.id), name: String(m.name), shape: m.shape || 'wolf', rank: GM.monRank(m), hp: hp0, atk: atk0, spd: spd0, sh: +m.sh || 0, mul: +m.mul > 0 ? +m.mul : 0,
          boss: m.kind === 'boss', weight: +m.weight > 0 ? +m.weight : 1, terrain: Array.isArray(m.terrain) ? m.terrain : [], roam: m.roam !== false,
          img: typeof m.img === 'string' && /^(data:image|assets\/)/.test(m.img) ? m.img : '', desc: m.desc || '', xp: +m.xp || 0, angry: GM.monAngry(m), range: +m.range > 0 ? +m.range : 0, bossMap: m.bossMap || null, drops: Array.isArray(m.drops) ? m.drops : [], rarity: Math.max(1, Math.min(6, Math.round(+m.rarity) || 1)), pdef: m.pdef === '' || m.pdef == null ? null : Math.max(0, +m.pdef || 0), acc: m.acc === '' || m.acc == null ? null : Math.max(0, +m.acc || 0), attr: m.attr && typeof m.attr === 'object' ? m.attr : null, st: m.st && typeof m.st === 'object' ? m.st : null };
        var i = -1; w.monsters.forEach(function (v, k) { if (v.id === o.id) i = k; });
        if (i >= 0) w.monsters[i] = o; else w.monsters.push(o);
      });
      return w;
    });
  };
  /* Hệ nguyên tố (MỚI): nạp database/elements.json + database/equip-elements.json vào VG.element (cần nạp vg-element.js trước). Trả VG.element hoặc null. */
  GM.loadElements = function () {
    if (!VG.element || !VG.element.load) return Promise.resolve(null);
    return VG.element.load().then(function () { return VG.element; }).catch(function () { return null; });
  };
  GM.nav = function (page) { if (g.__VG_EMBED) g.parent.postMessage({ vggo: page }, '*'); else g.location.href = page; };
})(typeof window != 'undefined' ? window : globalThis);

