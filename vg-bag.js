/* vg-bag.js — Hệ thống Trang bị & Túi đồ Hợp nhất (Split-View + Modular Mecha Renderer).
   Giữ nguyên toàn bộ API công khai VG.bag (setLegacy, init, setLib, add, eff, calc, used, CAP, nameOf, grantStarter, open, close).
   Nguồn dữ liệu: database/mecha-studio.json (+ bổ sung từ mecha-studio.json), database/city-items.json, và legacy IT.
   Dữ liệu người chơi lưu trong ST (vg_save_v1): ST.inv, ST.eq, ST.petBag, ST.eqB, ST.items. */
(function (g) {
  'use strict';
  var VG = g.VG = g.VG || {}, GM = VG.game, BG = VG.bag = {};
  BG.CAP = 200; BG.COLS = 10; BG.PETCAP = 20;
  var SKST = null; /* save đang dùng — để phân giải Skill Item (ST.skI) trong findItem */
  function skEq(id) { var c = C[id]; return c && c.k === 'e' ? c.d : null; }

  var SL = [
    ['head', 'Giáp đầu', '⛑'], ['body', 'Giáp thân', '🛡'], ['shoulder', 'Giáp vai', '🦾'],
    ['arm', 'Giáp tay', '💪'], ['glove', 'Găng tay', '🧤'], ['leg', 'Giáp chân', '🦿'],
    ['boot', 'Giày', '👢'], ['weapon', 'Vũ khí', '⚔'], ['backpack', 'Ba lô', '🎒'],
    ['wing', 'Cánh', '🕊'], ['pet', 'Pet', '🐾'], ['drone', 'Drone', '🛸']
  ], SLM = {};
  SL.forEach(function (s) { SLM[s[0]] = s; });

  var LEFT = ['head', 'body', 'shoulder', 'arm', 'glove'];
  var RIGHT = ['leg', 'boot', 'weapon', 'backpack', 'wing'];
  var COMP = ['pet', 'drone'];
  var NEEDBP = { wing: 1, pet: 1, drone: 1 };

  var RN = VG.grade.N, RC = VG.grade.C; /* 6 phẩm chất: bảng dùng chung trong vg-grade.js */
  var ITIMG = { cell: 'assets/items/cell.png', tonic: 'assets/items/tonic.png', nano: 'assets/items/nano.png', shcell: 'assets/items/shcell.png' };
  var KIC = {
    cell: '🔋', tonic: '💧', nano: '🧪', shcell: '🔰', exp: '💊', stat: '💊', bat: '💊', brk: '💊',
    monster: '🦴', herb: '🌿', pill: '💊', artifact: '⚔️',
    talisman: '📜', ore: '💎', method: '📜', skill: '✨'
  };
  var BRANCH_NAMES = {
    monster: 'Quái vật', herb: 'Linh dược', pill: 'Đan dược',
    artifact: 'Pháp khí', talisman: 'Phù chú', ore: 'Khoáng liệu',
    method: 'Công pháp', skill: 'Skill'
  };

  /* Bảng tọa độ neo (%) và thứ tự Z-index (9 tầng: 0 nền -> 8 pet/drone) cho Modular Mecha Renderer */
  BG.ANCHORS = {
    wing:     { x: 50, y: 28, w: 72, h: 34, z: 1, flipX: false, dotX: 74, dotY: 26 },
    backpack: { x: 50, y: 34, w: 34, h: 24, z: 2, flipX: false, dotX: 57, dotY: 32 },
    body:     { x: 50, y: 36, w: 32, h: 26, z: 3, flipX: false, dotX: 46, dotY: 35 },
    leg:      { x: 50, y: 63, w: 40, h: 30, z: 4, flipX: false, dotX: 60, dotY: 61 },
    boot:     { x: 50, y: 81, w: 42, h: 18, z: 4, flipX: false, dotX: 63, dotY: 80 },
    shoulder: { x: 50, y: 27, w: 58, h: 18, z: 5, flipX: false, dotX: 29, dotY: 27 },
    arm:      { x: 50, y: 39, w: 66, h: 22, z: 5, flipX: false, dotX: 24, dotY: 39 },
    glove:    { x: 50, y: 51, w: 72, h: 16, z: 5, flipX: false, dotX: 20, dotY: 51 },
    head:     { x: 50, y: 15, w: 24, h: 18, z: 6, flipX: false, dotX: 50, dotY: 15 },
    weapon:   { x: 82, y: 46, w: 34, h: 42, z: 7, flipX: false, dotX: 81, dotY: 46 },
    pet:      { x: 16, y: 78, w: 26, h: 20, z: 10, flipX: false, dotX: 18, dotY: 78 },
    drone:    { x: 84, y: 18, w: 24, h: 18, z: 10, flipX: false, dotX: 82, dotY: 18 }
  };

  var LEG = {}, LIB = null, C = {}, EXTRA = {}, libP = null;
  var esc = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };
  var num = function (v) { v = +v; return isFinite(v) ? v : 0; };
  var rar = function (d) { if (d && String(d.rarity).toLowerCase() === 'prime') return 5; var r = Math.round(num(d && d.rarity)); return r >= 1 ? Math.min(6, r) : 1; };
  /* Prime: nhận diện tại MỘT chỗ. Cờ d.prime (true/1/"1"/"true"), rarity = "prime", hoặc tên/ID chứa từ "prime".
     Nếu database dùng trường khác cho Prime, chỉ cần sửa hàm này. */
  var PRIME_C = '#e0453a';
  var isPrime = function (d) {
    if (!d) return false;
    var p = d.prime; if (p === true || p === 1 || p === '1' || String(p).toLowerCase() === 'true') return true;
    if (String(d.rarity).toLowerCase() === 'prime') return true;
    return /(^|[^a-z0-9])prime($|[^a-z0-9])/i.test(String(d.name || '') + ' ' + String(d.id || ''));
  };
  var rcol = function (d, r) { return isPrime(d) ? PRIME_C : (RC[r] || RC[1]); };
  var fmt = function (n) { return GM && GM.fmt ? GM.fmt(n) : String(Math.round(n)); };
  var fold = function (s) {
    return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');
  };
  var isImgSrc = function (v) {
    if (typeof v !== 'string' || !v) return false;
    return v.indexOf('data:image') === 0 || v.indexOf('https://') === 0 || v.indexOf('http://') === 0 || v.indexOf('assets/') === 0;
  };

  /* ===== Hợp đồng dữ liệu & Tra cứu thống nhất ===== */
  BG.setLegacy = function (IT) { LEG = IT || {}; };

  BG.setLib = function (lib) {
    LIB = lib || null;
    C = {};
    EXTRA = {};
    if (!lib) return;
    [['equips', 'e'], ['items', 'i'], ['materials', 'm']].forEach(function (p) {
      (lib[p[0]] || []).forEach(function (d) {
        if (d && d.id && !C[d.id]) C[d.id] = { k: p[1], d: d };
      });
    });
    ['humans', 'mechas', 'recipes'].forEach(function (k) {
      (lib[k] || []).forEach(function (d) {
        var id = d && (d.id || d.out);
        if (id && !EXTRA[id]) EXTRA[id] = { k: k, d: d };
      });
    });
  };

  /* Phân giải vật phẩm thống nhất: mecha-studio -> city-items (chuẩn hóa cty_ không trùng tiền tố) -> Legacy IT */
  BG.findItem = function (id) {
    if (!id) return null;
    var sid = String(id);
    var c = C[sid];
    if (!c) {
      var alt = sid.indexOf('cty_') === 0 ? sid.slice(4) : ('cty_' + sid);
      if (C[alt]) c = C[alt];
    }
    if (c) return { id: c.d.id || sid, k: c.k, d: c.d, r: rar(c.d) };
    if (g.VG.skillitem) { var sk = g.VG.skillitem.resolve(sid, SKST); if (sk) return sk; }
    if (LEG[sid]) return { id: sid, k: 'c', d: { id: sid, name: LEG[sid][0], desc: LEG[sid][1], rarity: 1 }, r: 1 };
    if (EXTRA[sid]) return { id: sid, k: EXTRA[sid].k, d: EXTRA[sid].d, r: rar(EXTRA[sid].d) };
    return null;
  };

  BG.nameOf = function (id) {
    var it = BG.findItem(id);
    return it && it.d ? (it.d.name || null) : null;
  };

  BG.init = function (ST) {
    ['inv', 'eq', 'petBag', 'eqB'].forEach(function (k) {
      if (!ST[k] || typeof ST[k] !== 'object' || Array.isArray(ST[k])) ST[k] = {};
    });
    if (!ST.items || typeof ST.items !== 'object') ST.items = {};
    if (!ST.skI || typeof ST.skI !== 'object' || Array.isArray(ST.skI)) ST.skI = {};
    SKST = ST;
    if (g.VG.skillitem) g.VG.skillitem.setEquipLookup(skEq);
    return ST;
  };

  BG.state = function () { return SKST; };   /* save đang dùng (do BG.init gán) — vg-skillmarket.js dùng để mua/chế tạo */
  BG.START_SKILLS = 5;
  BG.STARTER = SL.map(function (s) { return 'utopia_' + s[0]; });
  BG.grantStarter = function (ST) {
    BG.init(ST);
    if (ST.starter) return 0;
    var n = 0, fail = false;
    BG.STARTER.forEach(function (id) {
      if (ST.eq[id.slice(7)] === id || num(ST.inv[id]) > 0) return;
      var r = BG.add(ST, id, 1, { noPet: true });
      if (r.ok) n++; else fail = true;
    });
    if (!fail) ST.starter = 1;
    return n + BG.grantStartSkills(ST);
  };
  /* Nhân vật MỚI (vg-char đặt ST.skPending): nhận ngẫu nhiên START_SKILLS Skill Item từ database/skill-items.json, đúng 1 lần mỗi save.
     Chưa nạp xong database → trả 0 và tự nạp, lần gọi sau (mở túi / sau khi nạp) sẽ cấp. Save cũ không có skPending → không bị đụng. */
  BG.grantStartSkills = function (ST) {
    var SKI = g.VG.skillitem, want = Math.floor(num(ST.skPending));
    if (!SKI || !(want > 0) || !ST.char) return 0;
    if (!SKI.ready) { if (SKI.load) SKI.load(); return 0; }
    var pool = SKI.list.slice(), got = [], i, j, t;
    for (i = pool.length - 1; i > 0; i--) { j = Math.floor(Math.random() * (i + 1)); t = pool[i]; pool[i] = pool[j]; pool[j] = t; }
    for (i = 0; i < pool.length && got.length < want; i++) {
      var r = BG.add(ST, pool[i].id, 1, { noPet: true });
      if (r.ok) got.push(pool[i].id); else break;
    }
    ST.skStart = (ST.skStart || []).concat(got);
    if (got.length >= want) delete ST.skPending; else ST.skPending = want - got.length;
    return got.length;
  };

  function cnt(m) {
    return Object.keys(m || {}).filter(function (k) { return num(m[k]) > 0; }).length;
  }

  BG.used = function (ST) {
    BG.init(ST);
    return cnt(ST.inv) + Object.keys(LEG).filter(function (k) { return num(ST.items[k]) > 0; }).length;
  };

  function bagFree(ST) {
    return Math.max(0, BG.CAP - BG.used(ST));
  }

  BG.eff = function (ST) {
    var p = ST.p, b = ST.eqB || {};
    if (VG.stats) { var s = VG.stats.fromState(ST); return { max: s.core.hp, atk: Math.round(s.core.pAtk), spd: Math.round(s.core.speed), sh: p.gear ? s.comb.shieldCap : 0, b: b, S: s }; }
    return {
      max: p.max + num(b.max),
      atk: p.atk + num(b.atk),
      spd: p.spd + num(b.spd),
      sh: p.gear ? p.shMax + num(b.sh) : 0,
      b: b
    };
  };

  BG.calc = function (ST) {
    var b = { max: 0, atk: 0, spd: 0, sh: 0, str: 0, agi: 0, int: 0, f: {} }, eq = (ST && ST.eq) || {};
    Object.keys(eq).forEach(function (s) {
      if (NEEDBP[s] && !eq.backpack) return; /* Bỏ qua wing/pet/drone nếu chưa mặc Backpack */
      if (s === 'pet' || s === 'drone') return; /* HP/DMG của Pet/Drone là chỉ số riêng */
      var it = BG.findItem(eq[s]);
      if (!it || it.k !== 'e') return;
      b.max += num(it.d.hp);
      b.atk += num(it.d.atk);
      b.spd += num(it.d.spd);
      b.sh += num(it.d.shield);
      /* Hệ chỉ số mới (đặc tả MSL): trang bị có thể khai báo str/agi/int và các chỉ số cộng phẳng (pDef, mAtk, mDef, mp, acc, eva, ohCap, ohThr, droneCtl, droneHangar, bagCap, radar, …) */
      b.str += num(it.d.str); b.agi += num(it.d.agi); b.int += num(it.d.int);
      if (VG.stats) VG.stats.FLAT_KEYS.forEach(function (k) { if (k !== 'hp' && k !== 'shield' && it.d[k] != null && num(it.d[k])) b.f[k] = (b.f[k] || 0) + num(it.d[k]); });
    });
    if (VG.skill && LIB) {
      var bs = { max: ST.p.max, atk: ST.p.atk, spd: ST.p.spd, sh: ST.p.gear ? ST.p.shMax : 0 };
      VG.skill.collect(ST, LIB).forEach(function (sk) {
        if (NEEDBP[sk.slot] && !eq.backpack) return;
        if (sk.type === 3 && bs[sk.stat] != null) b[sk.stat] += Math.round(bs[sk.stat] * num(sk.pct) / 100);
      });
    }
    if (g.VG.solomon && g.VG.solomon.applySet) g.VG.solomon.applySet(ST, b, BG.findItem); /* Cộng hưởng Prime (vg-solomon.js) */
    return b;
  };

  function nm(id) {
    return BG.nameOf(id) || 'Vật phẩm';
  }

  BG.add = function (ST, id, q, o) {
    o = o || {};
    BG.init(ST);
    q = Math.max(1, Math.floor(num(q) || 1));
    /* Skill Item: mỗi cái là 1 bản thể riêng (Lv1) chiếm 1 ô; id skill gốc (vd từ bản vẽ/quest) → tạo bản thể */
    var SKI = g.VG.skillitem;
    if (SKI && SKI.def(id)) {
      var made = [], msgs = [], where = 'bag';
      for (var n = 0; n < q; n++) {
        var iid = SKI.newInst(ST, id, o.lv || 1), r = BG.add(ST, iid, 1, o);
        if (!r.ok) {
          SKI.dropInst(ST, iid);
          return { ok: false, where: 'none', msg: r.msg, added: made.length };
        }
        made.push(iid); if (r.where === 'pet') { where = 'pet'; if (r.msg) msgs = [r.msg]; }
      }
      var out = { ok: true, where: where, ids: made }; if (msgs.length) out.msg = msgs[0]; return out;
    }
    var map = LEG[id] ? ST.items : ST.inv;
    if (num(map[id]) > 0) { map[id] = num(map[id]) + q; return { ok: true, where: 'bag' }; }
    if (BG.used(ST) < BG.CAP) { map[id] = q; return { ok: true, where: 'bag' }; }
    var hasPet = ST.eq.pet && ST.eq.backpack;
    if (!o.noPet && hasPet) {
      var pb = ST.petBag;
      if (num(pb[id]) > 0 || cnt(pb) < BG.PETCAP) {
        pb[id] = num(pb[id]) + q;
        return { ok: true, where: 'pet', msg: 'Túi đầy! "' + nm(id) + '" được cất vào túi của Pet.' };
      }
      return { ok: false, where: 'none', msg: 'Túi đầy và túi Pet cũng đầy! Không thể nhặt "' + nm(id) + '".' };
    }
    return {
      ok: false,
      where: 'none',
      msg: 'Túi đầy! Không còn chỗ cho "' + nm(id) + '"' + (o.noPet ? '.' : ' (trang bị Ba lô + Pet để có thêm túi Pet).')
    };
  };

  /* Tính chỉ số Pet / Drone sau khi cộng nguyên liệu chế tạo (recipe + fx*) */
  function fxv(m, key) {
    if (!m) return 0;
    var map = { hp: 'fxHp', mpAtk: 'fxMp', dmg: 'fxDmg', acc: 'fxAcc', dur: 'fxDur' };
    return num((m.fx && m.fx[key]) || m[map[key]]);
  }

  function calcPdStats(d) {
    var add = { hp: 0, mpAtk: 0, dmg: 0, acc: 0, dur: 0 }, out = {};
    (d.recipe || []).forEach(function (x) {
      var mat = BG.findItem(x && x.m);
      if (!mat) return;
      var q = num(x.q) || 1;
      Object.keys(add).forEach(function (k) { add[k] += fxv(mat.d, k) * q; });
    });
    Object.keys(add).forEach(function (k) {
      add[k] = Math.round(add[k] * 100) / 100;
      out[k] = Math.max(0, Math.round((num(d[k]) + add[k]) * 100) / 100);
    });
    return { v: out, add: add };
  }

  function equippedSetMap(ST) {
    var m = {}, eq = (ST && ST.eq) || {};
    Object.keys(eq).forEach(function (s) {
      if (eq[s]) m[eq[s]] = s;
    });
    return m;
  }

  function entries(ST, map, legacy) {
    var out = [];
    if (legacy) {
      Object.keys(LEG).forEach(function (k) {
        var q = num(ST.items[k]);
        if (q > 0) out.push({ id: k, k: 'c', d: { id: k, name: LEG[k][0], desc: LEG[k][1], rarity: 1 }, q: q, r: 1 });
      });
    }
    Object.keys(map || {}).forEach(function (id) {
      var q = num(map[id]);
      if (q <= 0) return;
      var it = BG.findItem(id);
      if (it && (it.k === 'e' || it.k === 'i' || it.k === 'm' || it.k === 's')) {
        out.push({ id: id, k: it.k, d: it.d, q: q, r: it.r });
      } else {
        out.push({
          id: id,
          k: 'x',
          d: { id: id, name: 'Vật phẩm không rõ', desc: 'Không có trong database hiện tại (ID ' + id + '). Vẫn được giữ trong túi.' },
          q: q,
          r: 1
        });
      }
    });
    return out;
  }

  var KORD = { e: 0, i: 1, c: 1, s: 2, m: 3, x: 4 };
  function sortList(L, mode) {
    var a = L.slice();
    var cmp = {
      rar: function (x, y) { return y.r - x.r || String(x.d.name).localeCompare(String(y.d.name), 'vi'); },
      name: function (x, y) { return String(x.d.name).localeCompare(String(y.d.name), 'vi'); },
      type: function (x, y) { return KORD[x.k] - KORD[y.k] || y.r - x.r; },
      qty: function (x, y) { return y.q - x.q; }
    }[mode];
    return cmp ? a.sort(cmp) : a;
  }

  /* ===== Bộ Render Mecha Modular (9 Layer Z-Index + Fallback 3 tầng) ===== */
  /* Khung xương Humanoid A-Pose (viewBox 220x300). Ô trống = nét đứt phát sáng (.mm-wire), đã mặc = tấm giáp phát sáng theo phẩm chất (.mm-plate).
     Khi bật BG.SPRITES (asset modular căn theo khung này) thì slot có sprite sẽ ẩn tấm giáp SVG để sprite hiện thay. */
  function baseMechaSvg(eq, findFn, flashSlot, spriteSlots, holo) {
    spriteSlots = spriteSlots || {};
    var slotStyle = function (slot, dPath) {
      var id = eq[slot];
      var locked = NEEDBP[slot] && !eq.backpack;
      if (locked || !id) {
        return 'class="mm-wire' + (locked ? ' lock' : '') + (flashSlot === slot ? ' mm-flash' : '') + '" d="' + dPath + '"';
      }
      if (spriteSlots[slot]) return 'class="mm-ghost" d="' + dPath + '"';
      var it = findFn(id);
      var col = it ? RC[it.r] : '#e07a6a';
      return 'class="mm-plate' + (flashSlot === slot ? ' mm-flash' : '') + '" style="--sc:' + col + '" d="' + dPath + '"';
    };
    var cy = 268, nowS = Date.now() / 1000;
    var perim = function (a, b) { var h = Math.pow(a - b, 2) / Math.pow(a + b, 2); return Math.PI * (a + b) * (1 + 3 * h / (10 + Math.sqrt(4 - 3 * h))); };
    /* vành quay: các đoạn nét đứt chạy dọc elip; pha theo đồng hồ nên render lại không bị giật về 0 */
    var spin = function (cls, rx, ry, n, frac, lap, rev) {
      var seg = perim(rx, ry) / n, dur = lap / n;
      return '<ellipse class="' + cls + ' mm-spin" cx="110" cy="' + cy + '" rx="' + rx + '" ry="' + ry + '" style="stroke-dasharray:' + (seg * frac).toFixed(2) + ' ' + (seg * (1 - frac)).toFixed(2) +
        ';--p:' + seg.toFixed(3) + 'px;animation-duration:' + dur.toFixed(3) + 's;animation-delay:-' + (nowS % dur).toFixed(3) + 's' + (rev ? ';animation-direction:reverse' : '') + '"/>';
    };
    var ell = function (cls, rx, ry, extra) { return '<ellipse class="' + cls + '" cx="110" cy="' + cy + '" rx="' + rx + '" ry="' + ry + '"' + (extra || '') + '/>'; };
    return '<svg class="mm-svg" viewBox="0 0 220 300" aria-hidden="true">' +
      '<defs>' +
      '<radialGradient id="mmFloor" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="#35e0f6" stop-opacity="0.5"/><stop offset="60%" stop-color="#198ca8" stop-opacity="0.2"/><stop offset="100%" stop-color="#0b1822" stop-opacity="0"/></radialGradient>' +
      '<linearGradient id="mmBeam" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#3fe3f7" stop-opacity="0"/><stop offset="70%" stop-color="#3fe3f7" stop-opacity="0.09"/><stop offset="100%" stop-color="#3fe3f7" stop-opacity="0.3"/></linearGradient>' +
      '<linearGradient id="mmMetal" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#dce7f2"/><stop offset="55%" stop-color="#90a5b8"/><stop offset="100%" stop-color="#4e6173"/></linearGradient>' +
      '<linearGradient id="mmDark" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#2e3f4f"/><stop offset="100%" stop-color="#141e28"/></linearGradient>' +
      '<linearGradient id="mmJoint" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#485d70"/><stop offset="100%" stop-color="#1c2834"/></linearGradient>' +
      '</defs>' +

      /* Layer 0: Bệ Hologram đa tầng + cột sáng — chỉ vẽ khi options.holo (modal Trang bị); Battle không dùng */
      (holo ? (
      '<rect class="mm-beam" x="44" y="26" width="132" height="' + (cy - 26) + '" fill="url(#mmBeam)"/>' +
      '<path class="mm-beam-ln" d="M44 ' + cy + 'V60M176 ' + cy + 'V60"/>' +
      ell('mm-floor', 104, 24, ' fill="url(#mmFloor)"') +
      spin('mm-r-tick', 105, 23.5, 100, 0.25, 80) + ell('mm-r1', 92, 19.5) + spin('mm-r2', 76, 15.5, 8, 0.82, 44, true) + spin('mm-r3', 56, 11, 24, 0.6, 30) + ell('mm-r4', 30, 6) +
      '<path class="mm-cross" d="M12 ' + cy + 'H208M110 ' + (cy - 28) + 'V' + (cy + 24) + '"/>' +
      '<path class="mm-diamond" d="M110 ' + (cy - 8) + 'L118 ' + cy + 'L110 ' + (cy + 8) + 'L102 ' + cy + 'Z"/>' +
      '<g class="mm-spark" transform="translate(0 ' + (cy - 262) + ')"><circle cx="58" cy="236" r="1.2"/><circle cx="168" cy="228" r="1"/><circle cx="84" cy="244" r="0.9"/><circle cx="142" cy="248" r="1.3"/><circle cx="36" cy="256" r="0.9"/><circle cx="188" cy="252" r="0.9"/></g>'
      ) : '') +

      /* Layer 1: Wing silhouette (Cánh phản lực sau lưng) */
      '<g data-layer="wing"><path ' + slotStyle('wing',
        'M82 84 L32 54 L20 74 L48 94 L34 108 L76 114 Z ' +
        'M138 84 L188 54 L200 74 L172 94 L186 108 L144 114 Z'
      ) + '/></g>' +

      /* Layer 2: Backpack silhouette (Lõi động cơ lưng) */
      '<g data-layer="backpack"><path ' + slotStyle('backpack',
        'M88 74 L132 74 L136 122 L124 130 L96 130 L84 122 Z'
      ) + '/></g>' +

      /* Layer 3A: Khung xương cơ khí & Khớp nối Humanoid A-Pose (Nội khung) */
      '<g data-layer="frame" stroke="#1b2a36" stroke-width="0.8">' +
      /* Cổ & Xương đòn */
      '<path d="M101 62 L119 62 L122 76 L98 76 Z" fill="url(#mmDark)"/>' +
      '<line x1="105" y1="64" x2="104" y2="75" stroke="#4c687d" stroke-width="1.2"/>' +
      '<line x1="115" y1="64" x2="116" y2="75" stroke="#4c687d" stroke-width="1.2"/>' +
      /* Cột sống & Eo thon */
      '<path d="M93 116 L127 116 L123 142 L97 142 Z" fill="url(#mmDark)"/>' +
      '<path d="M99 121 L121 121 M100 128 L120 128 M101 135 L119 135" stroke="#496478" stroke-width="1"/>' +
      /* Khung chậu & Khớp háng */
      '<path d="M93 141 L127 141 L132 154 L116 164 L104 164 L88 154 Z" fill="url(#mmJoint)"/>' +
      '<circle cx="91" cy="155" r="6.5" fill="url(#mmDark)" stroke="#4c687d"/>' +
      '<circle cx="129" cy="155" r="6.5" fill="url(#mmDark)" stroke="#4c687d"/>' +
      /* Khớp vai A-Pose */
      '<circle cx="75" cy="83" r="7.5" fill="url(#mmJoint)" stroke="#4c687d"/>' +
      '<circle cx="145" cy="83" r="7.5" fill="url(#mmJoint)" stroke="#4c687d"/>' +
      /* Xương cánh tay & Khớp khuỷu tay (góc A-Pose ~28 độ) */
      '<path d="M68 89 L78 93 L66 123 L57 119 Z" fill="url(#mmDark)"/>' +
      '<path d="M152 89 L142 93 L154 123 L163 119 Z" fill="url(#mmDark)"/>' +
      '<circle cx="60" cy="123" r="5" fill="url(#mmJoint)" stroke="#4c687d"/>' +
      '<circle cx="160" cy="123" r="5" fill="url(#mmJoint)" stroke="#4c687d"/>' +
      /* Xương cẳng tay & Cổ tay */
      '<path d="M55 127 L64 130 L53 156 L45 153 Z" fill="url(#mmDark)"/>' +
      '<path d="M165 127 L156 130 L167 156 L175 153 Z" fill="url(#mmDark)"/>' +
      /* Khung xương đùi & Khớp gối */
      '<path d="M85 161 L99 163 L93 203 L80 201 Z" fill="url(#mmDark)"/>' +
      '<path d="M135 161 L121 163 L127 203 L140 201 Z" fill="url(#mmDark)"/>' +
      '<circle cx="86" cy="205" r="6" fill="url(#mmJoint)" stroke="#4c687d"/>' +
      '<circle cx="134" cy="205" r="6" fill="url(#mmJoint)" stroke="#4c687d"/>' +
      /* Khung ống quyển & Cổ chân */
      '<path d="M80 210 L92 211 L87 251 L76 250 Z" fill="url(#mmDark)"/>' +
      '<path d="M140 210 L128 211 L133 251 L144 250 Z" fill="url(#mmDark)"/>' +
      '</g>' +

      /* Layer 3B: Body (Giáp ngực 2 mảnh + Cơ bụng + Giáp hông) */
      '<g data-layer="body">' +
      '<path ' + slotStyle('body',
        'M84 76 L100 73 L110 81 L120 73 L136 76 L140 96 L128 114 L110 118 L92 114 L80 96 Z ' +
        'M94 117 L126 117 L122 139 L98 139 Z ' +
        'M90 141 L130 141 L134 152 L115 162 L105 162 L86 152 Z'
      ) + '/>' +
      /* Đường chia giáp ngực & Lõi năng lượng */
      '<path d="M85 88 L104 94 L106 108 L91 105 Z M135 88 L116 94 L114 108 L129 105 Z" fill="none" stroke="#3be2f7" stroke-opacity="0.45" stroke-width="0.9"/>' +
      '<polygon points="110,89 115,96 110,103 105,96" fill="#3be2f7" opacity="0.9"/>' +
      '</g>' +

      /* Layer 4: Leg & Boot (Giáp đùi, đầu gối, ống chân & Giày chữ V) */
      '<g data-layer="leg"><path ' + slotStyle('leg',
        'M81 156 L101 161 L96 198 L78 195 Z ' +
        'M139 156 L119 161 L124 198 L142 195 Z ' +
        'M80 198 L93 198 L92 212 L79 212 Z ' +
        'M140 198 L127 198 L128 212 L141 212 Z'
      ) + '/></g>' +
      '<g data-layer="boot"><path ' + slotStyle('boot',
        'M76 214 L94 214 L92 248 L72 248 Z ' +
        'M144 214 L126 214 L128 248 L148 248 Z ' +
        'M71 249 L93 249 L96 265 L63 265 L66 256 Z ' +
        'M149 249 L127 249 L124 265 L157 265 L154 256 Z'
      ) + '/></g>' +

      /* Layer 5: Shoulder, Arm, Glove (Cầu vai tròn, Bắp tay/Cẳng tay A-Pose, Bàn tay mở) */
      '<g data-layer="shoulder"><path ' + slotStyle('shoulder',
        'M61 78 Q67 68 83 72 L83 90 L60 93 Z ' +
        'M159 78 Q153 68 137 72 L137 90 L160 93 Z'
      ) + '/></g>' +
      '<g data-layer="arm"><path ' + slotStyle('arm',
        'M63 94 L79 98 L68 121 L54 116 Z ' +
        'M157 94 L141 98 L152 121 L166 116 Z ' +
        'M51 124 L65 129 L54 155 L41 150 Z ' +
        'M169 124 L155 129 L166 155 L179 150 Z'
      ) + '/></g>' +
      '<g data-layer="glove"><path ' + slotStyle('glove',
        'M41 153 L54 157 L53 173 L46 177 L38 171 L37 161 Z ' +
        'M179 153 L166 157 L167 173 L174 177 L182 171 L183 161 Z'
      ) + '/></g>' +

      /* Layer 6: Head (Mũ giáp Humanoid + Kính Visor chữ V) */
      '<g data-layer="head"><path ' + slotStyle('head',
        'M97 36 Q110 27 123 36 L125 50 L120 62 L110 65 L100 62 L95 50 Z'
      ) + '/>' +
      '<path d="M99 44 L110 47 L121 44 L119 51 L110 53 L101 51 Z" fill="#3be2f7" opacity="0.9"/>' +
      '<rect x="93" y="42" width="3" height="10" rx="1" fill="#3be2f7" opacity="0.6"/>' +
      '<rect x="124" y="42" width="3" height="10" rx="1" fill="#3be2f7" opacity="0.6"/>' +
      '</g>' +

      /* Layer 7: Weapon wireframe/silhouette (Súng/Vũ khí cầm tay phải A-Pose) */
      '<g data-layer="weapon"><path ' + slotStyle('weapon',
        'M174 146 L186 146 L186 164 L192 164 L192 172 L185 172 L185 204 L175 204 L175 172 L169 172 L169 164 L174 164 Z'
      ) + '/></g>' +
      '</svg>';
  }

  /* Sprite modular thật: render từ GLB Solomon (slot_<modelSlot>), cùng khung toạ độ với khung xương -> xếp chồng full-frame, không cần chỉnh tay */
  BG.SPRITES = false; /* bật true khi asset sprite đã căn theo khung xương A-Pose hiện tại */
  var SPRITE_Z = { wing: 1, backpack: 2, leg: 3, boot: 3, body: 4, arm: 5, glove: 6, shoulder: 7, head: 8, weapon: 9 };
  function spriteUrl(slot, it) {
    if (!it || !it.d || slot === 'pet' || slot === 'drone') return '';
    var d = it.d;
    if (!BG.SPRITES || !d.solomonId || !d.modelSlot || !SPRITE_Z[slot]) return '';
    return 'assets/mecha-sprites/' + d.solomonId + '/' + d.modelSlot + '.webp';
  }

  /* Utopia: render the approved full-body idle only when every visible
     mechanical slot contains its canonical Utopia equipment. Pet/drone are
     independent companions; partial or mixed sets retain the modular view. */
  // Keep the 4K roster image out of the battle preload path.
  var UTOPIA_PIXEL = 'assets/mecha-sprites/utopia/pixel-gold.webp';
  var UTOPIA_HANGAR = 'assets/prime/roster/08-utopia-4k.webp';
  var UTOPIA_IDLE = 'assets/mecha-sprites/utopia/combat.webp';
  var UTOPIA_ANIM = 'assets/mecha-sprites/utopia/combat-idle.webp';
  var FENRIR_IDLE = 'assets/mecha-sprites/fenrir/combat-768.webp';
  var FENRIR_EYES = 'assets/mecha-sprites/fenrir/eyes-768.webp';
  var MECHANICAL = ['head', 'body', 'shoulder', 'arm', 'glove', 'leg', 'boot', 'weapon', 'backpack', 'wing'];
  // Hint only: actual render still validates the equipped items against the loaded library.
  BG.preloadBattleMecha = function (ST) {
    var eq = (ST && ST.eq) || {}, src = '';
    if (MECHANICAL.every(function (slot) { return eq[slot] === 'utopia_' + slot; })) src = UTOPIA_PIXEL;
    else if (MECHANICAL.every(function (slot) {
      return new RegExp('^fenrir_' + slot + '_t[1-6]$').test(eq[slot] || '');
    })) src = FENRIR_IDLE;
    if (src) {
      var image = new Image();
      image.fetchPriority = 'high'; image.src = src;
    }
    return src;
  };
  BG.fullSetIdle = function (ST, lib) {
    if (lib && lib !== LIB) BG.setLib(lib);
    var eq = (ST && ST.eq) || {};
    if (MECHANICAL.every(function (slot) {
      var id = eq[slot], it = id && BG.findItem(id);
      return id === 'utopia_' + slot && it && it.k === 'e' && it.d.slot === slot && it.d.set === 'Utopia';
    })) return UTOPIA_IDLE;
    if (MECHANICAL.every(function (slot) {
      var id = eq[slot], it = id && BG.findItem(id);
      return it && it.k === 'e' && it.d.slot === slot && it.d.set === 'Fenrir' &&
        Number.isInteger(+it.d.tier) && +it.d.tier >= 1 && +it.d.tier <= 6 &&
        id === 'fenrir_' + slot + '_t' + it.d.tier;
    })) return FENRIR_IDLE;
    return '';
  };

  function renderModularMecha(container, ST, lib, options) {
    if (!container) return;
    options = options || {};
    var eq = (ST && ST.eq) || {};
    if (lib && lib !== LIB) BG.setLib(lib);
    var findFn = BG.findItem;
    var flashSlot = options.flashSlot || '';
    var hideCompanions = !!options.hideCompanions;
    var idle = BG.fullSetIdle(ST, lib), ready = Promise.resolve(true);
    var fullBattle = !!(options.battle && idle && hideCompanions);
    var slots = ['wing', 'backpack', 'body', 'leg', 'boot', 'shoulder', 'arm', 'glove', 'head', 'weapon'];
    if (!hideCompanions) slots.push('pet', 'drone');

    var spriteSlots = {};
    if (!fullBattle) slots.forEach(function (slot) {
      var id = eq[slot];
      if (!id || (NEEDBP[slot] && !eq.backpack)) return;
      var u = spriteUrl(slot, findFn(id));
      if (u) spriteSlots[slot] = u;
    });

    var layersHtml = fullBattle ? '' : slots.map(function (slot) {
      var id = eq[slot];
      if (!id) return '';
      if (NEEDBP[slot] && !eq.backpack) return '';
      var an = BG.ANCHORS[slot];
      if (!an) return '';
      var it = findFn(id);
      if (spriteSlots[slot]) {
        return '<div class="mm-layer mm-sprite mm-slot-' + slot + (flashSlot === slot ? ' mm-flash' : '') + '" data-mslot="' + slot + '" style="z-index:' + SPRITE_Z[slot] + ';--rc:' + (it ? RC[it.r] : '#3fe3f7') + '">' +
          '<img alt="' + esc(it.d.name) + '" src="' + esc(spriteSlots[slot]) + '"></div>';
      }
      var col = it ? RC[it.r] : '#e07a6a';
      var imgUrl = it && it.d && (isImgSrc(it.d.layerImg) ? it.d.layerImg : (isImgSrc(it.d.img) ? it.d.img : ''));
      var cls = 'mm-layer mm-slot-' + slot + (flashSlot === slot ? ' mm-flash' : '');
      var st = 'left:' + an.x + '%;top:' + an.y + '%;width:' + an.w + '%;height:' + an.h + '%;z-index:' + an.z + ';--rc:' + col + ';transform:translate(-50%,-50%)' + (an.flipX ? ' scaleX(-1)' : '');

      /* Tầng 1: có ảnh tách lớp hoặc sprite bộ phận */
      if (imgUrl) {
        return '<div class="' + cls + ' has-img" data-mslot="' + slot + '" style="' + st + '">' +
          '<img alt="' + esc(it.d.name) + '" src="' + esc(imgUrl) + '">' +
          '</div>';
      }
      /* Tầng 2: chưa có ảnh riêng -> hào quang & huy hiệu phẩm chất tại điểm neo */
      var label = it ? (SLM[slot] ? SLM[slot][2] : '⚙') : '⚠';
      return '<div class="' + cls + ' no-img" data-mslot="' + slot + '" style="' + st + '" title="' + esc(it ? it.d.name : id) + '">' +
        '<span class="mm-aura">' + label + '</span>' +
        '</div>';
    }).join('');

    container.innerHTML = '<div class="mm-wrap">' +
      '<div class="mm-halo" aria-hidden="true"></div>' +
      (fullBattle ? '' : baseMechaSvg(eq, findFn, flashSlot, spriteSlots, options.holo)) +
      layersHtml +
      '</div>';
    if (idle) {
      var wrap = container.querySelector('.mm-wrap'), image = document.createElement('img');
      image.className = 'mm-full-set-idle';
      var fenrir = idle === FENRIR_IDLE;
      var pixelBattle = options.battle && idle === UTOPIA_IDLE;
      var hangar = options.holo && !options.battle && idle === UTOPIA_IDLE;
      image.alt = fenrir ? 'Fenrir' : 'Utopia';
      image.draggable = false;
      if (options.battle) image.fetchPriority = 'high';
      image.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;object-fit:contain;object-position:center bottom;z-index:9;pointer-events:none;image-rendering:auto;opacity:0';
      if (pixelBattle) image.style.imageRendering = 'pixelated';
      if (options.holo) image.style.objectPosition = 'center center'; /* keep feet on the equipment hologram */
      // The battle waits for this actual equipped sprite, not for unrelated icons.
      // The hangar may keep its existing modular fallback while loading.
      var settle;
      ready = new Promise(function (resolve) { settle = resolve; });
      image.onload = function () {
        if (image.parentNode !== wrap || !wrap.isConnected) { settle(false); return; }
        wrap.querySelectorAll('.mm-svg [data-layer], .mm-layer:not(.mm-slot-pet):not(.mm-slot-drone)').forEach(function (layer) {
          layer.style.visibility = 'hidden';
        });
        image.style.opacity = '1';
        wrap.dataset.fullSet = fenrir ? 'Fenrir' : 'Utopia';
        /* Combat's configured offset compensates for the old SVG's empty
           bottom margin; the full-body artwork reaches its canvas edge. */
        if (options.fullSetOffsetY) image.style.transform = 'translateY(' + (-num(options.fullSetOffsetY)) + 'px)';
        if (fenrir) {
          // Eye layer shares the exact same canvas and anchor as the base sprite.
          // No animation of body, head, held weapon, tail or core.
          if (!document.getElementById('fenrir-eye-style')) {
            var style = document.createElement('style'); style.id = 'fenrir-eye-style';
            style.textContent = '@keyframes fenrir-eye{0%,38%,47%,76%,100%{opacity:0;filter:brightness(1)}40%{opacity:1;filter:brightness(.2)}42%{opacity:1;filter:brightness(.2)}45%{opacity:.5;filter:brightness(.65)}78%{opacity:1;filter:brightness(1.28)}82%{opacity:0;filter:brightness(1)}} .mm-fenrir-eye{animation:fenrir-eye 5s linear infinite}@media(prefers-reduced-motion:reduce){.mm-fenrir-eye{animation:none!important;opacity:0!important}}';
            document.head.appendChild(style);
          }
          var eye = document.createElement('img'); eye.alt = ''; eye.draggable = false;
          eye.className = 'mm-fenrir-eye'; eye.setAttribute('aria-hidden', 'true');
          eye.style.cssText = image.style.cssText;
          eye.style.zIndex = '10'; eye.style.opacity = '0';
          eye.onerror = function () { eye.remove(); };
          wrap.appendChild(eye); eye.src = FENRIR_EYES;
        }
        settle(true);
        if (hangar) return;
        if (pixelBattle) {
          if (image.animate && !(g.matchMedia && g.matchMedia('(prefers-reduced-motion: reduce)').matches)) {
            // One 5s cycle on the 640x360 stage. Keep combat's SVG offset intact.
            var lifts = [0, 3, 0, 0, 60, 60, 0, 0];
            var times = [0, 1, 2, 2.12, 3.2, 3.74, 4.88, 5];
            image.animate(lifts.map(function (lift, i) {
              return { offset: times[i] / 5, transform: 'translateY(' +
                -(num(options.fullSetOffsetY || 0) + lift) + 'px)', easing: 'ease-in-out' };
            }), { duration: 5000, iterations: Infinity });
          }
          return;
        }
        // Upgrade the poster to a compact idle after it is visible. A failed
        // animation never replaces or hides the correct static mecha.
        if (!fenrir && !(g.matchMedia && g.matchMedia('(prefers-reduced-motion: reduce)').matches)) {
          setTimeout(function () {
            if (!wrap.isConnected || image.parentNode !== wrap) return;
            var anim = document.createElement('img');
            anim.className = image.className; anim.alt = image.alt;
            anim.draggable = false; anim.fetchPriority = 'low';
            anim.style.cssText = image.style.cssText;
            anim.style.opacity = '0';
            anim.onload = function () {
              if (!wrap.isConnected || image.parentNode !== wrap) { anim.remove(); return; }
              anim.style.opacity = '1'; image.remove();
            };
            anim.onerror = function () { anim.remove(); };
            wrap.appendChild(anim); anim.src = UTOPIA_ANIM;
          }, 100);
        }
      };
      image.onerror = function () { image.remove(); settle(false); };
      wrap.appendChild(image);
      image.src = pixelBattle ? UTOPIA_PIXEL : hangar ? UTOPIA_HANGAR : idle;
    }
    var grid = container.closest ? container.closest('.stage-grid') : null;
    fitLines(grid);
    if (grid && !container._ro && g.ResizeObserver) {
      container._ro = new g.ResizeObserver(function () { fitLines(grid); });
      container._ro.observe(container);
    }
    return ready;
  }
  /* Đường nối ô slot -> điểm neo trên khung xương: tính theo kích thước thật của khung, nên luôn trúng điểm dù màn hình đổi cỡ */
  function fitLines(grid) {
    if (!grid) return;
    var svg = grid.querySelector('.vgb-lines'), wrap = grid.querySelector('.mm-wrap');
    if (!svg || !wrap) return;
    var lr = svg.getBoundingClientRect(), wr = wrap.getBoundingClientRect();
    if (!lr.width || !lr.height || !wr.width) return;
    var sc = lr.width / (grid.clientWidth || lr.width) || 1;
    var W = lr.width / sc, H = lr.height / sc;
    svg.setAttribute('viewBox', '0 0 ' + W.toFixed(1) + ' ' + H.toFixed(1));
    var X = function (v) { return ((v - lr.left) / sc).toFixed(1); };
    var Y = function (v) { return ((v - lr.top) / sc).toFixed(1); };
    [].forEach.call(svg.querySelectorAll('[data-ls]'), function (el) {
      var slot = el.getAttribute('data-ls'), an = BG.ANCHORS[slot];
      var btn = grid.querySelector('.sl[data-v="' + slot + '"]');
      if (!an || an.dotX == null || !btn) return;
      var br = btn.getBoundingClientRect(), left = LEFT.indexOf(slot) >= 0;
      var x1 = +X(left ? br.right : br.left), y1 = +Y(br.top + br.height / 2);
      var tx = +X(wr.left + an.dotX / 100 * wr.width), ty = +Y(wr.top + an.dotY / 100 * wr.height);
      var mx = left ? x1 + 14 : x1 - 14;
      if (el.tagName.toLowerCase() === 'polyline') el.setAttribute('points', x1 + ',' + y1 + ' ' + mx + ',' + y1 + ' ' + tx + ',' + ty);
      else { el.setAttribute('cx', tx); el.setAttribute('cy', ty); }
    });
  }

  BG.renderModularMecha = renderModularMecha;

  function companionFallbackSvg(slot, dtype) {
    if (slot === 'pet' || dtype === 'repair') {
      return '<svg class="mm-comp-svg" viewBox="0 0 32 32" aria-hidden="true">' +
        '<rect x="7" y="13" width="16" height="9" fill="#4b6375"/><rect x="9" y="15" width="12" height="5" fill="#7c98ad"/>' +
        '<rect x="19" y="8" width="8" height="8" fill="#5e798d"/><rect x="20" y="5" width="2" height="3" fill="#ffd96a"/><rect x="24" y="5" width="2" height="3" fill="#ffd96a"/>' +
        '<rect x="23" y="10" width="3" height="2" fill="#3fe3f7"/>' +
        '<rect x="4" y="11" width="3" height="4" fill="#3fe3f7"/><rect x="8" y="22" width="3" height="5" fill="#334756"/><rect x="19" y="22" width="3" height="5" fill="#334756"/>' +
        '</svg>';
    }
    var acc = dtype === 'shield' ? '#3dd9eb' : (dtype === 'repair' ? '#54d18b' : '#ff6b57');
    return '<svg class="mm-comp-svg" viewBox="0 0 32 32" aria-hidden="true">' +
      '<rect x="6" y="11" width="20" height="8" fill="#364959"/><rect x="10" y="7" width="12" height="4" fill="#5f7c91"/>' +
      '<rect x="12" y="13" width="8" height="4" fill="' + acc + '"/>' +
      '<rect x="3" y="13" width="3" height="4" fill="' + acc + '"/><rect x="26" y="13" width="3" height="4" fill="' + acc + '"/>' +
      '<rect x="13" y="20" width="6" height="2" fill="#9bc0d0"/>' +
      '</svg>';
  }

  BG.renderCompanion = function (container, ST, slot, lib, options) {
    if (!container) return false;
    options = options || {};
    var eq = (ST && ST.eq) || {};
    if (lib && lib !== LIB) BG.setLib(lib);
    var forced = options.forcedType || '';
    if (!forced) {
      if (!eq.backpack || !eq[slot]) { container.innerHTML = ''; return false; }
      var it = BG.findItem(eq[slot]);
      var col = it ? RC[it.r] : '#e07a6a';
      var name = (it && it.d && it.d.name) || options.name || eq[slot];
      var imgUrl = it && it.d && (isImgSrc(it.d.layerImg) ? it.d.layerImg : (isImgSrc(it.d.img) ? it.d.img : ''));
      if (imgUrl) {
        container.innerHTML = '<div class="mm-comp mm-comp-' + slot + ' has-img" data-mslot="' + slot + '" style="--rc:' + col + '" title="' + esc(name) + '">' +
          '<img alt="' + esc(name) + '" src="' + esc(imgUrl) + '"></div>';
        return true;
      }
      var dtype = it && it.d && it.d.dtype ? String(it.d.dtype).toLowerCase() : '';
      container.innerHTML = '<div class="mm-comp mm-comp-' + slot + ' no-img" data-mslot="' + slot + '" style="--rc:' + col + '" title="' + esc(name) + '">' +
        companionFallbackSvg(slot, dtype) + '</div>';
      return true;
    }
    container.innerHTML = '<div class="mm-comp mm-comp-' + slot + ' no-img" data-mslot="' + slot + '" style="--rc:#3fe3f7" title="' + esc(options.name || forced) + '">' +
      companionFallbackSvg(slot, forced) + '</div>';
    return true;
  };

  /* ===== Giao diện Split-View (Bám sát Thiết Kế & Ảnh Sample) ===== */
  var X = null, S = null, root = null, css = null, tmr = 0, flashTmr = 0;

  var CSS =
    '#vgb{position:fixed;inset:0;z-index:60;display:flex;align-items:center;justify-content:center;padding:calc(8px + env(safe-area-inset-top,0px)) calc(8px + env(safe-area-inset-right,0px)) calc(8px + env(safe-area-inset-bottom,0px)) calc(8px + env(safe-area-inset-left,0px));background:rgba(4,10,16,.86);backdrop-filter:blur(5px);font:13px/1.4 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:#dff3fa}' +
    '#vgb *{box-sizing:border-box}' +
    '#vgb .bx{width:min(1240px,100%);height:min(760px,100%);display:flex;flex-direction:column;background:radial-gradient(circle at 22% 10%,#152d3c,#0a151e 65%,#070f16);border:1.5px solid #2b6f86;border-radius:12px;box-shadow:0 14px 48px #000d,inset 0 0 0 1px #42d4ec28;overflow:hidden;position:relative}' +

    /* Header */
    '#vgb .hd{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:10px 16px;background:linear-gradient(180deg,#122938,#0c1b26);border-bottom:1px solid #265d73;flex:none}' +
    '#vgb .hd-l{display:flex;align-items:center;gap:10px;min-width:0}' +
    '#vgb .hd-ico{width:34px;height:34px;border-radius:8px;border:1px solid #3fe3f788;background:radial-gradient(circle,#1e546b,#0c212e);display:grid;place-items:center;font-size:18px;flex:none;box-shadow:0 0 12px #2fd4e633}' +
    '#vgb .hd-t{min-width:0}' +
    '#vgb .hd-t b{display:block;font-size:16px;letter-spacing:.05em;color:#e9fbff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
    '#vgb .hd-t small{display:block;font-size:10.5px;letter-spacing:.08em;color:#7fb4c8;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
    '#vgb .hd-r{display:flex;align-items:center;gap:8px;flex-wrap:wrap;justify-content:flex-end}' +
    '#vgb .pill{display:flex;align-items:center;gap:6px;padding:5px 10px;border-radius:8px;background:#0a1721;border:1px solid #255568;font-size:12px;color:#cde8f2;white-space:nowrap}' +
    '#vgb .pill .st-v{font-weight:700}' +
    '#vgb .x{width:34px;height:34px;border-radius:8px;border:1px solid #336d82;background:#132a38;color:#c7eef9;font-size:16px;cursor:pointer;display:grid;place-items:center;flex:none}' +
    '#vgb .x:hover{background:#1b3c4f;border-color:#53e3f7;color:#fff}' +

    /* Main Split-View */
    '#vgb .main{flex:1;min-height:0;display:grid;grid-template-columns:minmax(380px,46%) 1fr;gap:12px;padding:12px;overflow:hidden}' +
    '#vgb .col-eq,#vgb .col-bag{min-height:0;display:flex;flex-direction:column;background:linear-gradient(165deg,#0f202c,#09141d);border:1px solid #225468;border-radius:10px;overflow:hidden}' +

    /* Left Panel: Equipment */
    '#vgb .eq-bar{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:7px 11px;background:#0c1b26;border-bottom:1px solid #1e4b5e;flex:none}' +
    '#vgb .eq-who{min-width:0;flex:1}' +
    '#vgb .eq-who > b{display:flex;align-items:center;gap:6px;font-size:12.5px;color:#dff6ff;letter-spacing:.03em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
    '#vgb .eq-stats{display:flex;flex-wrap:wrap;gap:2px 10px;margin-top:3px;font-size:10.5px;color:#9cc2d2;align-items:baseline}' +
    '#vgb .eq-stats span{white-space:nowrap}' +
    '#vgb .eq-stats span b{display:inline;color:#fff;font-size:11px}' +
    '#vgb .eq-stats i{font-style:normal;color:#4fa86a;font-weight:700;margin-left:2px}' +
    '#vgb .eq-toggle{display:none;min-height:32px;padding:0 10px;border-radius:7px;border:1px solid #2d6f85;background:#132b3a;color:#8ee9fa;font-size:11.5px;font-weight:700;cursor:pointer;flex:none}' +

    '#vgb .eq-body{flex:1;min-height:0;display:flex;flex-direction:column;justify-content:space-between;padding:8px 10px;overflow-y:auto}' +
    '#vgb .stage-grid{position:relative;flex:1;min-height:220px;display:grid;grid-template-columns:minmax(112px,24%) 1fr minmax(112px,24%);gap:6px;align-items:stretch;padding:6px;border-radius:10px;border:1px solid #1c4558;background:radial-gradient(ellipse at 50% 70%,#0f3a4d66,transparent 65%),linear-gradient(#3fe3f70d 1px,transparent 1px) 0 0/22px 22px,linear-gradient(90deg,#3fe3f70d 1px,transparent 1px) 0 0/22px 22px,#071017}' +
    '#vgb .vgb-lines{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:1}' +
    '#vgb .slot-col{display:flex;flex-direction:column;justify-content:space-between;gap:4px;z-index:2}' +
    '#vgb .sl{position:relative;flex:1;min-height:40px;display:flex;align-items:center;gap:7px;padding:5px 7px 5px 6px;border-radius:3px;border:0;box-shadow:inset 0 0 0 1.5px var(--rc,#2a7088);color:#e5f5fb;text-align:left;cursor:pointer;overflow:hidden;transition:box-shadow .15s,background .15s;' +
      'background:linear-gradient(#e0a92a,#e0a92a) 0 0/9px 2px no-repeat,linear-gradient(#e0a92a,#e0a92a) 0 0/2px 9px no-repeat,linear-gradient(#e0a92a,#e0a92a) 100% 100%/9px 2px no-repeat,linear-gradient(#e0a92a,#e0a92a) 100% 100%/2px 9px no-repeat,linear-gradient(150deg,#0f2f3c,#08171f)}' +
    '#vgb .sl::before,#vgb .sl::after{content:"";position:absolute;left:50%;width:38%;height:3px;transform:translateX(-50%);background:repeating-linear-gradient(115deg,#d9a21b 0 3px,transparent 3px 6px);opacity:.75;pointer-events:none}' +
    '#vgb .sl::before{top:0}#vgb .sl::after{bottom:0}' +
    '#vgb .sl:hover{box-shadow:inset 0 0 0 1.5px #53e3f7}' +
    '#vgb .sl.on{box-shadow:inset 0 0 0 1.5px #3fe3f7,0 0 14px #3fe3f755;background:linear-gradient(#ffd45a,#ffd45a) 0 0/9px 2px no-repeat,linear-gradient(#ffd45a,#ffd45a) 0 0/2px 9px no-repeat,linear-gradient(#ffd45a,#ffd45a) 100% 100%/9px 2px no-repeat,linear-gradient(#ffd45a,#ffd45a) 100% 100%/2px 9px no-repeat,linear-gradient(150deg,#164357,#0b2330)}' +
    '#vgb .sl.em{box-shadow:inset 0 0 0 1.5px #25586c;color:#7ca4b8}' +
    '#vgb .sl.lk{box-shadow:inset 0 0 0 1.5px #34444f;color:#6f8291;opacity:.8}' +
    '#vgb .sl.orph{box-shadow:inset 0 0 0 1.5px #d65545;background:#261315}' +
    '#vgb .sl-th{width:32px;height:32px;border-radius:2px;border:1px solid #2a7088aa;background:#06121a;display:grid;place-items:center;font-size:15px;flex:none;overflow:hidden}' +
    '#vgb .sl-th img{width:90%;height:90%;object-fit:contain}' +
    '#vgb img.px{image-rendering:pixelated}' +
    '#vgb .sl-th .gly{width:78%;height:78%;fill:none;stroke:#59d8ee;stroke-width:1.3;stroke-linecap:round;stroke-linejoin:round;filter:drop-shadow(0 0 3px #3fe3f788)}' +
    '#vgb .sl.lk .sl-th .gly{stroke:#4b6272;filter:none}' +
    '#vgb .sl-tx{min-width:0;flex:1;line-height:1.18}' +
    '#vgb .sl-tx small{display:block;font-size:10px;color:#8bb6c9;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
    '#vgb .sl-tx b{display:block;font-size:11px;font-weight:700;color:#eef9ff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
    '#vgb .sl-tx em{display:block;font-style:normal;font-size:9.5px;font-weight:700;color:var(--rc,#7ca4b8);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +

    /* Center Modular Mecha Stage */
    '#vgb .stage-mid{position:relative;display:flex;align-items:center;justify-content:center;min-height:210px;z-index:2;overflow:hidden}' +
    '#vgb .mm-wrap{position:relative;width:min(100%,300px);height:auto;aspect-ratio:220/300;margin:auto;flex:none}' +
    '#vgb .mm-halo{display:none;position:absolute;left:50%;top:48%;width:84%;height:74%;transform:translate(-50%,-50%);border-radius:50%;background:radial-gradient(circle,#26a6c428,#0b192400 72%);pointer-events:none}' +
    '#vgb .mm-svg{position:relative;z-index:1;width:100%;height:100%;display:block}' +
    '#vgb .mm-holo{fill:url(#mmHolo);fill-opacity:.62;stroke:#46d6ec;stroke-opacity:.8;stroke-width:1.2;stroke-dasharray:3 2;stroke-linejoin:round;filter:drop-shadow(0 0 3px #3fe3f7aa)}' +
    '#vgb .mm-ln{fill:none;stroke:#7fe9f8;stroke-opacity:.5;stroke-width:.9;stroke-dasharray:2 2;stroke-linecap:round;stroke-linejoin:round}' +
    '#vgb .mm-jt{fill:#0c202b;stroke:#4fdcf0;stroke-opacity:.85;stroke-width:1.1}' +
    '#vgb .mm-wire{fill:#3fe3f71c;stroke:#8ff3ff;stroke-width:1.6;stroke-dasharray:4 2;stroke-linejoin:round;filter:drop-shadow(0 0 4px #3fe3f7);animation:vgbPulse 2.4s ease-in-out infinite}' +
    '#vgb .mm-wire.lock{stroke:#3b5666;fill:none;filter:none;animation:none}' +
    '#vgb .mm-plate{fill:url(#mmMetal);stroke:var(--sc,#3fe3f7);stroke-width:1.6;stroke-linejoin:round;filter:drop-shadow(0 0 4px var(--sc,#3fe3f7))}' +
    '#vgb .mm-svg [data-layer=frame]{filter:drop-shadow(0 0 2px #3fe3f755)}' +
    '#vgb .mm-beam-ln{fill:none;stroke:#3fe3f7;stroke-opacity:.22;stroke-width:1}' +
    '#vgb .mm-floor{pointer-events:none}' +
    '#vgb .mm-r-tick{fill:none;stroke:#59d8ee;stroke-opacity:.55;stroke-width:3.2}' +
    '#vgb .mm-r1{fill:none;stroke:#3fa8c4;stroke-opacity:.55;stroke-width:1}' +
    '#vgb .mm-r2{fill:none;stroke:#46e6fb;stroke-width:2.2;filter:drop-shadow(0 0 5px #3fe3f7)}' +
    '#vgb .mm-r3{fill:none;stroke:#59d8ee;stroke-opacity:.6;stroke-width:1}' +
    '#vgb .mm-r4{fill:#3fe3f730;stroke:#8ff3ff;stroke-opacity:.8;stroke-width:1.2;filter:drop-shadow(0 0 6px #3fe3f7)}' +
    '#vgb .mm-cross{fill:none;stroke:#7fe9f8;stroke-opacity:.45;stroke-width:.8}' +
    '#vgb .mm-diamond{fill:#bff8ff;filter:drop-shadow(0 0 6px #3fe3f7)}' +
    '#vgb .mm-spark circle{fill:#9ff3ff;opacity:.8;animation:vgbFloat 3.2s ease-in-out infinite}' +
    '#vgb .mm-spark circle:nth-child(2n){animation-delay:-1.1s}#vgb .mm-spark circle:nth-child(3n){animation-delay:-2.1s}' +

    /* Kéo thả / menu chuột phải / số lượng / gỡ tất cả */
    '#vgb .eq-act{display:flex;align-items:center;gap:6px;flex:none}' +
    '#vgb .eq-clr{min-height:30px;padding:0 10px;border-radius:7px;border:1px solid #a0483f;background:linear-gradient(180deg,#5c2420,#3a1613);color:#ffd9d4;font-size:11px;font-weight:700;letter-spacing:.03em;white-space:nowrap;cursor:pointer}' +
    '#vgb .eq-clr:hover:not(:disabled){filter:brightness(1.25)}#vgb .eq-clr:disabled{opacity:.4;cursor:not-allowed}' +
    '#vgb .c[data-k="e"],#vgb .sl[data-drag]{cursor:grab;-webkit-touch-callout:none;-webkit-user-select:none;user-select:none}' +
    '#vgb .c img,#vgb .sl img{-webkit-user-drag:none;user-select:none}' +
    '#vgb.is-dragging,#vgb.is-dragging *{cursor:grabbing !important;-webkit-user-select:none;user-select:none}' +
    '#vgb .dragging{opacity:.35}' +
    '#vgb .vgb-ghost{position:absolute;z-index:99999;width:48px;height:48px;margin:-24px 0 0 -24px;pointer-events:none;display:grid;place-items:center;border:1.5px solid var(--rc,#3fe3f7);border-radius:8px;background:#0c1b26ee;box-shadow:0 8px 20px #000a,0 0 14px var(--rc,#3fe3f7);transform:scale(1.08)}' +
    '#vgb .vgb-ghost img{width:36px;height:36px;object-fit:contain}' +
    '#vgb .dz-ok{outline:1.5px dashed #ffd45a;outline-offset:-3px;animation:vgbPulse 1.2s ease-in-out infinite}' +
    '#vgb .dz-hot{outline:2px solid #3fe3f7 !important;outline-offset:-2px;box-shadow:0 0 16px #3fe3f7aa,inset 0 0 14px #3fe3f744;animation:none !important}' +
    '#vgb .dz-bad{outline:2px solid #e0584a !important;outline-offset:-2px;box-shadow:0 0 14px #e0584a88}' +
    '#vgb .ctx{position:absolute;z-index:99998;min-width:176px;max-width:260px;padding:5px;border:1px solid #3fe3f7;border-radius:9px;background:linear-gradient(#10283a,#0a1722);box-shadow:0 10px 28px #000c,0 0 0 1px #000;font-size:12.5px;line-height:1.3}' +
    '#vgb .ctx-h{padding:3px 8px 6px;margin-bottom:4px;border-bottom:1px solid #1e4b5e;font-weight:700;color:#ffd45a;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
    '#vgb .ctx>button{display:flex;width:100%;align-items:center;gap:7px;padding:8px 10px;border:0;border-radius:6px;background:transparent;color:#d9f6ff;text-align:left;font:inherit;cursor:pointer}' +
    '#vgb .ctx>button:hover:not(:disabled){background:#1d4f66}#vgb .ctx>button.rm{color:#ffb4aa}#vgb .ctx>button.rm:hover:not(:disabled){background:#5a2420}' +
    '#vgb .ctx>button:disabled{opacity:.45;cursor:not-allowed}' +
    '#vgb .ctx .qb{margin:2px 4px 6px}' +
    '#vgb .qb{display:inline-flex;align-items:center;gap:4px;margin-right:auto}' +
    '#vgb .qb button{min-width:28px;height:30px;padding:0 7px;border-radius:6px;border:1px solid #2d6f85;background:#132b3a;color:#8ee9fa;font-weight:700;cursor:pointer}' +
    '#vgb .qb button:hover{background:#1b3c4f;border-color:#53e3f7}#vgb .qb .qmax{font-size:10.5px}' +
    '#vgb .qb input{width:54px;height:30px;text-align:center;border-radius:6px;border:1px solid #2d6f85;background:#0a1722;color:#fff;font:inherit;font-weight:700;-moz-appearance:textfield}' +
    '#vgb .qb input::-webkit-outer-spin-button,#vgb .qb input::-webkit-inner-spin-button{-webkit-appearance:none;margin:0}' +
    '@keyframes vgbDash{to{stroke-dashoffset:-40}}' +
    '#vgb .mm-spin{animation-name:vgbSpin;animation-timing-function:linear;animation-iteration-count:infinite}' +
    '@keyframes vgbSpin{to{stroke-dashoffset:calc(var(--p) * -1)}}' +
    '@keyframes vgbPulse{0%,100%{stroke-opacity:.55}50%{stroke-opacity:1}}' +
    '@keyframes vgbFloat{0%,100%{transform:translateY(0);opacity:.2}50%{transform:translateY(-14px);opacity:.9}}' +
    '@media (prefers-reduced-motion:reduce){#vgb .mm-spin,#vgb .mm-wire,#vgb .mm-spark circle,#vgb .dz-ok{animation:none}}' +
    '#vgb .mm-layer{position:absolute;pointer-events:none;display:flex;align-items:center;justify-content:center}' +
    '#vgb .mm-layer.mm-sprite{left:0;top:0;width:100%;height:100%;display:block}' +
    '#vgb .mm-layer.mm-sprite img{position:absolute;inset:0;width:100%;height:100%;object-fit:fill;filter:drop-shadow(0 0 3px color-mix(in srgb,var(--rc) 70%,transparent))}' +
    '#vgb .mm-ghost{fill:none;stroke:none}' +
    '#vgb .mm-layer.has-img img{max-width:100%;max-height:100%;object-fit:contain;filter:drop-shadow(0 2px 6px #000b) drop-shadow(0 0 6px var(--rc,#3fe3f7))}' +
    '#vgb .mm-layer.no-img .mm-aura{display:inline-flex;align-items:center;justify-content:center;width:24px;height:24px;border-radius:50%;background:#0a1924dd;border:1.5px solid var(--rc,#ffd96a);box-shadow:0 0 10px var(--rc,#ffd96a);font-size:12px}' +
    '@keyframes vgbFlash{0%{filter:brightness(2.2) drop-shadow(0 0 12px #5ef2ff);transform:scale(1.08)}100%{filter:none;transform:scale(1)}}' +
    '#vgb .mm-flash{animation:vgbFlash .65s ease-out}' +

    /* Companion Row */
    '#vgb .comp-hd{display:flex;align-items:center;gap:8px;margin:5px 0 4px;font-size:10.5px;font-weight:700;letter-spacing:.12em;color:#8bb6c9;text-align:center}' +
    '#vgb .comp-hd::before,#vgb .comp-hd::after{content:"";flex:1;height:1px;background:linear-gradient(90deg,transparent,#2c6a82,transparent)}' +
    '#vgb .comp-row{display:grid;grid-template-columns:1fr 1fr;gap:6px;flex:none}' +
    '#vgb .comp-row .sl{min-height:42px}' +

    /* Right Panel: Bag & Inspector */
    '#vgb .bag-top{padding:8px 10px;background:#0c1b26;border-bottom:1px solid #1e4b5e;display:flex;flex-direction:column;gap:7px;flex:none}' +
    '#vgb .tabs{display:flex;gap:5px;flex-wrap:wrap;align-items:center}' +
    '#vgb .tabs button{flex:1 1 auto;min-height:34px;padding:0 10px;border-radius:7px;border:1px solid #255468;background:#10222f;color:#9bc0d0;font-size:12px;font-weight:700;cursor:pointer;white-space:nowrap}' +
    '#vgb .tabs button.on{background:linear-gradient(180deg,#1f6680,#144256);border-color:#44d6ec;color:#fff;box-shadow:0 0 10px #2fd4e633}' +
    '#vgb .tabs button.pet-sw{flex:0 0 auto;border-color:#7d6232;color:#f3d284;background:#1a1e24}' +
    '#vgb .tabs button.pet-sw.on{background:linear-gradient(180deg,#8a6627,#594015);border-color:#ffd96a;color:#fff}' +

    '#vgb .flt{display:flex;gap:6px;align-items:center;flex-wrap:wrap}' +
    '#vgb .flt select,#vgb .flt input{height:32px;border-radius:7px;border:1px solid #245265;background:#09151e;color:#dff3fa;font-size:12px;padding:0 8px}' +
    '#vgb .flt select{max-width:140px;cursor:pointer}' +
    '#vgb .flt input{flex:1;min-width:130px}' +
    '#vgb .flt input::placeholder{color:#658b9c}' +
    '#vgb .chip-row{display:flex;align-items:center;gap:6px;flex-wrap:wrap}' +
    '#vgb .chip{display:inline-flex;align-items:center;gap:5px;padding:4px 10px;border-radius:14px;background:#163d4f;border:1px solid #44d6ec;color:#dffaff;font-size:11.5px;font-weight:700;cursor:pointer}' +
    '#vgb .ban{margin:4px 0 0;padding:7px 10px;border-radius:7px;border:1px dashed #c9a24a;background:#231c10;color:#f4d88c;font-size:11.5px}' +

    '#vgb .grid-wrap{flex:1;min-height:110px;overflow-y:auto;padding:10px}' +
    '#vgb .grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(58px,1fr));gap:6px}' +
    '#vgb .c{position:relative;aspect-ratio:1;border-radius:8px;border:1.5px solid var(--rc,#265468);background:linear-gradient(155deg,#132837,#0b1721);padding:4px;cursor:pointer;display:flex;align-items:center;justify-content:center;color:#e7f6fc;font-size:22px;overflow:hidden}' +
    '#vgb .c:hover{border-color:#53e3f7}' +
    '#vgb .c.on{border-color:#3fe3f7 !important;box-shadow:0 0 0 1px #3fe3f7,0 0 12px #3fe3f766}' +
    '#vgb .c img{width:86%;height:86%;object-fit:contain}' +
    '#vgb .c .qty{position:absolute;right:4px;bottom:2px;font:700 10.5px system-ui;color:#fff;text-shadow:0 1px 2px #000,0 0 4px #000}' +
    '#vgb .c .eq-tag{position:absolute;left:0;top:0;padding:1px 4px;background:#2b9f63;color:#fff;font:700 8.5px system-ui;letter-spacing:.03em;border-bottom-right-radius:5px;box-shadow:0 1px 3px #0008}' +
    '#vgb .c.e{border:1px dashed #1f4456;background:#09151e77;cursor:default}' +
    '#vgb .nil{padding:22px 12px;text-align:center;color:#7ca4b8;font-size:12.5px}' +

    /* Inspector */
    '#vgb .insp{flex:none;border-top:1.5px solid #266076;background:linear-gradient(180deg,#0e202c,#08131c);padding:10px 12px;max-height:46%;overflow-y:auto}' +
    '#vgb .insp-empty{padding:12px;text-align:center;color:#7ca4b8;font-size:12px}' +
    '#vgb .insp-top{display:grid;grid-template-columns:60px 1fr;gap:10px;align-items:start}' +
    '#vgb .insp-th{width:60px;height:60px;border-radius:9px;border:2px solid var(--rc,#3fe3f7);background:#081219;display:grid;place-items:center;font-size:28px;overflow:hidden}' +
    '#vgb .insp-th img{width:88%;height:88%;object-fit:contain}' +
    '#vgb .insp-hd{display:flex;justify-content:space-between;gap:10px;align-items:start}' +
    '#vgb .insp-title h4{margin:0;font-size:14.5px;color:var(--rc,#ffd96a)}' +
    '#vgb .insp-sub{font-size:11.5px;color:#9dc4d4;margin-top:2px}' +
    '#vgb .insp-stars{color:#f5c542;font-size:11px;letter-spacing:1px;margin-top:2px}' +
    '#vgb .insp-desc{margin:5px 0 0;font-size:12px;color:#b2cedb;line-height:1.35}' +
    '#vgb .diff-tbl{display:grid;grid-template-columns:1fr 1fr;gap:3px 14px;margin-top:8px;padding:7px 9px;border-radius:7px;background:#08131b;border:1px solid #1b4354;font-size:12px}' +
    '#vgb .diff-row{display:flex;justify-content:space-between;gap:8px;align-items:center}' +
    '#vgb .diff-row span:first-child{color:#8eb5c6}' +
    '#vgb .diff-row b{color:#eef9ff}' +
    '#vgb .up{color:#4fa86a;font-weight:700}.dn{color:#e07a6a;font-weight:700}.eq0{color:#7996a5}' +
    '#vgb .sk-list{margin-top:8px;display:flex;flex-direction:column;gap:5px}' +
    '#vgb .sk-box{padding:6px 8px;border-radius:7px;background:#102533;border-left:3px solid #f0b840;font-size:11.5px}' +
    '#vgb .sk-box b{color:#ffe082;font-size:12px}' +
    '#vgb .sk-box .sk-tp{display:inline-block;margin-left:5px;padding:1px 6px;border-radius:9px;background:#1c3d52;color:#9ee8f8;font-size:10px}' +
    '#vgb .insp-foot{display:flex;align-items:center;justify-content:flex-end;gap:8px;margin-top:9px;flex-wrap:wrap}' +
    '#vgb .gain-pill{padding:3px 9px;border-radius:12px;background:#1b4d38;border:1px solid #4fa86a;color:#9ef2b8;font-size:11px;font-weight:700}' +
    '#vgb .btn-act{min-height:36px;padding:0 14px;border-radius:7px;border:1px solid #3fe3f7;background:linear-gradient(180deg,#1f83a3,#135269);color:#fff;font-size:12.5px;font-weight:700;cursor:pointer}' +
    '#vgb .btn-act.rm{border-color:#c95a4b;background:linear-gradient(180deg,#7a2c26,#4e1b17);color:#ffd9d4}' +
    '#vgb .btn-act:disabled{opacity:.45;cursor:not-allowed}' +

    /* Prime = nền đỏ */
    '#vgb .c.prime{background:linear-gradient(155deg,#9a2420,#3d0b0a);border-color:#ff5a4d;box-shadow:0 0 8px #e0453a66}' +
    '#vgb .c.prime:hover{border-color:#ff8a7e}' +
    '#vgb .sl.prime{background:linear-gradient(#e0a92a,#e0a92a) 0 0/9px 2px no-repeat,linear-gradient(#e0a92a,#e0a92a) 0 0/2px 9px no-repeat,linear-gradient(#e0a92a,#e0a92a) 100% 100%/9px 2px no-repeat,linear-gradient(#e0a92a,#e0a92a) 100% 100%/2px 9px no-repeat,linear-gradient(150deg,#7a1a16,#2f0908)}' +
    '#vgb .sl.prime .sl-th{background:#3a0c0a;border-color:#ff5a4daa}' +

    /* Chi tiết vật phẩm: bảng nổi giữa màn hình, nút hành động cố định phía dưới */
    '#vgb .ov{position:absolute;inset:0;z-index:30;display:flex;align-items:center;justify-content:center;padding:calc(12px + env(safe-area-inset-top,0px)) calc(12px + env(safe-area-inset-right,0px)) calc(12px + env(safe-area-inset-bottom,0px)) calc(12px + env(safe-area-inset-left,0px));background:rgba(3,8,13,.78);backdrop-filter:blur(3px)}' +
    '#vgb .ov-card{position:relative;width:min(540px,100%);max-height:100%;display:flex;flex-direction:column;border:1.5px solid var(--rc,#3fe3f7);border-radius:12px;background:linear-gradient(180deg,#10283a,#08131c);box-shadow:0 16px 48px #000d,0 0 22px color-mix(in srgb,var(--rc,#3fe3f7) 35%,transparent);overflow:hidden}' +
    '#vgb .ov-card.prime{background:linear-gradient(180deg,#4a100d,#1b0706)}' +
    '#vgb .ov-card.prime .insp-th{background:#3a0c0a}' +
    '#vgb .ov-body{flex:1;min-height:0;overflow-y:auto;-webkit-overflow-scrolling:touch;padding:16px 14px 12px}' +
    '#vgb .ov-body .insp-top{grid-template-columns:72px 1fr;gap:12px;padding-right:34px}' +
    '#vgb .ov-body .insp-th{width:72px;height:72px;font-size:34px}' +
    '#vgb .ov-body .insp-title h4{font-size:16px}' +
    '#vgb .ov-body .insp-desc{font-size:12.5px}' +
    '#vgb .ov-x{position:absolute;right:8px;top:8px;z-index:2;width:34px;height:34px;border-radius:8px;border:1px solid #336d82;background:#132a38;color:#c7eef9;font-size:15px;cursor:pointer}' +
    '#vgb .ov-foot{flex:none;display:flex;align-items:center;justify-content:flex-end;gap:8px;flex-wrap:wrap;padding:10px 14px calc(10px + env(safe-area-inset-bottom,0px));border-top:1px solid #266076;background:#0a1620}' +
    '#vgb .ov-card.prime .ov-foot{background:#2a0a08;border-top-color:#9a2420}' +
    '#vgb .ov-foot .btn-act{min-height:44px;flex:1 1 auto}' +
    '#vgb .ov-foot .qb{flex:1 1 100%}' +

    /* Toast */
    '#vgb .tt{position:absolute;left:16px;right:16px;top:58px;z-index:20;padding:9px 14px;border-radius:9px;background:#0d212ef5;border:1px solid #3fe3f7;color:#e4f9ff;font-size:12.5px;font-weight:700;box-shadow:0 6px 20px #000c;text-align:center}' +

    /* ===== Gọn: bỏ header, chữ nhỏ, cột túi hẹp để chừa chỗ cho Mecha ===== */
    '#vgb{font-size:11.5px}' +
    '#vgb .bx{width:min(1240px,100%);height:min(760px,100%)}' +
    '#vgb .main{grid-template-columns:minmax(0,1.6fr) minmax(0,1fr);gap:6px;padding:6px}' +
    '#vgb .col-eq,#vgb .col-bag{min-width:0}' +
    '#vgb .eq-bar{flex-wrap:wrap;padding:5px 8px;gap:5px}' +
    '#vgb .eq-who > b{font-size:11px}' +
    '#vgb .eq-stats{font-size:9.5px;gap:1px 8px;margin-top:2px}#vgb .eq-stats span b{font-size:10px}' +
    '#vgb .eq-clr{min-height:26px;padding:0 8px;font-size:10px}' +
    '#vgb .eq-toggle{min-height:26px;padding:0 8px;font-size:10px}' +
    '#vgb .eq-body{padding:6px 8px;gap:4px}' +
    '#vgb .stage-grid{flex:0 0 auto;height:clamp(200px,52vh,330px);min-height:0;grid-template-columns:minmax(96px,27%) minmax(0,1fr) minmax(96px,27%);gap:5px;padding:5px}' +
    '#vgb .slot-col{display:grid;grid-template-rows:repeat(5,minmax(0,1fr));gap:3px;min-height:0}' +
    '#vgb .sl{min-height:0;padding:3px 5px;gap:5px}' +
    '#vgb .sl-th{width:24px;height:24px;font-size:12px}' +
    '#vgb .sl-tx small{font-size:8.5px}#vgb .sl-tx b{font-size:9.5px}#vgb .sl-tx em{font-size:8.5px}' +
    '#vgb .stage-mid{min-height:0}' +
    '#vgb .mm-wrap{height:100%;width:auto;max-width:100%;aspect-ratio:220/300}' +
    '#vgb .comp-hd{font-size:9px;margin:3px 0}' +
    '#vgb .comp-row .sl{min-height:32px}' +
    '#vgb .bag-top{padding:6px 7px;gap:5px}' +
    '#vgb .tabs{gap:4px}#vgb .tabs button{min-height:26px;padding:0 7px;font-size:10.5px}' +
    '#vgb .tabs .x{flex:0 0 auto;width:26px;height:26px;min-height:0;padding:0;font-size:12px;border-radius:7px}' +
    '#vgb .flt{gap:4px}#vgb .flt select,#vgb .flt input{height:26px;font-size:10.5px;padding:0 6px;min-width:0}#vgb .flt select{flex:1 1 0;max-width:none}#vgb .flt input{flex:1 1 100%}' +
    '#vgb .chip-row{min-height:0}#vgb .chip{padding:2px 8px;font-size:10px}' +
    '#vgb .bagcnt{margin-left:auto;font-size:10px;color:#8bb6c9;white-space:nowrap}' +
    '#vgb .grid-wrap{padding:6px}' +
    '#vgb .grid{grid-template-columns:repeat(auto-fill,minmax(42px,1fr));gap:4px}' +
    '#vgb .c{padding:2px;font-size:17px;border-radius:6px}#vgb .c .qty{font-size:9px;right:3px}#vgb .c .eq-tag{font-size:7px;padding:1px 3px}' +
    '#vgb .insp{padding:7px 9px}#vgb .insp-empty{font-size:10.5px;padding:6px}' +
    '#vgb .ov-body{font-size:11.5px}#vgb .ov-body .insp-top{grid-template-columns:56px 1fr}#vgb .ov-body .insp-th{width:56px;height:56px;font-size:26px}#vgb .ov-body .insp-title h4{font-size:14px}' +
    '#vgb .ov-body .insp-sub{font-size:10.5px}#vgb .ov-body .insp-desc{font-size:11px}#vgb .diff-tbl{font-size:11px}' +
    '#vgb .ov-foot .btn-act{min-height:38px;font-size:11.5px}' +

    '/* ===== SKIN: bộ khung bag_ui (jade + đồng) ===== */' +
    '#vgb .bx{--k:.30;--bt:calc(136px*var(--k));--bs:calc(48px*var(--k));--bb:calc(62px*var(--k));position:relative;overflow:visible;border:0;border-radius:0;padding:0 var(--bs) var(--bb);background:#101a1c url(assets/ui/bag/window_bg.webp) center/cover;box-shadow:0 18px 60px #000e}' +
    '#vgb .bx::after{content:"";position:absolute;inset:0;pointer-events:none;z-index:6;border:solid transparent;border-width:calc(165px*var(--k));border-image:url(assets/ui/bag/window_ov.webp) 165 / calc(165px*var(--k)) stretch}' +
    '#vgb .hd{position:relative;z-index:7;height:var(--bt);margin:0 calc(var(--bs)*-1);padding:0 calc(var(--bs) + 22px);display:flex;align-items:center;justify-content:center;background:none;border:0;pointer-events:none}' +
    '#vgb .hd-l{justify-self:start}#vgb .hd-r{justify-self:end;flex-wrap:nowrap}' +
    '#vgb .hd-t{position:relative;width:min(340px,38vw);height:calc(var(--bt)*1.3);display:flex;flex-direction:column;align-items:center;justify-content:center;background:url(assets/ui/bag/title.webp) center/100% 100% no-repeat;margin-top:calc(var(--bt)*.12)}' +
    '#vgb .hd-t b{font-size:13px;letter-spacing:.12em;color:#f4e6bf;text-shadow:0 1px 2px #000,0 0 8px #0008}' +
    '#vgb .hd-t small{font-size:8px;letter-spacing:.2em;color:#9fd8c4;margin-top:1px}' +
    '#vgb .pill{height:26px;padding:0 10px;border-radius:3px;background:#0b1517cc;border:1px solid #6d5b37;color:#e9dcb6;font-size:11.5px;box-shadow:inset 0 0 0 1px #00000088}' +
    '#vgb .pill em{font-style:normal;color:#6d5b37;margin:0 1px}' +
    '#vgb .pill .gem{width:8px;height:8px;margin-right:2px;transform:rotate(45deg);background:linear-gradient(135deg,#9af0ff,#2a8fb0);box-shadow:0 0 6px #3fe3f7aa;flex:none}' +
    '#vgb .x{width:30px;height:30px;border:9px solid transparent;border-image:url(assets/ui/bag/btn_dark.webp) 36 fill / 9px stretch;background:none;color:#e6d7ab;font-size:13px;padding:0;display:grid;place-items:center}' +
    '#vgb .x:hover{filter:brightness(1.35);color:#fff}' +
    '#vgb .main{position:relative;z-index:1;padding:8px 6px 6px;gap:0;grid-template-columns:minmax(380px,46%) 28px minmax(0,1fr)}' +
    '#vgb .dv{display:flex;flex-direction:column;align-items:center;min-height:0;padding:2px 0}' +
    '#vgb .dv i{display:block;width:26px;flex:none;background-repeat:no-repeat;background-position:center top;background-size:100% 100%}' +
    '#vgb .dv .dv-a{height:28px;background-image:url(assets/ui/bag/dv_top.webp)}' +
    '#vgb .dv .dv-l{flex:1;min-height:6px;background-image:url(assets/ui/bag/dv_line.webp)}' +
    '#vgb .dv .dv-m{height:81px;background-image:url(assets/ui/bag/dv_mid.webp)}' +
    '#vgb .dv .dv-b{height:18px;background-image:url(assets/ui/bag/dv_bot.webp)}' +
    '#vgb .col-eq,#vgb .bag-pn,#vgb .insp-w{position:relative}' +
    '#vgb .col-eq::after,#vgb .bag-pn::after,#vgb .insp-w::after{content:"";position:absolute;inset:0;pointer-events:none;z-index:5;border:solid transparent;border-width:29px;border-image:url(assets/ui/bag/panel_tall_ov.webp) 70 / 29px stretch}' +
    '#vgb .bag-pn::after{border-image-source:url(assets/ui/bag/panel_sq_ov.webp)}' +
    '#vgb .insp-w::after{border-width:26px;border-image:url(assets/ui/bag/panel_wide_ov.webp) 62 / 26px stretch}' +
    '#vgb .col-eq,#vgb .bag-pn,#vgb .insp-w{background:linear-gradient(160deg,#18262a,#0f181b);border:0;border-radius:2px;box-shadow:inset 0 0 40px #0008}' +
    '#vgb .col-eq{padding:13px 13px 11px}' +
    '#vgb .col-bag{background:none;border:0;border-radius:0;gap:8px;overflow:visible}' +
    '#vgb .bag-pn{flex:1;min-height:0;display:flex;flex-direction:column;padding:13px 13px 6px;overflow:hidden}' +
    '#vgb .insp-w{flex:none;max-height:44%;display:flex;padding:13px 13px 11px;overflow:hidden}' +
    '#vgb .insp{flex:1;min-height:0;max-height:none;border:0;background:none;padding:6px 10px}' +
    '#vgb .eq-bar,#vgb .bag-top{background:none;border-bottom:1px solid #4b4126;padding:6px 18px 8px}' +
    '#vgb .bag-top{padding:6px 18px 8px}' +
    '#vgb .grid-wrap{padding:10px 8px}' +
    '#vgb .eq-body{padding:8px 4px 4px}' +
    '#vgb .stage-grid{border:1px solid #2a3a3a;background:radial-gradient(ellipse at 50% 55%,#1d3a40,#0d171a 72%);grid-template-columns:minmax(138px,29%) 1fr minmax(138px,29%);gap:4px;padding:6px 4px}' +
    '/* slot tile */' +
    '#vgb .sl,#vgb .sl.on,#vgb .sl.em,#vgb .sl.lk,#vgb .sl.orph{background:none;box-shadow:none;border-radius:0;padding:2px 3px;gap:7px;min-height:52px;overflow:visible;color:#e5f5fb}' +
    '#vgb .sl::before,#vgb .sl::after{display:none}' +
    '#vgb .sl:hover .sl-tx b{color:#fff}' +
    '#vgb .sl-th{position:relative;isolation:isolate;width:48px;height:48px;flex:none;padding:6px;border:0;border-radius:0;background:url(assets/ui/bag/slot.webp) 0 0/100% 100% no-repeat;overflow:visible}' +
    '#vgb .sl-th::before{content:"";position:absolute;z-index:-1;inset:-6.5%;background:url(assets/ui/bag/slot_sel.webp) 0 0/100% 100% no-repeat;opacity:0;transition:opacity .12s;pointer-events:none}' +
    '#vgb .sl:hover .sl-th::before{opacity:.5}' +
    '#vgb .sl.on .sl-th::before{opacity:1}' +
    '#vgb .sl-th>*{position:relative;z-index:1}' +
    '#vgb .sl-th img{width:100%;height:100%}' +
    '#vgb .sl:not(.em):not(.lk):not(.orph) .sl-th::after{content:"";position:absolute;z-index:-1;inset:16%;border-radius:3px;box-shadow:inset 0 0 12px var(--rc,transparent);opacity:.6;pointer-events:none}' +
    '#vgb .sl.em .sl-th{opacity:.8}' +
    '#vgb .sl.lk .sl-th{filter:saturate(.35) brightness(.7)}' +
    '#vgb .sl.orph .sl-th{background-image:url(assets/ui/bag/slot_red.webp)}' +
    '#vgb .sl.on .sl-tx b{color:#9ff3ff}' +
    '#vgb .sl.em .sl-tx b,#vgb .sl.lk .sl-tx b{color:#8aa6ad;font-weight:600}' +
    '/* bag cards */' +
    '#vgb .c{isolation:isolate;border:0;border-radius:0;background:url(assets/ui/bag/slot.webp) 0 0/100% 100% no-repeat;padding:8px}' +
    '#vgb .c::before{content:"";position:absolute;z-index:-1;inset:17%;border-radius:3px;box-shadow:inset 0 0 10px var(--rc,transparent);opacity:.75;pointer-events:none}' +
    '#vgb .c::after{content:"";position:absolute;z-index:-1;inset:-6.5%;background:url(assets/ui/bag/slot_sel.webp) 0 0/100% 100% no-repeat;opacity:0;pointer-events:none;transition:opacity .12s}' +
    '#vgb .c:hover::after{opacity:.5}#vgb .c.on::after{opacity:1}' +
    '#vgb .c:hover,#vgb .c.on{box-shadow:none}#vgb .c.on{border:0 !important;box-shadow:none !important}' +
    '#vgb .c>:not(.qty):not(.eq-tag){position:relative;z-index:1}' +
    '#vgb .c .qty,#vgb .c .eq-tag{z-index:2}' +
    '#vgb .c.e{background:#09151e55;border:1px dashed #2b4147}' +
    '#vgb .c.e::before,#vgb .c.e::after{display:none}' +
    '#vgb .grid{grid-template-columns:repeat(auto-fill,minmax(64px,1fr));gap:8px}' +
    '/* buttons */' +
    '#vgb .btn-act{min-height:44px;margin:6px;padding:0 10px;border:12px solid transparent;border-image:url(assets/ui/bag/btn_on.webp) 50 fill / 18px / 6px stretch;border-radius:0;background:none;color:#eafff3;font-size:12.5px;text-shadow:0 1px 2px #000;display:inline-flex;align-items:center;justify-content:center}' +
    '#vgb .btn-act.rm{margin:0 4px;border:12px solid transparent;border-image:url(assets/ui/bag/btn.webp) 36 fill / 12px stretch;color:#ffc8bb;background:none}' +
    '#vgb .btn-act:hover:not(:disabled){filter:brightness(1.18)}' +
    '#vgb .btn-act:disabled{filter:grayscale(.8) brightness(.8);opacity:.6}' +
    '#vgb .tabs{gap:3px}' +
    '#vgb .tabs button{min-height:34px;margin:0;padding:0 8px;border:10px solid transparent;border-image:url(assets/ui/bag/btn_dark.webp) 36 fill / 10px stretch;border-radius:0;background:none;box-shadow:none;color:#a9bfb9;font-size:11.5px}' +
    '#vgb .tabs button.on,#vgb .tabs button.pet-sw.on{margin:4px;border:10px solid transparent;border-image:url(assets/ui/bag/btn_on.webp) 50 fill / 14px / 4px stretch;background:none;box-shadow:none;color:#fff}' +
    '#vgb .tabs button.pet-sw{border-color:transparent;color:#f1d58d;background:none}' +
    '#vgb .tabs button.pet-sw:not(.on){border-image:url(assets/ui/bag/btn.webp) 36 fill / 10px stretch}' +
    '#vgb .eq-clr{min-height:34px;border:10px solid transparent;border-image:url(assets/ui/bag/btn.webp) 36 fill / 10px stretch;border-radius:0;background:none;color:#ffc8bb;padding:0 6px}' +
    '#vgb .eq-clr.eq-ext{border:1px solid #98794b;border-image:none;border-radius:7px;background:linear-gradient(180deg,#1d3440,#122630);color:#e4c27b;padding:0 8px;min-height:30px}' +
    '#vgb .eq-toggle{border:10px solid transparent;border-image:url(assets/ui/bag/btn_dark.webp) 36 fill / 10px stretch;border-radius:0;background:none;color:#b7e8da}' +
    '#vgb .flt select,#vgb .flt input{border-radius:2px;border:1px solid #6d5b37;background:#0c1517;color:#e9e2cc;box-shadow:inset 0 0 0 1px #000a}' +
    '#vgb .chip{border-radius:3px;background:#1a3a33;border-color:#6bd6b4;color:#d9fff2}' +
    '#vgb .diff-tbl,#vgb .sk-box{border-radius:2px}' +
    '@media (min-width:768px) and (max-height:480px){' +
    '#vgb{padding:0}' +
    '#vgb .bx{--k:.2;width:100%;height:100%}' +
    '#vgb .hd-t{width:min(260px,34vw)}#vgb .hd-t b{font-size:11px}#vgb .hd-t small{display:none}' +
    '#vgb .pill{height:20px;font-size:10px;padding:0 7px}' +
    '#vgb .x{width:24px;height:24px;border-width:7px;border-image-width:7px}' +
    '#vgb .main{padding:4px 2px 2px;grid-template-columns:minmax(300px,44%) 20px minmax(0,1fr)}' +
    '#vgb .dv i{width:18px}#vgb .dv .dv-a{height:19px}#vgb .dv .dv-m{height:56px}#vgb .dv .dv-b{height:12px}' +
    '#vgb .col-eq,#vgb .bag-pn,#vgb .insp-w{border-radius:1px}' +
    '#vgb .col-eq::after,#vgb .bag-pn::after{border-width:20px;border-image-width:20px}' +
    '#vgb .insp-w::after{border-width:18px;border-image-width:18px}' +
    '#vgb .col-eq{padding:9px 9px 7px}#vgb .bag-pn{padding:9px 9px 3px}#vgb .insp-w{padding:9px 9px 7px}' +
    '#vgb .eq-bar,#vgb .bag-top{padding:2px 12px 4px;gap:4px}' +
    '#vgb .eq-stats{margin-top:1px;font-size:9.5px}#vgb .eq-who > b{font-size:11px}' +
    '#vgb .eq-clr{min-height:26px;border-width:7px;border-image-width:7px;font-size:10px}' +
    '#vgb .stage-grid{min-height:0;grid-template-columns:minmax(112px,30%) 1fr minmax(112px,30%);padding:3px 2px}' +
    '#vgb .stage-mid{min-height:0}' +
    '#vgb .sl,#vgb .sl.on,#vgb .sl.em,#vgb .sl.lk,#vgb .sl.orph{min-height:32px;gap:5px;padding:1px 2px}' +
    '#vgb .sl-th{width:32px;height:32px;padding:4px}' +
    '#vgb .sl-tx small{display:none}#vgb .sl-tx b{font-size:9.5px}#vgb .sl-tx em{font-size:8.5px}' +
    '#vgb .comp-hd{margin:2px 0}#vgb .comp-row .sl{min-height:34px}' +
    '#vgb .tabs{flex-wrap:nowrap;gap:2px}' +
    '#vgb .tabs button,#vgb .tabs button.pet-sw{flex:1 1 0;min-width:0;min-height:24px;padding:0 2px;border-width:7px;border-image-width:7px;font-size:9.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
    '#vgb .tabs button.on,#vgb .tabs button.pet-sw.on{margin:3px;border-width:7px;border-image-width:10px;border-image-outset:3px}' +
    '#vgb .flt select,#vgb .flt input{height:24px;font-size:10.5px}' +
    '#vgb .bag-top{gap:4px}' +
    '#vgb .grid{grid-template-columns:repeat(auto-fill,minmax(48px,1fr));gap:5px}' +
    '#vgb .c{padding:6px}' +
    '#vgb .insp-w{max-height:40%}' +
    '#vgb .insp-th{width:40px;height:40px;font-size:20px}' +
    '#vgb .insp-top{grid-template-columns:42px 1fr;gap:8px}' +
    '#vgb .btn-act{min-height:32px;margin:4px;border-width:9px;border-image-width:13px;border-image-outset:4px;font-size:11px}' +
    '}' +
    '/* ---- gộp: khung mới cho thành phần của repo (Prime, bảng chi tiết nổi) ---- */' +
    '#vgb .c.prime,#vgb .c.prime:hover{background:url(assets/ui/bag/slot_red.webp) 0 0/100% 100% no-repeat;border:0;box-shadow:none;border-radius:0}' +
    '#vgb .sl.prime,#vgb .sl.prime.on{background:none;box-shadow:none}' +
    '#vgb .sl.prime .sl-th{background:url(assets/ui/bag/slot_red.webp) 0 0/100% 100% no-repeat;border:0}' +
    '#vgb .insp-top.prime .insp-th{background:#3a0c0a}' +
    '#vgb .ov-card{border:0;border-radius:2px;background:linear-gradient(160deg,#18262a,#0f181b);box-shadow:0 12px 40px #000c,inset 0 0 40px #0008;padding:0}' +
    '#vgb .ov-card::after{content:"";position:absolute;inset:0;pointer-events:none;z-index:5;border:solid transparent;border-width:26px;border-image:url(assets/ui/bag/panel_wide_ov.webp) 62 / 26px stretch}' +
    '#vgb .ov-card.prime{background:linear-gradient(160deg,#3d100d,#170706)}' +
    '#vgb .ov-body{padding:22px 24px 12px}' +
    '#vgb .ov-foot{padding:10px 22px calc(18px + env(safe-area-inset-bottom,0px));border-top:1px solid #4b4126;background:none}' +
    '#vgb .ov-card.prime .ov-foot{background:none;border-top-color:#7a2a24}' +
    '#vgb .ov-x{right:14px;top:14px;width:28px;height:28px;border:8px solid transparent;border-image:url(assets/ui/bag/btn_dark.webp) 36 fill / 8px stretch;border-radius:0;background:none;color:#e6d7ab;font-size:12px;padding:0;display:grid;place-items:center;z-index:7}' +
    '#vgb .ov-foot .btn-act{min-height:44px}' +
    '#vgb .main{grid-template-columns:minmax(0,1.6fr) 28px minmax(0,1fr)}' +
    /* Responsive Mobile (< 768px) */
    '@media(max-width:767px){' +
    '#vgb{padding:0}' +
    '#vgb .bx{width:100%;height:100%;border-radius:0;border:0}' +
    '#vgb .main{grid-template-columns:minmax(0,1fr);grid-template-rows:auto minmax(0,1fr);gap:6px;padding:6px;overflow-y:auto;overflow-x:hidden}' +
    '#vgb .col-eq{flex:none;overflow:visible}' +
    '#vgb .eq-toggle{display:inline-flex;align-items:center}' +
    '#vgb .col-eq.collapsed .eq-body{display:none}' +
    '#vgb .stage-grid{grid-template-columns:minmax(84px,29%) minmax(0,1fr) minmax(84px,29%);height:240px;min-height:0}' +
    '#vgb .col-bag{min-height:300px}' +
    '#vgb .insp{max-height:none}' +
    '#vgb .ov{padding:8px}#vgb .ov-body .insp-top{grid-template-columns:60px 1fr}#vgb .ov-body .insp-th{width:60px;height:60px;font-size:28px}' +
    '#vgb .diff-tbl{grid-template-columns:1fr}' +
    '#vgb .bx{--k:.24}' +
    '#vgb .hd{padding:0 calc(var(--bs) + 14px);gap:6px}' +
    '#vgb .hd-t{display:none}' +
    '#vgb .hd{grid-template-columns:1fr auto}' +
    '#vgb .pill{height:22px;padding:0 6px;font-size:10px;gap:3px}' +
    '#vgb .x{width:26px;height:26px}' +
    '#vgb .main{display:flex;flex-direction:column;gap:6px;overflow-y:auto;padding:6px 4px}#vgb .col-eq,#vgb .col-bag{flex:none}#vgb .col-bag{height:max(560px,86vh);height:max(560px,86dvh)}' +
    '#vgb .dv{display:none}' +
    '#vgb .col-bag{gap:6px}' +
    '#vgb .bag-pn{min-height:340px}' +
    '#vgb .insp-w{max-height:42%}' +
    '#vgb .stage-grid{grid-template-columns:minmax(64px,25%) 1fr minmax(64px,25%);gap:2px}' +
    '#vgb .sl,#vgb .sl.on,#vgb .sl.em,#vgb .sl.lk,#vgb .sl.orph{flex-direction:column;justify-content:center;text-align:center;gap:1px;min-height:56px;padding:1px}' +
    '#vgb .sl-th{width:40px;height:40px;padding:5px}' +
    '#vgb .sl-tx small,#vgb .sl-tx em{display:none}' +
    '#vgb .sl-tx b{font-size:8.5px;max-width:100%}' +
    '#vgb .col-eq{padding:12px 10px 9px}' +
    '#vgb .stage-grid{height:auto;min-height:320px}#vgb .slot-col{grid-template-rows:repeat(5,minmax(60px,1fr))}' +
    '#vgb .eq-body{flex:none;overflow:visible}' +
    '#vgb .eq-bar{flex-wrap:wrap;padding:4px 14px 8px}' +
    '#vgb .eq-who{flex:1 1 100%}' +
    '#vgb .eq-who > b{white-space:normal}' +
    '#vgb .bag-pn{min-height:420px}' +
    '}';

  function say(m) {
    if (!root) return;
    var t = root.querySelector('.tt');
    if (!t) {
      t = document.createElement('div');
      t.className = 'tt';
      root.querySelector('.bx').appendChild(t);
    }
    t.textContent = m;
    t.style.display = 'block';
    clearTimeout(tmr);
    tmr = setTimeout(function () { if (t) t.style.display = 'none'; }, 3600);
    try { X && X.toast && X.toast(m); } catch (e) {}
  }

  function iconHtml(it) {
    var d = it.d || {};
    var src = isImgSrc(d.img) ? d.img : (isImgSrc(d.layerImg) ? d.layerImg : '');
    if (src) return '<img alt="" draggable="false" src="' + esc(src) + '">';
    if (it.k === 'e') return SLM[d.slot] ? SLM[d.slot][2] : '⚙';
    if (it.k === 's' && g.VG.skillitem) return g.VG.skillitem.iconHtml ? g.VG.skillitem.iconHtml(d.skill) : esc(g.VG.skillitem.icon(d.skill));
    var kk = it.k === 'c' ? it.id : (it.k === 'i' ? d.type : d.branch);
    if (ITIMG[kk]) return '<img class="px" alt="" draggable="false" src="' + ITIMG[kk] + '">';
    return KIC[kk] || '📦';
  }

  function selItem(ST) {
    var s = S.sel;
    if (!s) return null;
    if (s.src === 'slot') return { slot: s.slot, empty: true };
    if (s.src === 'eq') {
      var id = ST.eq[s.slot];
      if (!id) return { slot: s.slot, empty: true };
      var it = BG.findItem(id);
      if (it && it.k === 'e') return { slot: s.slot, eqd: true, it: { id: id, k: it.k, d: it.d, q: 1, r: it.r } };
      return {
        slot: s.slot,
        eqd: true,
        orphan: true,
        it: { id: id, k: 'x', d: { id: id, name: '(Dữ liệu không tồn tại)', desc: 'ID "' + id + '" không có trong database hiện tại.' }, q: 1, r: 1 }
      };
    }
    if (s.src === 'pick') return { pick: { eq: s.eq, i: s.i } };
    if (s.src === 'pickeq') return { pickeq: { id: s.id } };
    if (s.src === 'sock') {
      var rs = BG.findItem(s.id), arr = ST.sock && ST.sock[s.eq];
      if (!rs || rs.k !== 's' || !arr || arr[s.i] !== s.id) return null;
      return { it: { id: s.id, k: 's', d: rs.d, q: 1, r: rs.r }, src: 'sock', sock: { eq: s.eq, i: s.i } };
    }
    var map = s.src === 'pet' ? ST.petBag : ST.inv;
    var q = LEG[s.id] && s.src === 'bag' ? num(ST.items[s.id]) : num(map[s.id]);
    if (q <= 0) return null;
    var resolved = BG.findItem(s.id);
    if (resolved && (resolved.k === 'e' || resolved.k === 'i' || resolved.k === 'm' || resolved.k === 'c' || resolved.k === 's')) {
      return { it: { id: s.id, k: resolved.k, d: resolved.d, q: q, r: resolved.r }, src: s.src };
    }
    return {
      it: { id: s.id, k: 'x', d: { id: s.id, name: 'Vật phẩm không rõ', desc: 'Không có trong database hiện tại (ID ' + s.id + ').' }, q: q, r: 1 },
      src: s.src
    };
  }

  function currentMechaName(ST) {
    return (ST.char && ST.char.name) ? ST.char.name : 'Vân Giáp';
  }

  function connectorSvgHtml(ST) {
    var eq = ST.eq || {};
    var lines = [];
    var addLine = function (slot) {
      var id = eq[slot];
      var locked = NEEDBP[slot] && !eq.backpack;
      var it = id && !locked ? BG.findItem(id) : null;
      var col = it ? RC[it.r] : (locked ? '#3e4f5c' : '#2f7f96');
      var selOn = S.sel && S.sel.slot === slot && S.sel.src !== 'bag' && S.sel.src !== 'pet';
      if (selOn) col = '#3fe3f7';
      var op = it || selOn ? '0.9' : '0.6';
      lines.push('<polyline data-ls="' + slot + '" points="0,0 0,0 0,0" fill="none" stroke="' + col + '" stroke-width="' + (selOn ? '1.7' : '1.1') + '" stroke-opacity="' + op + '" stroke-linejoin="round"/>');
      lines.push('<circle data-ls="' + slot + '" cx="0" cy="0" r="' + (selOn ? '3.6' : '2.6') + '" fill="' + col + '" fill-opacity="' + (it || selOn ? '1' : '0.7') + '"/>');
    };
    LEFT.forEach(addLine);
    RIGHT.forEach(addLine);
    return '<svg class="vgb-lines" viewBox="0 0 100 100" aria-hidden="true">' + lines.join('') + '</svg>';
  }

  /* Biểu tượng nét (blueprint) cho ô trống */
  var GLY = {
    head: 'M6 15V10a6 6 0 0 1 12 0v5l-2 3h-2l-1-2h-4l-1 2H8z M9 11h6',
    body: 'M4 5l5-2h6l5 2v6l-3 2v7H7v-7l-3-2z M12 3v9 M8 13h8',
    shoulder: 'M3 15c0-6 4-9 10-9l6 2-2 9H7z M12 11m-2 0a2 2 0 1 0 4 0a2 2 0 1 0-4 0',
    arm: 'M8 3h7l2 7-2 11H9L7 10z M8 12h8',
    glove: 'M8 21v-5l-3-4 2-1 2 2V5h2v7V4h2v8V5h2v8V8h2v8l-2 5z',
    leg: 'M8 3h8l1 7-1 11h-4l-.5-8L10 21H7l1-11z M12 3v7',
    boot: 'M8 3h5v9l6 4v4H6l1-5z M8 17h10',
    weapon: 'M12 2l2.5 3v11h-5V5z M7 16h10 M12 16v6',
    backpack: 'M7 8a5 5 0 0 1 10 0v13H7z M9 13h6 M10 8h4',
    wing: 'M3 4c7 0 13 3 17 10-5-1-9-1-12 3 1-5-1-9-5-13z',
    pet: 'M7 11a2 2 0 1 0 0-4a2 2 0 0 0 0 4z M17 11a2 2 0 1 0 0-4a2 2 0 0 0 0 4z M12 20c-4 0-6-2-5-4s3-3 5-3 4 1 5 3-1 4-5 4z',
    drone: 'M12 9l5 4-5 4-5-4z M3 7h7 M14 7h7 M12 6v3 M12 17v3'
  };
  function slotGlyph(slot) {
    var d = GLY[slot];
    if (!d) return SLM[slot] ? SLM[slot][2] : '⚙';
    return '<svg class="gly" viewBox="0 0 24 24" aria-hidden="true"><path d="' + d + '"/></svg>';
  }

  function slotButtonHtml(ST, s) {
    var eq = ST.eq || {}, id = eq[s], locked = NEEDBP[s] && !eq.backpack;
    var selected = S.sel && S.sel.slot === s && S.sel.src !== 'bag' && S.sel.src !== 'pet';
    var nameSlot = SLM[s] ? SLM[s][1] : s;
    var icSlot = SLM[s] ? SLM[s][2] : '⚙';

    if (locked && !id) {
      return '<button type="button" class="sl lk' + (selected ? ' on' : '') + '" data-b="slot" data-v="' + s + '">' +
        '<div class="sl-th">' + slotGlyph(s) + '</div><div class="sl-tx"><small>' + esc(nameSlot) + '</small><b>[ 🔒 ] Cần Backpack</b></div></button>';
    }
    if (!id) {
      return '<button type="button" class="sl em' + (selected ? ' on' : '') + '" data-b="slot" data-v="' + s + '">' +
        '<div class="sl-th">' + slotGlyph(s) + '</div><div class="sl-tx"><small>' + esc(nameSlot) + '</small><b>[ + ] ' + esc(nameSlot) + '</b></div></button>';
    }
    var it = BG.findItem(id);
    if (!it || it.k !== 'e') {
      return '<button type="button" class="sl orph' + (selected ? ' on' : '') + '" data-b="slot" data-v="' + s + '">' +
        '<div class="sl-th">⚠</div><div class="sl-tx"><small>' + esc(nameSlot) + '</small><b>(Dữ liệu không tồn tại)</b><em>' + esc(id) + '</em></div></button>';
    }
    var r = it.r, rc = rcol(it.d, r);
    return '<button type="button" class="sl' + (selected ? ' on' : '') + (isPrime(it.d) ? ' prime' : '') + '" style="--rc:' + rc + '" data-b="slot" data-v="' + s + '" data-drag="1">' +
      '<div class="sl-th">' + iconHtml(it) + '</div>' +
      '<div class="sl-tx"><small>' + esc(nameSlot) + (locked ? ' (Khóa)' : '') + '</small><b>' + esc(it.d.name) + '</b><em>' + esc(isPrime(it.d) ? 'PRIME' : RN[r]) + '</em></div></button>';
  }

  function filteredBagEntries(ST) {
    var pet = S.sub === 'pet';
    var ent = pet ? entries(ST, ST.petBag, false) : entries(ST, ST.inv, true);
    if (!pet) {
      if (S.bagTab === 'equip') ent = ent.filter(function (x) { return x.k === 'e' && x.d.slot !== 'pet' && x.d.slot !== 'drone'; });
      else if (S.bagTab === 'consumable') ent = ent.filter(function (x) { return x.k === 'i' || x.k === 'c'; });
      else if (S.bagTab === 'material') ent = ent.filter(function (x) { return x.k === 'm'; });
      else if (S.bagTab === 'skill') ent = ent.filter(function (x) { return x.k === 's'; });
      else if (S.bagTab === 'companion') ent = ent.filter(function (x) { return x.k === 'e' && (x.d.slot === 'pet' || x.d.slot === 'drone'); });
    }
    if (S.fRar) ent = ent.filter(function (x) { return x.r === S.fRar; });
    if (S.fSlot && !pet) ent = ent.filter(function (x) { return x.k === 'e' && x.d.slot === S.fSlot; });
    if (S.search) {
      var q = fold(S.search.trim());
      if (q) ent = ent.filter(function (x) { return fold(x.d.name).indexOf(q) >= 0 || fold(x.id).indexOf(q) >= 0; });
    }
    return sortList(ent, S.sort);
  }

  function gridHtml(ST) {
    var pet = S.sub === 'pet';
    var ent = filteredBagEntries(ST);
    var cap = pet ? BG.PETCAP : BG.CAP;
    var eqMap = equippedSetMap(ST);
    var filt = S.fRar || (S.fSlot && !pet) || (S.search && S.search.trim()) || (!pet && S.bagTab !== 'all');

    var cells = ent.map(function (x) {
      var on = S.sel && S.sel.id === x.id && S.sel.src === (pet ? 'pet' : 'bag');
      var isEqd = !pet && !!eqMap[x.id];
      return '<button type="button" class="c' + (on ? ' on' : '') + (isPrime(x.d) ? ' prime' : '') + '" style="--rc:' + rcol(x.d, x.r) + '" data-b="sel" data-src="' + (pet ? 'pet' : 'bag') + '" data-id="' + esc(x.id) + '" data-k="' + x.k + '"' + (x.k === 'e' && x.d.slot ? ' data-slot="' + esc(x.d.slot) + '"' : '') + ' aria-label="' + esc(x.d.name) + '">' +
        (isEqd ? '<span class="eq-tag">ĐANG MẶC</span>' : '') +
        iconHtml(x) +
        '<span class="qty">×' + fmt(x.q) + '</span></button>';
    });
    if (!filt) {
      var emptyMax = Math.min(cap, Math.max(30, ent.length + 6));
      for (var i = ent.length; i < emptyMax; i++) cells.push('<i class="c e"></i>');
    }
    if (!ent.length && filt) return '<div class="nil">Không có vật phẩm phù hợp bộ lọc.</div>';
    if (!ent.length && !filt) return '<div class="nil">Túi trống. Vật phẩm sẽ xuất hiện khi bạn nhận được.</div>';
    return '<div class="grid">' + cells.join('') + '</div>';
  }

  function diffSpan(val, curVal, unit) {
    var df = val - curVal;
    if (df > 0) return '<span class="up">(+' + fmt(df) + (unit || '') + ' ↗)</span>';
    if (df < 0) return '<span class="dn">(' + fmt(df) + (unit || '') + ' ↘)</span>';
    return '<span class="eq0">(0)</span>';
  }

  /* ===== Socket Skill: giao diện + hành động ===== */
  function sockHtml(ST, d) {
    var SKI = g.VG.skillitem; if (!SKI || !SKI.ready || !d || !d.id) return '';
    SKI.injectCSS();
    var so = SKI.socketsOf(ST, d), h = '<div class="sk-sock"><div class="sk-sock-h">Socket Skill · ' + esc(so.tier.name) + ' (' + so.open + '/' + so.max + ')</div><div class="sk-sock-g">';
    so.list.forEach(function (x, i) {
      if (x === 'locked') h += '<div class="ss lk" title="Chưa mở">🔒</div>';
      else if (!x) h += '<button type="button" class="ss em" data-b="skpick" data-eq="' + esc(d.id) + '" data-i="' + i + '" aria-label="Socket trống ' + (i + 1) + '">＋</button>';
      else {
        var ins = SKI.inst(ST, x), df = ins && SKI.def(ins.sid);
        h += '<button type="button" class="ss on" style="--bc:' + SKI.color(df) + '" data-b="sksock" data-eq="' + esc(d.id) + '" data-i="' + i + '" data-id="' + esc(x) + '" aria-label="' + esc(df ? df.name : 'Skill') + '">' + SKI.iconHtml(df) + '<i>' + (ins ? ins.lv : 1) + '</i></button>';
      }
    });
    return h + '</div>' + (so.tier.auto ? '<div class="sk-note">Trang bị chưa gán bậc Giai: tạm tính ' + esc(so.tier.name) + ' (' + so.max + ' Socket). Gán bậc trong admin.html.</div>' : '') + '</div>';
  }
  function skPickHtml(ST, sel, modal) {
    var SKI = g.VG.skillitem, rows = '', title = '', rc = '#c9a24a';
    if (sel.pick) {
      var ed = BG.findItem(sel.pick.eq); ed = ed && ed.d; title = 'Chọn Skill khảm vào ' + (ed ? ed.name : '') + ' · Socket ' + (sel.pick.i + 1);
      Object.keys(ST.inv).forEach(function (id) {
        if (!SKI.isInst(id) || num(ST.inv[id]) < 1) return; var ins = SKI.inst(ST, id), df = ins && SKI.def(ins.sid); if (!df || !ed) return;
        var c = SKI.compat(df, ed); if (!c.ok) return;
        rows += '<button type="button" class="sk-row" data-b="skput" data-eq="' + esc(sel.pick.eq) + '" data-id="' + esc(id) + '" data-i="' + sel.pick.i + '"><span class="sk-ri" style="--bc:' + SKI.color(df) + '">' + SKI.iconHtml(df) + '</span><span><b>' + esc(df.name) + '</b> · Lv ' + ins.lv + '<small>' + esc(SKI.typeText(df)) + '</small></span></button>';
      });
      if (!rows) rows = '<div class="nil">Không có Skill nào trong túi phù hợp với trang bị này.</div>';
    } else {
      var it = BG.findItem(sel.pickeq.id), df2 = it && it.d.skill; title = 'Chọn trang bị để khảm ' + (df2 ? df2.name : '');
      var seen = {}, ids = Object.keys(ST.eq || {}).map(function (k) { return ST.eq[k]; }).concat(Object.keys(ST.inv));
      ids.forEach(function (eid) {
        if (seen[eid]) return; seen[eid] = 1; var e = BG.findItem(eid); if (!e || e.k !== 'e' || !df2) return;
        if (!SKI.ownsEquip(ST, eid) || !SKI.compat(df2, e.d).ok) return;
        var so = SKI.socketsOf(ST, e.d), free = so.list.filter(function (x) { return x === null; }).length, worn = ST.eq[e.d.slot] === eid;
        rows += '<button type="button" class="sk-row"' + (free ? ' data-b="skput" data-eq="' + esc(eid) + '" data-id="' + esc(sel.pickeq.id) + '"' : ' disabled') + '><span class="sk-ri">' + iconHtml(e) + '</span><span><b>' + esc(e.d.name) + '</b>' + (worn ? ' · đang mặc' : '') + '<small>' + esc(so.tier.name) + ' · Socket trống ' + free + '/' + so.open + '</small></span></button>';
      });
      if (!rows) rows = '<div class="nil">Chưa có trang bị nào phù hợp với skill này (kiểm tra vị trí / loại vũ khí).</div>';
    }
    var body = '<div class="sk-pick"><h4>' + esc(title) + '</h4>' + rows + '</div>', foot = '<button type="button" class="btn-act" data-b="ovclose">HỦY</button>';
    return modal ? { body: body, foot: foot, rc: rc, prime: false } : body;
  }
  function skAfter(r, ST, nextSel) {
    say(r.msg);
    if (r.ok) { if (nextSel !== undefined) S.sel = nextSel; if (LIB) sync(ST); done(); } else render();
  }
  function selForEq(ST, eqId) { var e = BG.findItem(eqId); if (!e || e.k !== 'e') return null; return ST.eq[e.d.slot] === eqId ? { src: 'eq', slot: e.d.slot } : { src: 'bag', id: eqId }; }
  function doSkPut(eqId, iid, idx) {
    var ST = BG.init(X.get()), SKI = g.VG.skillitem; if (!SKI) return;
    skAfter(SKI.install(ST, eqId, iid, idx != null && idx !== '' ? +idx : undefined), ST, selForEq(ST, eqId));
  }
  function doSkRm(eqId, idx) {
    var ST = BG.init(X.get()), SKI = g.VG.skillitem; if (!SKI) return;
    skAfter(SKI.uninstall(ST, eqId, +idx, BG), ST, selForEq(ST, eqId));
  }
  function doSkUp(iid) {
    var ST = BG.init(X.get()), SKI = g.VG.skillitem; if (!SKI) return;
    skAfter(SKI.upgrade(ST, iid), ST);
  }

  function inspectorHtml(ST, modal) {
    var sel = selItem(ST);
    if (!sel) {
      return '<div class="insp-empty">Chọn một ô trang bị bên trái hoặc vật phẩm trong túi để xem chi tiết &amp; so sánh chỉ số.</div>';
    }
    if ((sel.pick || sel.pickeq) && g.VG.skillitem) return skPickHtml(ST, sel, modal);
    if (sel.empty) {
      var sd = SLM[sel.slot] || [sel.slot, sel.slot, '⚙'];
      var needBp = NEEDBP[sel.slot] && !ST.eq.backpack;
      return '<div class="insp-top"><div class="insp-th">' + (needBp ? '🔒' : sd[2]) + '</div><div>' +
        '<div class="insp-title"><h4>Ô ' + esc(sd[1]) + (needBp ? ' (Bị khóa)' : ' (Trống)') + '</h4>' +
        '<div class="insp-sub">' + (needBp ? 'Cần trang bị Ba lô (Backpack) trước khi lắp vào vị trí này.' : 'Chọn trang bị phù hợp ở danh sách phía trên để mặc vào ô này.') + '</div></div></div></div>';
    }

    var it = sel.it, d = it.d || {}, rc = sel.orphan ? '#d65545' : rcol(d, it.r);
    if (sel.orphan) {
      return '<div class="insp-top" style="--rc:' + rc + '"><div class="insp-th">⚠</div><div>' +
        '<div class="insp-title"><h4>(Dữ liệu không tồn tại)</h4>' +
        '<div class="insp-sub">Vị trí: ' + esc(SLM[sel.slot] ? SLM[sel.slot][1] : sel.slot) + ' · ID: ' + esc(it.id) + '</div></div>' +
        '<p class="insp-desc">Trang bị này không còn trong database hiện tại. Bấm Gỡ bỏ để làm sạch ô trang bị.</p>' +
        '<div class="insp-foot"><button type="button" class="btn-act rm" data-b="purge" data-v="' + esc(sel.slot) + '">GỠ BỎ</button></div></div></div>';
    }

    if (it.k === 's' && g.VG.skillitem && d.skill) {
      var SKI = g.VG.skillitem, skTip = SKI.tipHtml(d.skill, d.lv, { stats: SKI.statsOf(ST) }), skFoot = '', uc = SKI.upgradeCost(ST, it.id);
      if (sel.src === 'pet') skFoot = '<button type="button" class="btn-act" data-b="frompet">CHUYỂN VỀ TÚI</button>';
      else {
        var upLbl = !uc ? '' : uc.passive ? '<span class="sk-note">Nội tại: không nâng cấp</span>' : uc.max ? '<span class="sk-note">Đã đạt cấp tối đa</span>' :
          '<button type="button" class="btn-act s" data-b="skup" data-id="' + esc(it.id) + '">NÂNG CẤP · ' + uc.n + '× ' + esc(nm(uc.item)) + ' (có ' + num(ST.inv[uc.item]) + ')</button>';
        if (sel.src === 'sock') skFoot = '<button type="button" class="btn-act rm" data-b="skrm" data-eq="' + esc(sel.sock.eq) + '" data-i="' + sel.sock.i + '">THÁO KHẢM · ' + SKI.CFG.removeCost + '× ' + esc(nm(SKI.CFG.removeItem)) + ' (có ' + num(ST.inv[SKI.CFG.removeItem]) + ')</button>' + upLbl;
        else skFoot = '<button type="button" class="btn-act" data-b="skto" data-id="' + esc(it.id) + '">KHẢM VÀO TRANG BỊ</button>' + upLbl;
      }
      if (sel.src === 'sock') skTip = '<div class="sk-note" style="margin-bottom:6px">Đang khảm trên: ' + esc(nm(sel.sock.eq)) + ' · Socket ' + (sel.sock.i + 1) + '</div>' + skTip;
      return modal ? { body: skTip, foot: skFoot, rc: SKI.color(d.skill), prime: false } : skTip + '<div class="insp-foot">' + skFoot + '</div>';
    }
    var isE = it.k === 'e';
    var isPD = isE && (d.slot === 'pet' || d.slot === 'drone');
    var sub = '';
    if (isE) sub = (SLM[d.slot] ? SLM[d.slot][1] : d.slot) + ' · Bậc ' + it.r + ' - ' + RN[it.r] + (isPrime(d) ? ' · PRIME' : '') + (g.VG.skillitem ? ' · ' + g.VG.skillitem.tierText(d) : '');
    else if (it.k === 'i' || it.k === 'c') sub = 'Vật phẩm tiêu hao · Bậc ' + it.r + ' - ' + RN[it.r];
    else if (it.k === 'm') sub = 'Nguyên liệu (' + (BRANCH_NAMES[d.branch] || 'Khác') + ') · Bậc ' + it.r + ' - ' + RN[it.r];
    else sub = 'Vật phẩm · ID ' + it.id;

    var stars = isE ? '<div class="insp-stars">' + '★'.repeat(Math.max(0, it.r | 0)) + '☆'.repeat(Math.max(0, 5 - (it.r | 0))) + '</div>' : '';
    var bodyHtml = '';
    var footHtml = '';

    if (isE && !isPD) {
      var curId = ST.eq[d.slot];
      var curIt = !sel.eqd && curId ? BG.findItem(curId) : null;
      var cmpD = !sel.eqd ? (curIt ? curIt.d : {}) : null;
      var stats = [['hp', 'HP'], ['atk', 'Tấn công'], ['spd', 'Tốc độ'], ['shield', 'Lá chắn']];
      if (num(d.mastery) || (cmpD && num(cmpD.mastery))) stats.push(['mastery', 'Thuần thục']);
      if (num(d.move) || (cmpD && num(cmpD.move))) stats.push(['move', 'Di chuyển']);

      bodyHtml += '<div class="diff-tbl">' + stats.map(function (st) {
        var v = num(d[st[0]]);
        var valStr = (v > 0 ? '+' : '') + fmt(v);
        var df = cmpD ? ' ' + diffSpan(v, num(cmpD[st[0]])) : '';
        return '<div class="diff-row"><span>' + st[1] + '</span><span><b>' + valStr + '</b>' + df + '</span></div>';
      }).join('') + '</div>';

      if (VG.skill && Array.isArray(d.skills) && d.skills.length) {
        bodyHtml += '<div class="sk-list">' + d.skills.map(function (r) {
          var sk = VG.skill.norm(r), tp = VG.skill.TYPES[sk.type] || { n: 'Kỹ năng' };
          var modeLabel = VG.skill.act(sk) ? 'Chủ động' : 'Bị động';
          return '<div class="sk-box"><div>' + esc(sk.ic) + ' <b>' + esc(sk.name) + '</b><span class="sk-tp">' + esc(modeLabel + ' · ' + tp.n) + '</span></div>' +
            '<div>' + esc(VG.skill.effText(sk)) + ' · <span style="color:#9ec4d4">' + esc(VG.skill.costText(sk)) + '</span></div>' +
            (sk.desc ? '<div style="color:#8db2c3">' + esc(sk.desc) + '</div>' : '') + '</div>';
        }).join('') + '</div>';
      }

      bodyHtml += sockHtml(ST, d);
      if (sel.eqd) {
        footHtml = '<button type="button" class="btn-act rm" data-b="unequip" data-v="' + esc(sel.slot) + '">THÁO RA</button>';
      } else if (sel.src === 'pet') {
        footHtml = '<button type="button" class="btn-act" data-b="frompet">CHUYỂN VỀ TÚI</button>';
      } else {
        var lockedEquip = NEEDBP[d.slot] && !ST.eq.backpack;
        var gains = [];
        if (cmpD) {
          [['atk', 'ATK'], ['hp', 'HP'], ['spd', 'SPD'], ['shield', 'Lá chắn']].forEach(function (g) {
            var df = num(d[g[0]]) - num(cmpD[g[0]]);
            if (df > 0) gains.push('+' + fmt(df) + ' ' + g[1]);
          });
        }
        footHtml = (gains.length ? '<span class="gain-pill">' + esc(gains.slice(0, 2).join(' · ')) + '</span>' : '') +
          (curId === it.id ? '<span style="font-size:11px;color:#8ee9fa">Đang mặc 1 bản sao ở ô này</span>' : '') +
          '<button type="button" class="btn-act" data-b="equip"' + (lockedEquip ? ' disabled title="Cần mặc Ba lô trước"' : '') + '>' +
          (lockedEquip ? 'CẦN BA LÔ' : (curId ? 'HOÁN ĐỔI' : 'MẶC TRANG BỊ')) + '</button>';
      }
    } else if (isPD) {
      var pd = calcPdStats(d);
      var dtypeMap = { sentry: 'Sentry', repair: 'Repair', shield: 'Shield' };
      var skRef = d.skill ? BG.findItem(d.skill) : null;
      bodyHtml += '<div class="diff-tbl">' +
        '<div class="diff-row"><span>HP riêng</span><b>' + fmt(pd.v.hp) + (pd.add.hp ? ' <span class="up">(+' + fmt(pd.add.hp) + ')</span>' : '') + '</b></div>' +
        '<div class="diff-row"><span>Sát thương</span><b>' + fmt(pd.v.dmg) + (pd.add.dmg ? ' <span class="up">(+' + fmt(pd.add.dmg) + ')</span>' : '') + '</b></div>' +
        '<div class="diff-row"><span>MP/đòn</span><b>' + fmt(pd.v.mpAtk) + (pd.add.mpAtk ? ' <span class="up">(' + (pd.add.mpAtk > 0 ? '+' : '') + fmt(pd.add.mpAtk) + ')</span>' : '') + '</b></div>' +
        '<div class="diff-row"><span>Chính xác</span><b>' + fmt(pd.v.acc) + '%' + (pd.add.acc ? ' <span class="up">(+' + fmt(pd.add.acc) + ')</span>' : '') + '</b></div>' +
        (d.dtype ? '<div class="diff-row"><span>Loại</span><b>' + esc(dtypeMap[String(d.dtype).toLowerCase()] || d.dtype) + '</b></div>' : '') +
        (skRef ? '<div class="diff-row"><span>Skill riêng</span><b>' + esc(skRef.d.name) + '</b></div>' : '') +
        '</div>';
      if (Array.isArray(d.recipe) && d.recipe.length) {
        bodyHtml += '<div class="insp-desc"><b>Nguyên liệu đã gắn:</b> ' + d.recipe.map(function (x) {
          var m = BG.findItem(x.m);
          return esc((m ? m.d.name : x.m) + ' ×' + (num(x.q) || 1));
        }).join(', ') + '</div>';
      }
      if (VG.skill && Array.isArray(d.skills) && d.skills.length) {
        bodyHtml += '<div class="sk-list">' + d.skills.map(function (r) {
          var sk = VG.skill.norm(r), tp = VG.skill.TYPES[sk.type] || { n: 'Kỹ năng' };
          return '<div class="sk-box"><div>' + esc(sk.ic) + ' <b>' + esc(sk.name) + '</b><span class="sk-tp">' + esc(tp.n) + '</span></div><div>' + esc(VG.skill.effText(sk)) + '</div></div>';
        }).join('') + '</div>';
      }
      bodyHtml += sockHtml(ST, d);
      if (sel.eqd) {
        footHtml = '<button type="button" class="btn-act rm" data-b="unequip" data-v="' + esc(sel.slot) + '">THÁO RA</button>';
      } else if (sel.src === 'pet') {
        footHtml = '<button type="button" class="btn-act" data-b="frompet">CHUYỂN VỀ TÚI</button>';
      } else {
        var lockedPd = !ST.eq.backpack;
        footHtml = '<button type="button" class="btn-act" data-b="equip"' + (lockedPd ? ' disabled' : '') + '>' +
          (lockedPd ? 'CẦN BA LÔ ĐỂ MANG THEO' : (ST.eq[d.slot] ? 'HOÁN ĐỔI' : 'MANG THEO')) + '</button>';
      }
    } else if (it.k === 'c' || it.k === 'i') {
      var isBattleOnly = (it.k === 'c' && it.id === 'shcell') || (it.k === 'i' && d.type === 'shcell');
      var effLabel = { cell: 'Hồi Năng lượng', tonic: 'Làm mát (giảm nhiệt)', nano: 'Hồi HP (%)', shcell: 'Nạp Lá chắn' }[d.type] || d.type || 'Hồi phục';
      var pillTxt = it.k === 'i' && VG.pill && VG.pill.handles(d) ? VG.pill.label(d) : '';
      if (it.k === 'i') {
        bodyHtml += '<div class="diff-tbl"><div class="diff-row"><span>Tác dụng</span><b>' + esc(pillTxt || effLabel) + (!pillTxt && d.val ? ' +' + fmt(num(d.val)) + (d.type === 'nano' ? '%' : '') : '') + '</b></div></div>';
      }
      if (sel.src === 'pet') {
        footHtml = '<button type="button" class="btn-act" data-b="frompet">CHUYỂN VỀ TÚI</button>';
      } else {
        var stk = it.q || 1, qmax = Math.min(99, stk), dropOn = S.confirm === 'drop';
        S.qty = Math.max(1, Math.min(S.qty || 1, qmax));
        var qx = function (t) { return t + (S.qty > 1 ? ' ×' + S.qty : ''); };
        footHtml = (qmax > 1 ? '<div class="qb"><button type="button" data-b="qminus" aria-label="Giảm">−</button>' +
            '<input type="number" inputmode="numeric" min="1" max="' + qmax + '" value="' + S.qty + '" data-b="qty" placeholder="1-' + qmax + '" aria-label="Số lượng">' +
            '<button type="button" data-b="qplus" aria-label="Tăng">+</button><button type="button" class="qmax" data-b="qmax">MAX ' + qmax + '</button></div>' : '') +
          (isBattleOnly ? '<span style="font-size:11px;color:#e07a6a">Chỉ dùng khi chiến đấu</span>' : '') +
          '<button type="button" class="btn-act" data-b="use"' + (isBattleOnly || dropOn ? ' disabled' : '') + '>' + qx('SỬ DỤNG') + '</button>' +
          (dropOn ? '<button type="button" class="btn-act rm" data-b="dropgo">' + qx('XÁC NHẬN VỨT') + '</button><button type="button" class="btn-act" data-b="dropcancel">HUỶ</button>'
                  : '<button type="button" class="btn-act rm" data-b="drop">' + qx('VỨT BỎ') + '</button>');
      }
    } else if (it.k === 'm') {
      var buffs = [
        ['fxHp', 'HP'], ['fxMp', 'MP/đòn'], ['fxDmg', 'Sát thương'], ['fxAcc', 'Chính xác'], ['fxDur', 'Độ bền']
      ].filter(function (f) { return num(d[f[0]]) !== 0 || (d.fx && num(d.fx[f[0].slice(2).toLowerCase()]) !== 0); })
        .map(function (f) {
          var v = num(d[f[0]]) || (d.fx && num(d.fx[f[0].slice(2).toLowerCase()])) || 0;
          return f[1] + ' ' + (v > 0 ? '+' : '') + fmt(v);
        });
      bodyHtml += '<div class="diff-tbl">' +
        '<div class="diff-row"><span>Nhánh</span><b>' + esc(BRANCH_NAMES[d.branch] || d.branch || '—') + '</b></div>' +
        (d.realm != null && d.realm !== '' ? '<div class="diff-row"><span>Cảnh giới</span><b>' + esc(GM && GM.rankName ? GM.rankName(d.realm) : d.realm) + '</b></div>' : '') +
        (d.he && d.he !== '—' ? '<div class="diff-row"><span>Ngũ hành</span><b>' + esc(d.he) + '</b></div>' : '') +
        (buffs.length ? '<div class="diff-row"><span>Buff Pet/Drone</span><b class="up">' + esc(buffs.join(', ')) + '</b></div>' : '') +
        '</div>';
      if (sel.src === 'pet') footHtml = '<button type="button" class="btn-act" data-b="frompet">CHUYỂN VỀ TÚI</button>';
    } else if (sel.src === 'pet') {
      footHtml = '<button type="button" class="btn-act" data-b="frompet">CHUYỂN VỀ TÚI</button>';
    }

    var html = '<div class="insp-top' + (isPrime(d) ? ' prime' : '') + '" style="--rc:' + rc + '">' +
      '<div class="insp-th">' + iconHtml(it) + '</div>' +
      '<div><div class="insp-hd"><div class="insp-title"><h4>' + esc(d.name || it.id) + '</h4>' +
      '<div class="insp-sub">' + esc(sub) + (it.q > 1 ? ' · Đang có: ×' + fmt(it.q) : '') + '</div>' + stars + '</div></div>' +
      (d.desc ? '<p class="insp-desc">' + esc(d.desc) + '</p>' : '') +
      (/^ythu_/.test(String(it.id)) ? '<p class="insp-desc"><a href="bach-khoa-yeu-thu.html#' + esc(it.id) + '" style="color:var(--gold,#e4c27b)">Xem yêu thú nào rơi món này ›</a></p>' : '') +
      bodyHtml +
      (footHtml && !modal ? '<div class="insp-foot">' + footHtml + '</div>' : '') +
      '</div></div>';
    return modal ? { body: html, foot: footHtml, rc: rc, prime: isPrime(d) } : html;
  }

  function render() {
    if (!root) return;
    var ST = BG.init(X.get()), p = ST.p, e = BG.eff(ST), stones = ST.stones || {};
    var bodyEl = root.querySelector('.eq-body'), eqScroll = bodyEl ? bodyEl.scrollTop : 0;
    var gridEl = root.querySelector('.grid-wrap'), gridScroll = gridEl ? gridEl.scrollTop : 0;
    var petUsed = cnt(ST.petBag), petMode = S.sub === 'pet';

    var h = '<div class="bx">' +
      '<header class="hd"><div class="hd-t"><b>TRANG BỊ &amp; TÚI ĐỒ</b><small>MECHA MODULAR BUILDER</small></div><button type="button" class="x" data-b="close" aria-label="Đóng">✕</button></header>';

    h += '<div class="main">';
    /* Left Column: Equipment + Modular Mecha Stage */
    h += '<section class="col-eq' + (S.eqCollapsed ? ' collapsed' : '') + '">' +
      '<div class="eq-bar"><div class="eq-who"><b>⚙ ' + esc(currentMechaName(ST)) + '</b>' +
      '<div class="eq-stats">' +
      '<span>HP: <b>' + fmt(e.max) + '</b>' + (num(e.b.max) ? '<i>+' + fmt(e.b.max) + '</i>' : '') + '</span>' +
      '<span>ATK: <b>' + fmt(e.atk) + '</b>' + (num(e.b.atk) ? '<i>+' + fmt(e.b.atk) + '</i>' : '') + '</span>' +
      '<span>SPD: <b>' + fmt(e.spd) + '</b>' + (num(e.b.spd) ? '<i>+' + fmt(e.b.spd) + '</i>' : '') + '</span>' +
      '<span>LÁ CHẮN: <b>' + fmt(e.sh) + '</b>' + (p.gear && num(e.b.sh) ? '<i>+' + fmt(e.b.sh) + '</i>' : '') + '</span>' +
      '<span>NĂNG LƯỢNG: <b>' + fmt(p.en) + '/' + fmt(p.enMax) + '</b></span>' +
      '</div></div>' +
      '<div class="eq-act"><button type="button" class="eq-clr eq-ext" data-b="ext" data-v="prime" title="Trang bị 10 Prime Mecha">🛡 Prime Hangar</button>' +
      '<button type="button" class="eq-clr eq-ext" data-b="ext" data-v="skillforge" title="Luyện Skill Item từ bản vẽ">⚒ Luyện Kỹ Đài</button>' +
      '<button type="button" class="eq-clr" data-b="unequipall" title="Tháo toàn bộ trang bị về túi"' +
      (Object.keys(ST.eq).some(function (k) { return !!ST.eq[k]; }) ? '' : ' disabled') + '>⟲ GỠ TẤT CẢ</button>' +
      '<button type="button" class="eq-toggle" data-b="toggleeq">' + (S.eqCollapsed ? 'Mở rộng Trang bị ▾' : 'Thu gọn ▴') + '</button></div></div>';

    h += '<div class="eq-body">' +
      '<div class="stage-grid">' +
      connectorSvgHtml(ST) +
      '<div class="slot-col">' + LEFT.map(function (s) { return slotButtonHtml(ST, s); }).join('') + '</div>' +
      '<div class="stage-mid" id="vgb-stage"></div>' +
      '<div class="slot-col">' + RIGHT.map(function (s) { return slotButtonHtml(ST, s); }).join('') + '</div>' +
      '</div>' +
      '<div class="comp-hd">ĐỒNG HÀNH</div>' +
      '<div class="comp-row">' + COMP.map(function (s) { return slotButtonHtml(ST, s); }).join('') + '</div>' +
      '</div></section>';

    /* Right Column: Bag + Inspector */
    h += '<div class="dv" aria-hidden="true"><i class="dv-a"></i><i class="dv-l"></i><i class="dv-m"></i><i class="dv-l"></i><i class="dv-b"></i></div>';
    h += '<section class="col-bag">' +
      '<div class="bag-pn"><div class="bag-top">';
    if (VG.wallet) h += VG.wallet.stripHtml(ST);
    if (!LIB) {
      h += '<div class="ban">' + (libP ? 'Đang đọc database/mecha-studio.json…' : 'Không đọc được database/mecha-studio.json. Dữ liệu trong túi vẫn được giữ nguyên.') + '</div>';
    }
    var tabs = [
      ['all', 'Tất cả'], ['equip', 'Trang bị'], ['consumable', 'Tiêu hao'],
      ['material', 'Nguyên liệu'], ['skill', 'Skill'], ['companion', 'Pet & Drone']
    ];
    h += '<div class="tabs">' +
      tabs.map(function (t) {
        return '<button type="button" data-b="btab" data-v="' + t[0] + '" class="' + (!petMode && S.bagTab === t[0] ? 'on' : '') + '">' + t[1] + '</button>';
      }).join('') +
      '<button type="button" data-b="petbag" class="pet-sw' + (petMode ? ' on' : '') + '">🐾 Túi Pet ' + petUsed + '/' + BG.PETCAP + '</button>' +
      '</div>';

    h += '<div class="flt">' +
      '<select data-b="frar" aria-label="Phẩm chất"><option value="0">Phẩm chất: Tất cả</option>' +
      [1, 2, 3, 4, 5, 6].map(function (i) { return '<option value="' + i + '"' + (S.fRar === i ? ' selected' : '') + '>' + RN[i] + '</option>'; }).join('') +
      '</select>' +
      '<select data-b="sort" aria-label="Sắp xếp">' +
      [['def', 'Sắp xếp: Mặc định'], ['rar', 'Theo phẩm chất'], ['name', 'Theo tên'], ['type', 'Theo loại'], ['qty', 'Theo số lượng']].map(function (o) {
        return '<option value="' + o[0] + '"' + (S.sort === o[0] ? ' selected' : '') + '>' + o[1] + '</option>';
      }).join('') +
      '</select>' +
      '<input type="search" data-b="search" placeholder="Tìm kiếm vật phẩm..." value="' + esc(S.search || '') + '" aria-label="Tìm kiếm vật phẩm">' +
      '</div>';

    h += '<div class="chip-row" id="vgb-chips">' +
      (S.fSlot && !petMode ? '<button type="button" class="chip" data-b="clrslot">Đang lọc: ' + esc(SLM[S.fSlot][1]) + ' ✕</button>' : '') +
      '<span class="bagcnt">Túi đồ: ' + BG.used(ST) + '/' + BG.CAP + ' ô</span></div></div>';

    h += '<div class="grid-wrap" id="vgb-grid-wrap">' + gridHtml(ST) + '</div></div>';
    var selM = selItem(ST), useModal = !!(selM && !selM.empty), mi = useModal ? inspectorHtml(ST, true) : null;
    if (!useModal && selM) h += '<div class="insp-w"><div class="insp" id="vgb-insp">' + inspectorHtml(ST) + '</div></div>';
    h += '</section></div>';
    if (useModal) {
      var mb = typeof mi === 'string' ? mi : mi.body, mf = typeof mi === 'string' ? '' : mi.foot, mrc = typeof mi === 'string' ? '#d65545' : mi.rc;
      h += '<div class="ov" data-b="ovbg"><div class="ov-card' + (mi && mi.prime ? ' prime' : '') + '" id="vgb-insp" style="--rc:' + mrc + '" role="dialog" aria-modal="true">' +
        '<button type="button" class="ov-x" data-b="ovclose" aria-label="Đóng chi tiết">✕</button>' +
        '<div class="ov-body">' + mb + '</div>' + (mf ? '<div class="ov-foot">' + mf + '</div>' : '') + '</div></div>';
    }
    h += '</div>';

    root.innerHTML = h;
    renderModularMecha(root.querySelector('#vgb-stage'), ST, LIB, { flashSlot: S.flashSlot, holo: true });

    var nb = root.querySelector('.eq-body');
    if (nb) nb.scrollTop = eqScroll;
    var ng = root.querySelector('.grid-wrap');
    if (ng) ng.scrollTop = gridScroll;
  }

  function renderGridOnly() {
    if (!root) return;
    var ST = BG.init(X.get());
    var gw = root.querySelector('#vgb-grid-wrap');
    if (gw) gw.innerHTML = gridHtml(ST);
    var ch = root.querySelector('#vgb-chips');
    if (ch) ch.innerHTML = (S.fSlot && S.sub !== 'pet' ? '<button type="button" class="chip" data-b="clrslot">Đang lọc: ' + esc(SLM[S.fSlot][1]) + ' ✕</button>' : '') + '<span class="bagcnt">Túi đồ: ' + BG.used(ST) + '/' + BG.CAP + ' ô</span>';
  }

  function sync(ST) {
    if (LIB) ST.eqB = BG.calc(ST);
    var e = BG.eff(ST);
    if (ST.p.hp > e.max) ST.p.hp = e.max;
  }

  function triggerFlash(slot) {
    S.flashSlot = slot || '';
    clearTimeout(flashTmr);
    if (slot) flashTmr = setTimeout(function () { if (S) S.flashSlot = ''; }, 700);
  }

  function done() {
    X.persist();
    try { X.after && X.after(); } catch (e) {}
    render();
  }

  function doEquip(idArg) {
    var ST = BG.init(X.get()), id = idArg || (S.sel && S.sel.id);
    var it = BG.findItem(id);
    if (!it || it.k !== 'e' || !SLM[it.d.slot]) return say('Trang bị này chưa có vị trí hợp lệ trong database.');
    var s = it.d.slot;
    if (NEEDBP[s] && !ST.eq.backpack) return say('Cần mặc Ba lô (Backpack) trước khi gắn ' + SLM[s][1] + '.');
    if (!idArg && S.sel && S.sel.src === 'pet') return;
    if (num(ST.inv[id]) < 1) return;

    var old = ST.eq[s];
    ST.inv[id] = num(ST.inv[id]) - 1;
    if (ST.inv[id] <= 0) delete ST.inv[id];

    if (old) {
      var r = BG.add(ST, old, 1, { noPet: true });
      if (!r.ok) {
        ST.inv[id] = num(ST.inv[id]) + 1;
        return say('Túi đầy, không thể hoán đổi: ' + r.msg);
      }
    }
    ST.eq[s] = id;
    sync(ST);
    S.sel = null;
    S.fSlot = '';
    triggerFlash(s);
    say((old ? 'Đã hoán đổi: ' : 'Đã mặc: ') + it.d.name);
    done();
  }

  function doUnequip(s) {
    var ST = BG.init(X.get()), id = ST.eq[s];
    if (!id) return;

    /* Edge Case 1: Túi đầy khi tháo đồ */
    if (BG.used(ST) >= BG.CAP) {
      return say('Túi đã đầy, không thể tháo trang bị.');
    }

    /* Edge Case 3: Tháo backpack kéo theo tháo wing/pet/drone */
    if (s === 'backpack') {
      var deps = ['wing', 'pet', 'drone'].filter(function (k) { return !!ST.eq[k]; });
      if (deps.length) {
        if (ST.eq.pet && cnt(ST.petBag) > 0) {
          return say('Túi Pet còn vật phẩm: hãy chuyển về túi chính trước khi tháo Ba lô / Pet.');
        }
        var need = deps.length + 1;
        var free = bagFree(ST);
        if (free < need) {
          return say('Không đủ chỗ trong túi! Cần ' + need + ' ô trống để tháo Ba lô và ' + deps.length + ' trang bị phụ thuộc (còn ' + free + ' ô trống).');
        }
        var snapInv = Object.assign({}, ST.inv);
        var snapEq = Object.assign({}, ST.eq);
        var toRemove = ['backpack'].concat(deps);
        for (var i = 0; i < toRemove.length; i++) {
          var sl = toRemove[i], rmId = ST.eq[sl];
          var r = BG.add(ST, rmId, 1, { noPet: true });
          if (!r.ok) {
            ST.inv = snapInv;
            ST.eq = snapEq;
            return say('Không thể tháo: ' + r.msg);
          }
          delete ST.eq[sl];
        }
        sync(ST);
        S.sel = { src: 'slot', slot: s };
        triggerFlash(s);
        say('Đã tháo Ba lô cùng ' + deps.length + ' trang bị phụ thuộc về túi.');
        return done();
      }
    }

    if (s === 'pet' && cnt(ST.petBag) > 0) {
      return say('Túi Pet còn vật phẩm: hãy chuyển về túi chính trước khi tháo Pet.');
    }

    var res = BG.add(ST, id, 1, { noPet: true });
    if (!res.ok) return say('Không thể tháo: ' + res.msg);
    delete ST.eq[s];
    sync(ST);
    S.sel = { src: 'slot', slot: s };
    triggerFlash(s);
    say('Đã tháo: ' + nm(id));
    done();
  }

  /* Edge Case 4: Gỡ bỏ Orphan ID không tồn tại trong database */
  function doPurge(s) {
    var ST = BG.init(X.get()), id = ST.eq[s];
    if (!id) return;
    delete ST.eq[s];
    sync(ST);
    S.sel = { src: 'slot', slot: s };
    say('Đã gỡ bỏ dữ liệu không tồn tại khỏi ô ' + (SLM[s] ? SLM[s][1] : s) + '.');
    done();
  }

  function doFromPet() {
    var ST = BG.init(X.get()), id = S.sel && S.sel.id, q = num(ST.petBag[id]);
    if (q <= 0) return;
    delete ST.petBag[id];
    var r = BG.add(ST, id, q, { noPet: true });
    if (!r.ok) { ST.petBag[id] = q; return say(r.msg); }
    S.sel = null;
    say('Đã chuyển "' + nm(id) + '" về túi chính.');
    done();
  }

  /* ====== Số lượng cho đồ tiêu hao ====== */
  function qtyMax(ST) {
    var sel = S && S.sel;
    if (!sel || !sel.id) return 1;
    var q = LEG[sel.id] ? num(ST.items[sel.id]) : num(ST.inv[sel.id]);
    return Math.max(1, Math.min(99, q));
  }
  function qLabel(t, n) { return t + (n > 1 ? ' ×' + n : ''); }
  function syncQtyUI() {
    if (!root) return;
    var set = function (sel, t) { var el = root.querySelector('#vgb-insp [data-b="' + sel + '"]'); if (el) el.textContent = qLabel(t, S.qty); };
    set('use', 'SỬ DỤNG'); set('drop', 'VỨT BỎ'); set('dropgo', 'XÁC NHẬN VỨT');
    var inp = root.querySelector('#vgb-insp input[data-b="qty"]');
    if (inp && document.activeElement !== inp) inp.value = S.qty;
  }
  function setQty(v) {
    var ST = BG.init(X.get());
    S.qty = Math.max(1, Math.min(qtyMax(ST), Math.floor(num(v)) || 1));
    var inp = root && root.querySelector('#vgb-insp input[data-b="qty"]');
    if (inp) inp.value = S.qty;
    syncQtyUI();
  }

  function doUse(nArg) {
    var ST = BG.init(X.get()), id = S.sel && S.sel.id;
    if (!id) return;
    var n = Math.max(1, Math.min(99, Math.floor(num(nArg) || S.qty || 1)));
    if (LEG[id]) {
      var have = num(ST.items[id]);
      n = Math.min(n, have);
      for (var k = 0; k < n; k++) {
        if (num(BG.init(X.get()).items[id]) <= 0) break;
        X.useLegacy && X.useLegacy(id);
      }
      var used = have - num(BG.init(X.get()).items[id]);
      if (num(BG.init(X.get()).items[id]) <= 0) S.sel = null;
      S.qty = 1; S.confirm = '';
      say('Đã dùng: ' + LEG[id][0] + (used > 1 ? ' ×' + used : ''));
      render();
      return;
    }
    var it = BG.findItem(id);
    if (!it || it.k !== 'i') return;
    var d = it.d, v = num(d.val), p = ST.p, e = BG.eff(ST), q = num(ST.inv[id]);
    if (d.type === 'shcell') return say('Pin lá chắn chỉ dùng khi chiến đấu.');
    if (q < 1) return;
    var pu = VG.pill && VG.pill.handles(d) ? VG.pill.use(ST, d, Math.min(n, q)) : null;
    if (pu && !pu.ok) return say(pu.msg);
    if (!pu && ['cell', 'tonic', 'nano'].indexOf(d.type) < 0) return say('Loại vật phẩm này chưa được hỗ trợ.');
    n = pu ? pu.used : Math.min(n, q);
    for (var i = 0; !pu && i < n; i++) {
      if (d.type === 'cell') p.en = Math.min(p.enMax, p.en + v);
      else if (d.type === 'tonic') return say('Vật phẩm làm mát chỉ dùng trong chiến đấu.');
      else p.hp = Math.min(e.max, p.hp + Math.round(e.max * v / 100));
    }
    ST.inv[id] = q - n;
    if (ST.inv[id] <= 0) { delete ST.inv[id]; S.sel = null; }
    S.qty = 1; S.confirm = '';
    say(pu ? pu.msg : 'Đã dùng: ' + d.name + (n > 1 ? ' ×' + n : ''));
    done();
  }

  function doDiscard(nArg) {
    var ST = BG.init(X.get()), id = S.sel && S.sel.id;
    if (!id || S.sel.src === 'pet') return;
    var map = LEG[id] ? ST.items : ST.inv, q = num(map[id]);
    if (q < 1) return;
    var n = Math.max(1, Math.min(q, Math.floor(num(nArg) || S.qty || 1)));
    var name = LEG[id] ? LEG[id][0] : nm(id);
    map[id] = q - n;
    if (map[id] <= 0) { delete map[id]; S.sel = null; }
    S.qty = 1; S.confirm = '';
    say('Đã vứt bỏ: ' + name + (n > 1 ? ' ×' + n : ''));
    done();
  }

  function doUnequipAll() {
    var ST = BG.init(X.get());
    var slots = Object.keys(ST.eq).filter(function (k) { return !!ST.eq[k]; });
    if (!slots.length) return say('Chưa mặc trang bị nào.');
    if (ST.eq.pet && cnt(ST.petBag) > 0) return say('Túi Pet còn vật phẩm: hãy chuyển về túi chính trước khi gỡ tất cả.');
    var first = ['wing', 'pet', 'drone'], order = first.concat(slots.filter(function (k) { return first.indexOf(k) < 0 && k !== 'backpack'; }), ['backpack'])
      .filter(function (k) { return !!ST.eq[k]; });
    var need = order.length, free = bagFree(ST);
    var snapInv = Object.assign({}, ST.inv), snapEq = Object.assign({}, ST.eq);
    for (var i = 0; i < order.length; i++) {
      var sl = order[i], r = BG.add(ST, ST.eq[sl], 1, { noPet: true });
      if (!r.ok) {
        ST.inv = snapInv; ST.eq = snapEq;
        return say('Không đủ chỗ trong túi để gỡ tất cả (cần tối đa ' + need + ' ô, còn ' + free + ' ô trống).');
      }
      delete ST.eq[sl];
    }
    sync(ST);
    S.sel = null; S.fSlot = '';
    say('Đã gỡ ' + order.length + ' trang bị về túi.');
    done();
  }

  /* ====== Chọn ô / vật phẩm (dùng chung cho click và menu) ====== */
  function selectSlot(s) {
    var ST = BG.init(X.get());
    var locked = NEEDBP[s] && !ST.eq.backpack;
    S.sub = 'main';
    S.sel = { src: ST.eq[s] ? 'eq' : 'slot', slot: s };
    S.fSlot = s; S.qty = 1; S.confirm = '';
    if (s === 'pet' || s === 'drone') S.bagTab = 'companion';
    else if (S.bagTab !== 'all' && S.bagTab !== 'equip') S.bagTab = 'equip';
    render();
    if (locked && !ST.eq[s]) say('Cần mặc Ba lô (Backpack) trước khi lắp ' + (SLM[s] ? SLM[s][1] : s) + '.');
  }
  function selectItem(src, id) {
    S.sel = { src: src, id: id };
    S.qty = 1; S.confirm = '';
    render();
  }

  /* ====== Menu chuột phải ====== */
  function closeMenu() {
    var m = root && root.querySelector('.ctx');
    if (m) m.remove();
  }
  function openMenu(ev, html) {
    closeMenu();
    var m = document.createElement('div');
    m.className = 'ctx';
    m.innerHTML = html;
    m.style.visibility = 'hidden';
    root.appendChild(m);
    var rr = root.getBoundingClientRect(), w = m.offsetWidth, h = m.offsetHeight;
    var x = Math.max(rr.left + 6, Math.min(ev.clientX, rr.right - w - 6));
    var y = Math.max(rr.top + 6, Math.min(ev.clientY, rr.bottom - h - 6));
    m.style.left = (x - rr.left) + 'px';
    m.style.top = (y - rr.top) + 'px';
    m.style.visibility = '';
  }
  function ctxFor(el) {
    var ST = BG.init(X.get());
    var head = function (t) { return '<div class="ctx-h">' + esc(t) + '</div>'; };
    var btn = function (act, label, attrs, cls) {
      return '<button type="button" data-b="' + act + '"' + (cls ? ' class="' + cls + '"' : '') + (attrs || '') + '>' + label + '</button>';
    };
    var cell = el.closest('.c[data-src]');
    if (cell) {
      var id = cell.dataset.id, src = cell.dataset.src, k = cell.dataset.k, it = BG.findItem(id);
      var name = it && it.d ? it.d.name : 'Vật phẩm không rõ';
      var ida = ' data-id="' + esc(id) + '"';
      if (src === 'pet') return head(name) + btn('m-frompet', 'Chuyển về túi', ida);
      if (k === 'e' && it && SLM[it.d.slot]) {
        var slot = it.d.slot, lockedBp = NEEDBP[slot] && !ST.eq.backpack;
        return head(name) + btn('m-equip', (ST.eq[slot] ? 'Hoán đổi' : 'Trang bị') + (lockedBp ? ' (cần Ba lô)' : ''), ida + (lockedBp ? ' disabled' : '')) +
          btn('m-sel', 'Xem chi tiết', ida + ' data-src="bag"');
      }
      if (k === 'i' || k === 'c') {
        var stock = k === 'c' ? num(ST.items[id]) : num(ST.inv[id]), qmax = Math.max(1, Math.min(99, stock));
        var battleOnly = (k === 'c' && id === 'shcell') || (k === 'i' && it && it.d.type === 'shcell');
        return head(name + (stock > 1 ? ' ×' + stock : '')) +
          (qmax > 1 ? '<div class="qb"><button type="button" data-b="mqminus">−</button><input type="number" inputmode="numeric" min="1" max="' + qmax + '" value="1" data-b="mqty" aria-label="Số lượng">' +
            '<button type="button" data-b="mqplus">+</button><button type="button" class="qmax" data-b="mqmax">MAX ' + qmax + '</button></div>' : '') +
          btn('m-use', 'Sử dụng' + (battleOnly ? ' (chỉ khi chiến đấu)' : ''), ida + (battleOnly ? ' disabled' : '')) +
          btn('m-drop', 'Vứt bỏ', ida, 'rm');
      }
      return head(name) + btn('m-sel', 'Xem chi tiết', ida + ' data-src="bag"');
    }
    var sl = el.closest('.sl[data-v]');
    if (sl) {
      var s = sl.dataset.v, eid = ST.eq[s];
      if (!eid) return '';
      var sv = ' data-v="' + esc(s) + '"';
      if (sl.classList.contains('orph')) return head(String(eid)) + btn('m-purge', 'Gỡ bỏ dữ liệu lỗi', sv, 'rm');
      return head(nm(eid)) + btn('m-unequip', 'Tháo', sv) + btn('m-slot', 'Xem chi tiết', sv);
    }
    return '';
  }
  function menuQty(b) {
    var inp = b.closest('.ctx') && b.closest('.ctx').querySelector('input');
    if (!inp) return 1;
    var mx = +inp.max || 1;
    return Math.max(1, Math.min(mx, parseInt(inp.value, 10) || 1));
  }

  /* ====== Kéo & thả (chuột + cảm ứng giữ ~0,4s) ====== */
  var drag = null, lastPT = 'mouse';
  function dragSrc(el) {
    var c = el.closest('.c[data-src="bag"][data-k="e"]');
    if (c && c.dataset.slot) return { type: 'bag', id: c.dataset.id, slot: c.dataset.slot, el: c };
    var sl = el.closest('.sl[data-drag]');
    if (sl) { var id = (BG.init(X.get()).eq || {})[sl.dataset.v]; if (id) return { type: 'slot', slot: sl.dataset.v, id: id, el: sl }; }
    return null;
  }
  function clearHot() {
    if (!root) return;
    root.querySelectorAll('.dz-ok,.dz-hot,.dz-bad').forEach(function (el) { el.classList.remove('dz-ok', 'dz-hot', 'dz-bad'); });
  }
  function moveGhost() {
    if (!drag || !drag.ghost || !root) return;
    if (!drag.ghost.isConnected) root.appendChild(drag.ghost);
    var rr = root.getBoundingClientRect();
    drag.ghost.style.left = (drag.x - rr.left) + 'px';
    drag.ghost.style.top = (drag.y - rr.top) + 'px';
  }
  function updateHot() {
    if (!drag || !root) return;
    clearHot();
    var t = document.elementFromPoint(drag.x, drag.y);
    drag.ok = false;
    var src = drag.src;
    if (src.type === 'bag') {
      var own = root.querySelector('.sl[data-v="' + src.slot + '"]');
      if (own) own.classList.add('dz-ok');
      if (!t || !root.contains(t)) return;
      var sl = t.closest('.sl[data-v]');
      if (sl && sl.dataset.v !== src.slot) { sl.classList.add('dz-bad'); return; }
      if (t.closest('.col-eq')) { drag.ok = true; if (own) own.classList.add('dz-hot'); }
    } else {
      var gw = root.querySelector('#vgb-grid-wrap');
      if (gw) gw.classList.add('dz-ok');
      if (t && t.closest('.col-bag')) { drag.ok = true; if (gw) gw.classList.add('dz-hot'); }
    }
  }
  function startDrag() {
    if (!drag || drag.active) return;
    drag.active = true;
    clearTimeout(drag.timer);
    closeMenu();
    var it = BG.findItem(drag.src.id);
    var g = document.createElement('div');
    g.className = 'vgb-ghost';
    if (it) { g.style.setProperty('--rc', rcol(it.d, it.r)); g.innerHTML = iconHtml(it); }
    root.appendChild(g);
    drag.ghost = g;
    drag.src.el.classList.add('dragging');
    root.classList.add('is-dragging');
    try { if (drag.pt !== 'mouse' && navigator.vibrate) navigator.vibrate(12); } catch (e) {}
    moveGhost();
    updateHot();
  }
  function endDrag() {
    if (!drag) return;
    clearTimeout(drag.timer);
    if (drag.ghost) drag.ghost.remove();
    if (root) { root.classList.remove('is-dragging'); root.querySelectorAll('.dragging').forEach(function (el) { el.classList.remove('dragging'); }); }
    clearHot();
    drag = null;
    document.removeEventListener('pointermove', onPM);
    document.removeEventListener('pointerup', onPU);
    document.removeEventListener('pointercancel', onPC);
  }
  function onPD(ev) {
    lastPT = ev.pointerType || 'mouse';
    if (!ev.target.closest('.ctx')) closeMenu();
    if (!ev.isPrimary || (ev.pointerType === 'mouse' && ev.button !== 0)) return;
    if (ev.target.closest('.ctx') || drag) return;
    var src = dragSrc(ev.target);
    if (!src) return;
    drag = { src: src, x0: ev.clientX, y0: ev.clientY, x: ev.clientX, y: ev.clientY, pt: lastPT, active: false, ghost: null, ok: false, timer: 0 };
    if (lastPT !== 'mouse') drag.timer = setTimeout(startDrag, 380);
    document.addEventListener('pointermove', onPM);
    document.addEventListener('pointerup', onPU);
    document.addEventListener('pointercancel', onPC);
  }
  function onPM(ev) {
    if (!drag) return;
    drag.x = ev.clientX; drag.y = ev.clientY;
    if (!drag.active) {
      var dist = Math.hypot(drag.x - drag.x0, drag.y - drag.y0);
      if (drag.pt === 'mouse') { if (dist > 5) startDrag(); }
      else if (dist > 10) endDrag(); /* chạm kéo trước khi giữ đủ lâu = cuộn danh sách */
      return;
    }
    moveGhost();
    updateHot();
  }
  function onPU(ev) {
    var d = drag;
    if (!d) return;
    if (!d.active) return endDrag();
    d.x = ev.clientX; d.y = ev.clientY;
    updateHot();
    var t = document.elementFromPoint(d.x, d.y), slEl = t && t.closest ? t.closest('.sl[data-v]') : null;
    var src = d.src, ok = d.ok, wrong = src.type === 'bag' && slEl && slEl.dataset.v !== src.slot;
    endDrag();
    S.noClickUntil = performance.now() + 400;
    if (wrong) say('Trang bị này chỉ gắn được vào ô ' + (SLM[src.slot] ? SLM[src.slot][1] : src.slot) + '.');
    else if (ok) { if (src.type === 'bag') doEquip(src.id); else doUnequip(src.slot); }
  }
  function onPC() { endDrag(); }
  function onTM(e) { if (drag && drag.active && e.cancelable) e.preventDefault(); }

  function onContext(ev) {
    var tgt = ev.target.closest('.c[data-src]:not(.e), .sl[data-v]');
    if (!tgt || ev.target.closest('.ctx')) return;
    ev.preventDefault();
    if (lastPT === 'touch' && (tgt.dataset.k === 'e' || tgt.hasAttribute('data-drag'))) return; /* cảm ứng: giữ lâu = kéo thả */
    var html = ctxFor(tgt);
    if (html) openMenu(ev, html); else closeMenu();
  }

  /* Luyện Kỹ Đài / Prime Hangar: nạp script khi bấm lần đầu (index.html không cần thêm thẻ <script>) */
  var EXT = { skillforge: ['vg-forge-common.js?v=20261213', 'vg-skillforge.js?v=20261215'], prime: ['vg-forge-common.js?v=20261213', 'vg-prime.js?v=20261213'] };
  function loadJs(src) {
    return new Promise(function (ok, no) {
      var base = src.split('?')[0];
      if ([].some.call(document.scripts, function (x) { return (x.getAttribute('src') || '').split('?')[0] === base; })) return ok();
      var el = document.createElement('script'); el.src = src; el.onload = function () { ok(); }; el.onerror = function () { el.remove(); no(new Error(base)); };
      document.head.appendChild(el);
    });
  }
  function openExt(k) {
    var files = EXT[k]; if (!files || !X) return;
    files.reduce(function (p, f) { return p.then(function () { return loadJs(f); }); }, Promise.resolve()).then(function () {
      var m = g.VG[k]; if (!m || !m.open) throw new Error(k);
      m.open({ get: X.get, persist: X.persist, toast: function (t) { say(t); }, onClose: function () { if (!root) return; var ST = BG.init(X.get()); sync(ST); render(); try { X.persist(); } catch (e) {} } });
    }).catch(function (e) { say('Không tải được ' + (e && e.message || k) + ', thử lại sau.'); });
  }

  function onClick(ev) {
    if (S && performance.now() < (S.noClickUntil || 0)) return;
    var b = ev.target.closest('[data-b]');
    if (!b || b.tagName === 'SELECT' || b.tagName === 'INPUT') return;
    var a = b.dataset.b;
    if (a === 'close') return BG.close();
    if (a === 'ovclose' || (a === 'ovbg' && ev.target === b)) { S.sel = null; S.confirm = ''; render(); return; }
    if (a === 'ovbg') return;
    if (a === 'toggleeq') { S.eqCollapsed = !S.eqCollapsed; render(); return; }
    if (a === 'ext') return openExt(b.dataset.v);
    if (a === 'btab') {
      S.sub = 'main';
      S.bagTab = b.dataset.v;
      S.sel = null;
      S.fSlot = '';
      S.confirm = '';
      render();
      return;
    }
    if (a === 'petbag') {
      S.sub = S.sub === 'pet' ? 'main' : 'pet';
      S.sel = null;
      S.fSlot = '';
      S.confirm = '';
      render();
      return;
    }
    if (a === 'slot') return selectSlot(b.dataset.v);
    if (a === 'sel') return selectItem(b.dataset.src, b.dataset.id);
    if (a === 'clrslot') { S.fSlot = ''; render(); return; }
    if (a === 'equip') return doEquip();
    if (a === 'unequip') return doUnequip(b.dataset.v);
    if (a === 'unequipall') return doUnequipAll();
    if (a === 'purge') return doPurge(b.dataset.v);
    if (a === 'frompet') return doFromPet();
    if (a === 'skto') { S.sel = { src: 'pickeq', id: b.dataset.id }; render(); return; }
    if (a === 'skpick') { S.sel = { src: 'pick', eq: b.dataset.eq, i: +b.dataset.i }; render(); return; }
    if (a === 'sksock') { S.sel = { src: 'sock', eq: b.dataset.eq, i: +b.dataset.i, id: b.dataset.id }; render(); return; }
    if (a === 'skput') return doSkPut(b.dataset.eq, b.dataset.id, b.dataset.i);
    if (a === 'skrm') return doSkRm(b.dataset.eq, b.dataset.i);
    if (a === 'skup') return doSkUp(b.dataset.id);
    if (a === 'use') return doUse(S.qty);
    if (a === 'qminus') return setQty(S.qty - 1);
    if (a === 'qplus') return setQty(S.qty + 1);
    if (a === 'qmax') return setQty(99);
    if (a === 'drop') { S.confirm = 'drop'; render(); return; }
    if (a === 'dropcancel') { S.confirm = ''; render(); return; }
    if (a === 'dropgo') return doDiscard(S.qty);

    /* --- hành động trong menu chuột phải --- */
    if (a === 'mqminus' || a === 'mqplus' || a === 'mqmax') {
      var inp = b.closest('.ctx').querySelector('input'), mx = +inp.max || 1, cur = parseInt(inp.value, 10) || 1;
      inp.value = a === 'mqmax' ? mx : Math.max(1, Math.min(mx, cur + (a === 'mqplus' ? 1 : -1)));
      return;
    }
    if (a.slice(0, 2) === 'm-') {
      var n = menuQty(b), id = b.dataset.id, sv = b.dataset.v;
      closeMenu();
      if (a === 'm-equip') { S.sel = { src: 'bag', id: id }; return doEquip(id); }
      if (a === 'm-unequip') return doUnequip(sv);
      if (a === 'm-purge') return doPurge(sv);
      if (a === 'm-slot') return selectSlot(sv);
      if (a === 'm-sel') return selectItem(b.dataset.src || 'bag', id);
      if (a === 'm-frompet') { S.sel = { src: 'pet', id: id }; return doFromPet(); }
      if (a === 'm-use') { S.sel = { src: 'bag', id: id }; S.qty = n; return doUse(n); }
      if (a === 'm-drop') { S.sel = { src: 'bag', id: id }; S.qty = n; S.confirm = 'drop'; render(); return; }
    }
  }

  function onChange(ev) {
    var t = ev.target;
    if (t.dataset.b === 'qty') { setQty(parseInt(t.value, 10) || 1); return; }
    if (t.dataset.b === 'mqty') { var mx = +t.max || 1; t.value = Math.max(1, Math.min(mx, parseInt(t.value, 10) || 1)); return; }
    if (t.dataset.b === 'frar') S.fRar = +t.value || 0;
    else if (t.dataset.b === 'sort') S.sort = t.value;
    else return;
    render();
  }

  function onInput(ev) {
    var t = ev.target;
    if (t.dataset.b === 'search') {
      S.search = t.value;
      renderGridOnly();
    } else if (t.dataset.b === 'qty' || t.dataset.b === 'mqty') {
      var v = parseInt(t.value, 10);
      if (isNaN(v)) return; /* cho phép ô trống khi đang gõ */
      var mx = t.dataset.b === 'qty' ? qtyMax(BG.init(X.get())) : (+t.max || 1);
      v = Math.max(1, Math.min(mx, v));
      if (String(v) !== t.value) t.value = v;
      if (t.dataset.b === 'qty') { S.qty = v; syncQtyUI(); }
    }
  }

  BG.close = function () {
    if (!root) return;
    endDrag();
    clearTimeout(tmr);
    clearTimeout(flashTmr);
    document.removeEventListener('keydown', onKey);
    document.removeEventListener('touchmove', onTM);
    root.remove();
    root = null;
    if (css) { css.remove(); css = null; }
    var f = X && X.onClose;
    if (f) f();
  };

  function onKey(e) {
    if (e.key !== 'Escape') return;
    if (drag) return endDrag();
    if (root && root.querySelector('.ctx')) return closeMenu();
    if (root && root.querySelector('.ov')) { S.sel = null; S.confirm = ''; render(); return; }
    BG.close();
  }

  /* ctx: { get:()=>ST, persist:fn, toast:fn, IT, loadLib:()=>Promise<lib>, useLegacy:fn(id), after:fn, onClose:fn } */
  BG.open = function (ctx, tab) {
    X = ctx;
    if (ctx.IT) BG.setLegacy(ctx.IT);
    if (BG.grantStarter(X.get())) try { X.persist(); } catch (e) {}
    if (g.VG.skillitem) { BG.init(X.get()); g.VG.skillitem.gc(X.get()); if (!g.VG.skillitem.ready) g.VG.skillitem.load().then(function () { if (root) render(); }); }
    if (root) { render(); return; }

    var isMobile = typeof window !== 'undefined' && window.innerWidth < 768;
    S = {
      bagTab: tab === 'equip' ? 'equip' : (tab === 'skill' ? 'skill' : 'all'),
      sub: 'main',
      fRar: 0,
      sort: 'def',
      fSlot: '',
      search: '',
      sel: null,
      flashSlot: '',
      qty: 1,
      confirm: '',
      noClickUntil: 0,
      eqCollapsed: false
    };

    css = document.createElement('style');
    css.textContent = CSS;
    document.head.appendChild(css);

    root = document.createElement('div');
    root.id = 'vgb';
    document.body.appendChild(root);

    root.addEventListener('click', onClick);
    root.addEventListener('change', onChange);
    root.addEventListener('input', onInput);
    root.addEventListener('pointerdown', onPD);
    root.addEventListener('contextmenu', onContext);
    root.addEventListener('dragstart', function (e) { e.preventDefault(); });
    root.addEventListener('scroll', closeMenu, true);
    document.addEventListener('keydown', onKey);
    document.addEventListener('touchmove', onTM, { passive: false });
    root.addEventListener('click', function (e) { if (e.target === root) BG.close(); });

    render();

    if (!LIB && ctx.loadLib && !libP) {
      libP = ctx.loadLib().then(function (l) {
        if (l) {
          BG.setLib(l);
          var ST = BG.init(X.get());
          if (Object.keys(ST.eq).length) { sync(ST); X.persist(); }
        }
      }).catch(function () {}).then(function () { libP = null; render(); });
    } else if (LIB) {
      var ST0 = BG.init(X.get());
      if (Object.keys(ST0.eq).length) { sync(ST0); X.persist(); }
    }
  };
})(typeof window != 'undefined' ? window : globalThis);
