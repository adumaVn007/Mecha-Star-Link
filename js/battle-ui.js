/* ============================================================
 * battle-ui.js — lớp HIỂN THỊ của màn chiến đấu MSL (không chứa logic trận)
 *
 * Logic chiến đấu (JS hôm nay, server/Godot sau này) chỉ cần gọi API bên dưới:
 *   BattleUI.init({scene, sceneName, round})
 *   BattleUI.addUnit({...}) / updateUnit(id, patch) / setActive(id) / setTarget(id) / markDead(id)
 *     addUnit: rail:false = không có ô trên thanh LƯỢT · badgeOf:'pm' = đi CÙNG lượt, hiện huy hiệu trên ô của 'pm' · noHud:true = không HUD nổi
 *     buffs: [{id,label,kind:'good'|'bad',el,stacks,turns,desc}] → thanh trạng thái trên HP (el = hệ, xem BattleUI.elements)
 *   BattleUI.setHand(skills, {nl, hl, canAct}) / setResources(nl, hl) / setCanAct(bool)
 *   BattleUI.fx.{lunge, hit, pop, beam, slash, shake, camera, hitStop}
 *   BattleUI.on('skill'|'end'|'run'|'bag'|'summon'|'auto'|'speed'|'settings'|'target', fn)
 * Chi tiết: README.md
 * ============================================================ */
(function (global) {
  'use strict';

  const W = 640, H = 360;
  const Q = new URLSearchParams(location.search);
  const $ = (s, r) => (r || document).querySelector(s);
  const mk = (t, c, h) => { const e = document.createElement(t); if (c) e.className = c; if (h != null) e.innerHTML = h; return e; };
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  /* ---------- cấu hình (đổi ở đây, đừng rải số khắp code) ---------- */
  const CFG = {
    playerId: 'pm',
    hideBasic: true,                                   // bài quạt CHỈ hiện skill, bỏ đánh thường
    isBasic: s => !!(s.basic || s.cat === 'basic' || !s.r),
    fan: { flat: true, cx: 350, bottom: 353, radius: 420, spacing: 54, maxSpread: 300, w: 50, h: 80 },   // hàng bài thẳng, giữa đáy, giữ trong x≈176..524 (chừa bảng trái + nút phải); nhiều lá thì xếp chồng; flat:false = quạt cong
    scaleMode: ['fit', 'int'].includes(Q.get('scale')) ? Q.get('scale') : 'full', // full mặc định; fit/int chỉ dành cho link test cũ
    speeds: [1, 2, 3, 5],
    bgFormats: ['webp', 'png'],                        // thứ tự thử đuôi ảnh nền (tầng 2 của fallback)
    /* Mỗi trận bốc NGẪU NHIÊN 1 ảnh nền assets/combat-bg/battle_01.png … battle_05.png (không lặp lại ảnh của trận trước).
       Thiếu file nào thì bỏ qua; không có file nào thì rơi về nền theo địa hình (forest.png …) rồi SVG. Đặt null để tắt.
       Ép ảnh để thử: battle.html?bg=3 (→ battle_03). */
    randomBg: { dir: 'assets/combat-bg/', prefix: 'battle_', from: 1, to: 5, pad: 2 }
  };
  /* Tâm chân (feet) của từng vị trí đứng, toạ độ trong khung 640x360 */
  const SLOTS = {
    ally0: { x: 140, y: 274 },   // Mecha
    ally1: { x: 64, y: 284 },    // Pet
    ally2: { x: 214, y: 230 },   // Drone/Sentry: bay cạnh vai Mecha (kèm lift ở addUnit)
    ally3: { x: 52, y: 262 },
    enemy0: { x: 440, y: 266 }, enemy1: { x: 585, y: 255 }, enemy2: { x: 572, y: 276 }, enemy3: { x: 510, y: 284 }
  };
  const SCENES = { grass: 'Đồng bằng', forest: 'Rừng', water: 'Mặt nước', rock: 'Núi đá', sand: 'Bãi cát', snow: 'Tuyết sơn',
    swamp: 'Đầm lầy', road: 'Đường mòn', ruin: 'Phế tích', herb: 'Linh thảo', wall: 'Tường thành', city: 'Thành trì' };
  const RC = VG.grade.C;   // màu viền theo phẩm chất (bảng dùng chung vg-grade.js)
  /* 7 hệ dùng cho icon buff/debuff (màu theo hệ). Đề xuất — chốt lại khi game có hệ thuộc tính chính thức. */
  const ELEMENTS = {
    'Kim':  { c: '#d8dde6', d: 'M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6z' },
    'Mộc':  { c: '#5fd35f', d: 'M5 19c0-8 5-14 14-14 0 9-6 14-14 14zM5 19l7-7' },
    'Thủy': { c: '#3d8ff0', d: 'M12 3c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11z' },
    'Hỏa':  { c: '#ff5a3d', d: 'M12 2c1 4 6 6 6 12a6 6 0 0 1-12 0c0-3 2-5 3-7 1 2 2 3 2 5 2-3 1-7 1-10z' },
    'Thổ':  { c: '#c9963a', d: 'M2 19l7-12 4 7 3-4 6 9z' },
    'Lôi':  { c: '#b98cff', d: 'M13 2L4 14h7l-1 8 9-12h-7z' },
    'Vô':   { c: '#8fa3c4', d: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zm0 5a4 4 0 1 1 0 8 4 4 0 0 1 0-8z' }
  };
  const typeOf = eff => eff === 'dmg' ? ['ATTACK', 't-attack'] : eff === 'buff' ? ['BUFF', 't-buff'] : ['SUPPORT', 't-support'];

  const UI = {
    cfg: CFG, elements: ELEMENTS, scale: 1, layout: { width: W, height: H, x: 0, y: 0 }, units: new Map(), targetId: null, activeId: null,
    hand: { skills: [], nl: 0, hl: 0, canAct: false }, handlers: {}, auto: false, speed: 1
  };
  global.BattleUI = UI;

  /* ---------- sự kiện ---------- */
  UI.on = (e, fn) => { (UI.handlers[e] = UI.handlers[e] || []).push(fn); return UI; };
  const emit = (e, ...a) => (UI.handlers[e] || []).forEach(fn => fn(...a));

  /* ============ viewport thật + toạ độ logic ổn định ============ */
  function fit() {
    const g = $('#game'), vw = Math.max(1, innerWidth), vh = Math.max(1, innerHeight);
    let s = Math.min(vw / W, vh / H);
    const forced = parseFloat(Q.get('scale'));
    const full = !(forced > 0) && CFG.scaleMode === 'full';
    if (forced > 0) s = forced;
    else if (CFG.scaleMode === 'int' && s >= 2) s = Math.floor(s);
    const width = full ? Math.ceil(vw / s * 64) / 64 : W;
    const height = full ? Math.ceil(vh / s * 64) / 64 : H;
    const x = (width - W) / 2, y = height - H;
    UI.scale = s;
    UI.layout = { width, height, x, y };
    document.body.classList.toggle('battle-full', full);
    g.style.width = width + 'px'; g.style.height = height + 'px';
    g.style.setProperty('--arena-x', x + 'px');
    g.style.setProperty('--arena-y', y + 'px');
    g.style.setProperty('--extra-h', y + 'px');
    const left = full ? 0 : (vw - W * s) / 2, top = full ? 0 : (vh - H * s) / 2;
    // CSS zoom dựng chữ/ảnh ở độ phân giải hiển thị thay vì scale một layer logic 640×360.
    // Trình duyệt cũ vẫn dùng transform và cùng công thức toạ độ.
    if (global.CSS && CSS.supports('zoom', '1.25')) {
      g.style.zoom = String(s); g.style.left = left / s + 'px'; g.style.top = top / s + 'px';
      g.style.transform = 'translate(0px,0px)';
    } else {
      g.style.left = '0px'; g.style.top = '0px';
      g.style.transform = 'translate(' + left + 'px,' + top + 'px) scale(' + s + ')';
    }
    g.style.setProperty('--gt', g.style.transform);
    layoutHand();
    railUpdate();
    hideStatusPop();
  }

  /* ============ nền: ngẫu nhiên battle_NN → custom → assets/combat-bg/<địa hình> → SVG cũ ============ */
  function randomBgList() {
    const r = CFG.randomBg; if (!r) return [];
    const n = r.to - r.from + 1, nm = i => r.prefix + String(i).padStart(r.pad || 2, '0');
    const forced = parseInt(Q.get('bg'), 10);
    let order = [];
    for (let i = r.from; i <= r.to; i++) order.push(i);
    if (forced >= r.from && forced <= r.to) order = [forced].concat(order.filter(i => i !== forced));
    else {
      for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }   // xáo trộn
      let last = -1; try { last = +localStorage.getItem('msl_last_bg') || -1; } catch (e) {}
      if (n > 1 && order[0] === last) order.push(order.shift());   // không lặp lại ảnh trận trước
    }
    const out = [];
    order.forEach(i => CFG.bgFormats.forEach(f => out.push({ i, url: r.dir + nm(i) + '.' + f })));
    return out;
  }
  UI.setScene = function (key, name, customUrl) {
    $('#sceneName').textContent = name || SCENES[key] || key;
    const bg = $('#bg'), fb = $('#bg-fallback');
    const rnd = randomBgList();
    const list = rnd.concat([customUrl].concat(CFG.bgFormats.map(f => 'assets/combat-bg/' + key + '.' + f)).filter(Boolean).map(u => ({ url: u })));
    return new Promise(resolve => {
      let done = false;
      const finish = candidate => {
        if (done) return;
        done = true; clearTimeout(deadline);
        if (!candidate) {
          bg.style.display = 'none'; fb.style.display = ''; emit('bgfallback', key);
        } else {
          bg.src = candidate.url; bg.style.display = ''; fb.style.display = 'none';
          $('#letterbox').style.backgroundImage = 'url(' + candidate.url + ')';
          UI.bgUrl = candidate.url;
          if (candidate.i) { try { localStorage.setItem('msl_last_bg', candidate.i); } catch (e) {} }
        }
        resolve(candidate ? candidate.url : null);
      };
      const deadline = setTimeout(() => finish(null), 7000);
      function next(i) {
        if (done) return;
        if (i >= list.length) return finish(null);
        const im = new Image();
        im.onload = () => finish(list[i]);
        im.onerror = () => next(i + 1);
        im.src = list[i].url;
      }
      next(0);
    });
  };
  UI.setRound = n => { $('#roundNo').textContent = n; };

  /* ============ đơn vị trên sân ============ */
  function mountBar(sel, o) { const b = new Bar(o); $(sel).appendChild(b.el); return b; }

  UI.addUnit = function (d) {
    d = Object.assign({ hp: 1, hpMax: 1, shield: 0, shieldMax: 0, atb: 0, buffs: [], icon: '❔', name: d.id }, d);
    const slot = typeof d.slot === 'string' ? SLOTS[d.slot] : d.slot;
    const sp = d.sprite || { w: 96, h: 96, bodyH: 80 };
    const lift = d.lift || 0;
    const team = d.team === 'enemy' ? 'enemy' : 'ally';
    const el = mk('div', 'unit ' + team + (d.fly ? ' fly' : ''));
    el.dataset.id = d.id;
    el.style.left = slot.x + 'px'; el.style.top = slot.y + 'px'; el.style.zIndex = Math.round(slot.y);
    el.style.setProperty('--team', team === 'ally' ? 'var(--ally)' : 'var(--foe)');
    el.style.setProperty('--sw', Math.round(sp.w * 0.62) + 'px');
    el.style.setProperty('--lift', lift);
    el.appendChild(mk('div', 'u-shadow')); el.appendChild(mk('div', 'u-ring'));

    const fly = mk('div', 'u-fly'), body = mk('div', 'u-body'), spr = mk('div', 'u-sprite');
    if (d.domId) spr.id = d.domId;                       // #pm #dm #petm #em (giữ id cũ cho test)
    Object.assign(spr.style, { width: sp.w + 'px', height: sp.h + 'px', left: (-sp.w / 2) + 'px', top: (-sp.h + (sp.dy || 0)) + 'px' });   // sp.dy: đẩy hình xuống nếu sprite có lề trống ở đáy
    if (typeof d.mount === 'function') d.mount(spr);     // ráp renderer cũ, vd VG.bag.renderModularMecha(spr, SV, LIB)
    else if (sp.src) { const im = new Image(); im.src = sp.src; im.draggable = false; if (d.flip) im.style.transform = 'scaleX(-1)'; spr.appendChild(im); }
    body.appendChild(spr); fly.appendChild(body); el.appendChild(fly);

    const hudW = d.hudW || 56;
    const hud = mk('div', 'hud' + (d.noHud ? ' off' : ''));
    hud.style.bottom = (lift + (sp.bodyH || sp.h) + 3) + 'px';
    hud.innerHTML = '<div class="hud-name"><span class="nm"></span></div><div class="hud-bars"></div><div class="hud-buffs"></div>';
    const bars = $('.hud-bars', hud);
    const sh = new Bar({ kind: 'slant', color: 'cyan', width: hudW });
    const hp = new Bar({ kind: 'slant', color: team === 'ally' ? 'green' : 'red', width: hudW });
    const atb = new Bar({ kind: 'pill_sm', color: 'silver', width: hudW - 6, clipDiv: true, fillId: d.atbId });
    bars.appendChild(sh.el); bars.appendChild(hp.el);
    if (d.hudAtb) bars.appendChild(atb.el);               // mặc định tắt: ATB xem ở turn rail + panel
    el.appendChild(hud);
    $('#units').appendChild(el);

    /* thanh LƯỢT: ô riêng (Mecha, Pet, quái) · hoặc huy hiệu gắn vào ô của đơn vị chủ (Drone đi cùng lượt Mecha) · hoặc không có (rail:false) */
    let item = null, badge = null;
    const host = d.badgeOf && UI.units.get(d.badgeOf);
    if (host && host.rail) {
      badge = mk('span', 'tr-badge', esc(d.icon)); host.rail.appendChild(badge);
    } else if (d.rail !== false) {
      item = mk('div', 'tr-item ' + team + (d.railClass ? ' ' + d.railClass : ''), '<span class="tr-ic">' + esc(d.icon) + '</span>');
      $('#turn-rail').appendChild(item);
    }

    const u = { d, el, body, spr, slot, sp, lift, team, hud: { root: hud, hp, sh, atb, name: $('.nm', hud), buffs: $('.hud-buffs', hud) }, rail: item, badge, first: true };
    UI.units.set(d.id, u);
    el.addEventListener('click', () => { if (team === 'enemy' && !u.dead) { UI.setTarget(d.id); emit('target', d.id); } });
    apply(u, null);
    u.first = false;
    if (team === 'enemy' && !UI.targetId) UI.setTarget(d.id);
    return u;
  };

  UI.updateUnit = function (id, patch) {
    const u = UI.units.get(id); if (!u) return;
    Object.assign(u.d, patch);
    apply(u, patch);
  };

  /* patch = null → vẽ tất cả */
  function apply(u, patch) {
    const d = u.d, has = k => !patch || k in patch, h = u.hud, inst = u.first;
    if (has('name')) h.name.textContent = d.name;
    if (has('hp') || has('hpMax')) h.hp.set(d.hp, d.hpMax, inst);
    if (has('shield') || has('shieldMax')) { const on = d.shield > 0; h.sh.show(on); h.sh.set(d.shield, d.shieldMax || d.shield, inst); }
    if (has('atb')) { h.atb.set(d.atb, 1, true); railUpdate(); }
    if (has('buffs')) renderBuffs(h.buffs, d.buffs, 2);
    if (has('icon')) { if (u.rail) u.rail.querySelector('.tr-ic').textContent = d.icon; if (u.badge) u.badge.textContent = d.icon; }
    if (d.id === CFG.playerId) panelPlayer(u, patch);
    if (d.id === UI.targetId) panelEnemy(u, patch);
  }

  /* ---------- thanh trạng thái (buff/debuff) trên thanh HP: icon theo hệ + số tầng; bấm xem chi tiết ---------- */
  const STATUS_MAX = 9;
  const elOf = b => ELEMENTS[b.el] || ELEMENTS['Vô'];
  function statusSvg(b, size) { const e = elOf(b); return '<svg width="' + size + '" height="' + size + '" viewBox="0 0 24 24" fill="' + e.c + '" fill-rule="evenodd" aria-hidden="true"><path d="' + e.d + '"/></svg>'; }
  function renderStatus(box, list, ownerId) {
    box.innerHTML = '';
    const arr = list || [], shown = arr.slice(0, STATUS_MAX);
    shown.forEach(b => {
      const bad = b.kind === 'bad', e = elOf(b);
      const t = mk('button', 'st ' + (bad ? 'bad' : 'good') + (UI.statusSel && UI.statusSel.owner === ownerId && UI.statusSel.id === b.id ? ' sel' : ''),
        statusSvg(b, 8) + '<span class="ar">' + (bad ? '▼' : '▲') + '</span><span class="sn">' + (b.stacks || 1) + '</span>');
      t.type = 'button'; t.style.setProperty('--hc', e.c); t.setAttribute('aria-label', b.label || b.id);
      t.addEventListener('click', ev => { ev.stopPropagation(); toggleStatusPop(t, b, ownerId); });
      box.appendChild(t);
      if (UI.statusSel && UI.statusSel.owner === ownerId && UI.statusSel.id === b.id) { UI.statusSel.tile = t; fillStatusPop(b); placeStatusPop(t); }
    });
    if (arr.length > STATUS_MAX) box.appendChild(mk('span', 'st more', '+' + (arr.length - STATUS_MAX)));
    if (UI.statusSel && UI.statusSel.owner === ownerId && !arr.some(b => b.id === UI.statusSel.id)) hideStatusPop();   // hiệu ứng đã hết
  }
  function fillStatusPop(b) {
    const e = elOf(b), bad = b.kind === 'bad', p = $('#status-pop');
    p.style.setProperty('--hc', e.c);
    p.innerHTML = '<div class="sp-t">' + statusSvg(b, 10) + '<b>' + esc(b.label || b.id) + '</b><span class="sp-n">×' + (b.stacks || 1) + '</span></div>' +
      '<div class="sp-tags"><span class="sp-el">Hệ ' + esc(b.el || 'Vô') + '</span><span class="' + (bad ? 'sp-bad' : 'sp-good') + '">' + (bad ? 'Debuff' : 'Buff') + '</span>' +
      (b.turns != null ? '<span>Còn ' + b.turns + ' lượt</span>' : '') + '</div>' + (b.desc ? '<p>' + esc(b.desc) + '</p>' : '');
    p.classList.remove('hidden');
  }
  function placeStatusPop(tile) {
    const p = $('#status-pop'), g = $('#game').getBoundingClientRect(), r = tile.getBoundingClientRect(), s = UI.scale || 1;
    const x = clamp(Math.round((r.left - g.left) / s) - 4, 4, UI.layout.width - p.offsetWidth - 4);
    const below = Math.round((r.bottom - g.top) / s) + 3, above = Math.round((r.top - g.top) / s) - p.offsetHeight - 3;
    p.style.left = x + 'px'; p.style.top = (below + p.offsetHeight > UI.layout.height - 4 ? above : below) + 'px';
  }
  function toggleStatusPop(tile, b, ownerId) {
    const same = UI.statusSel && UI.statusSel.owner === ownerId && UI.statusSel.id === b.id;
    hideStatusPop();
    if (same) return;
    UI.statusSel = { owner: ownerId, id: b.id, tile };
    tile.classList.add('sel'); fillStatusPop(b); placeStatusPop(tile);
  }
  function hideStatusPop() {
    const p = $('#status-pop'); if (p) p.classList.add('hidden');
    if (UI.statusSel && UI.statusSel.tile) UI.statusSel.tile.classList.remove('sel');
    UI.statusSel = null;
  }
  UI.hideStatus = hideStatusPop;

  function renderBuffs(box, list, max) {
    box.innerHTML = '';
    (list || []).slice(0, max).forEach(b => box.appendChild(mk('span', 'chip ' + (b.kind || ''), esc(b.label) + (b.turns != null ? ' (' + b.turns + ')' : ''))));
    if ((list || []).length > max) box.appendChild(mk('span', 'chip', '+' + (list.length - max)));
  }

  /* ---------- panel phe mình / mục tiêu ---------- */
  const P = {};
  function buildPanels() {
    /* cùng cỡ cho 2 phe: LC (cyan) · HP (xanh lá / đỏ) · ATB (bạc) đều rộng BAR_W, dùng sprite assets/ui/bars */
    const BAR_W = 100;
    P.sh = mountBar('#ppSh', { kind: 'slant', color: 'cyan', width: BAR_W });
    P.hp = mountBar('#ppHp', { kind: 'slant', color: 'green', width: BAR_W });
    P.atb = mountBar('#ppAtb', { kind: 'pill_sm', color: 'silver', width: BAR_W, clipDiv: true, fillId: 'pa' });
    P.nl = mountBar('#ppNl', { kind: 'pill_lg', color: 'yellow', width: 70, lag: false });
    P.hl = mountBar('#ppHl', { kind: 'slant', color: 'maroon', width: 70 }); /* thanh OVERHEAT LOAD (thay Hồn lực) */
    P.esh = mountBar('#epSh', { kind: 'slant', color: 'cyan', width: BAR_W });
    P.ehp = mountBar('#epHp', { kind: 'slant', color: 'red', width: BAR_W });
    P.eatb = mountBar('#epAtb', { kind: 'pill_sm', color: 'silver', width: BAR_W, clipDiv: true, fillId: 'ea' });
  }
  function panelPlayer(u, patch) {
    const d = u.d, has = k => !patch || k in patch;
    if (has('name')) $('#ppName').textContent = d.name;
    if (has('tag')) { $('#ppTag').textContent = d.tag || ''; $('#ppTag').style.display = d.tag ? '' : 'none'; }
    if (has('icon')) $('#ppIcon').textContent = d.icon;
    if (has('hp') || has('hpMax')) { P.hp.set(d.hp, d.hpMax, u.first); $('#ppHpN').textContent = Math.round(d.hp) + '/' + d.hpMax; }
    if (has('shield') || has('shieldMax')) { P.sh.set(d.shield, d.shieldMax || 1, u.first); $('#ppShN').textContent = Math.round(d.shield) + '/' + (d.shieldMax || 0); }
    if (has('atb')) P.atb.set(d.atb, 1, true);
    if (has('nl') || has('nlMax')) { P.nl.set(d.nl, d.nlMax, true); $('#ppNlN').textContent = Math.round(d.nl) + '/' + d.nlMax; }
    if (has('hl') || has('hlMax') || has('hlThr')) {
      P.hl.set(d.hl, d.hlMax, u.first); const hn = $('#ppHlN'); hn.textContent = Math.round(d.hl) + '/' + d.hlMax; hn.style.color = d.hlState === 'overload' ? '#ff6a4d' : '';
      const sl = $('#ppHl'); let mk = sl.querySelector('.ohmark');   /* vạch Overheat Threshold */
      if (!mk) { mk = document.createElement('i'); mk.className = 'ohmark'; mk.style.cssText = 'position:absolute;top:-1px;bottom:-1px;width:1px;background:#fff;opacity:.85;pointer-events:none;z-index:3'; sl.style.position = 'relative'; sl.appendChild(mk); }
      if (d.hlThr != null && d.hlMax) mk.style.left = Math.min(100, d.hlThr / d.hlMax * 100) + '%';
    }
    if (has('spd')) $('#ppSpd').textContent = d.spd != null ? 'SPD ' + Math.round(d.spd) : '';
    if (has('buffs')) renderStatus($('#ppBuffs'), d.buffs, d.id);
  }
  function panelEnemy(u, patch) {
    const d = u.d, has = k => !patch || k in patch;
    if (has('name')) $('#epName').textContent = d.name;
    if (has('tag')) { $('#epTag').textContent = d.tag || ''; $('#epTag').style.display = d.tag ? '' : 'none'; }
    if (has('icon')) $('#epIcon').textContent = d.icon;
    if (has('hp') || has('hpMax')) { P.ehp.set(d.hp, d.hpMax, !patch); $('#epHpN').textContent = Math.round(d.hp) + '/' + d.hpMax; }
    if (has('shield') || has('shieldMax')) { P.esh.set(d.shield || 0, d.shieldMax || 1, !patch); $('#epShN').textContent = Math.round(d.shield || 0) + '/' + (d.shieldMax || 0); }
    if (has('atb')) P.eatb.set(d.atb, 1, true);
    if (has('nl')) $('#epNl').textContent = d.nl != null ? Math.round(d.nl) : '';
    if (has('buffs')) renderStatus($('#epBuffs'), d.buffs, d.id);
  }

  UI.setTarget = function (id) {
    const u = UI.units.get(id); if (!u) return;
    UI.targetId = id;
    UI.units.forEach(x => x.el.classList.toggle('target', x.d.id === id));
    panelEnemy(u, null);
    P.ehp.set(u.d.hp, u.d.hpMax, true); P.esh.set(u.d.shield || 0, u.d.shieldMax || 1, true);
  };
  UI.setActive = function (id) {
    UI.activeId = id;
    UI.units.forEach(x => { x.el.classList.toggle('active', x.d.id === id); if (x.rail) x.rail.classList.toggle('on', x.d.id === id); });
    railUpdate();
  };
  UI.markDead = function (id) {
    const u = UI.units.get(id); if (!u) return;
    u.dead = true; u.el.classList.add('dead'); if (u.rail) u.rail.classList.add('dead'); if (u.badge) u.badge.style.display = 'none';
    if (UI.targetId === id) { const n = [...UI.units.values()].find(x => x.team === 'enemy' && !x.dead); if (n) UI.setTarget(n.d.id); }
  };
  UI.revive = function (id) {
    const u = UI.units.get(id); if (!u) return;
    u.dead = false; u.el.classList.remove('dead'); if (u.rail) u.rail.classList.remove('dead'); if (u.badge) u.badge.style.display = '';
  };

  /* ---------- thứ tự lượt: chân dung chạy dọc theo ATB, trên cùng = sắp ra đòn ----------
     Thanh nằm bên PHẢI (#turn-rail). Mecha có ô to hơn (.mecha); Drone là huy hiệu trên ô Mecha; Pet có ô + ATB riêng. */
  function railUpdate() {
    const RAIL_H = ($('#turn-rail').clientHeight || 244) - 8, TOP = 12, GAP = 7;
    const list = [...UI.units.values()].filter(u => u.rail && !u.dead);
    list.sort((a, b) => (b.d.id === UI.activeId) - (a.d.id === UI.activeId) || b.d.atb - a.d.atb);
    let prev = -99;
    list.forEach(u => {
      const h = u.rail.offsetHeight || 22, track = RAIL_H - TOP - h;
      let y = TOP + Math.round((1 - clamp(u.d.atb, 0, 1)) * track * 0.92);
      if (u.d.id === UI.activeId) y = TOP;
      y = Math.max(y, prev + GAP);
      prev = y + h;
      u.rail.style.top = Math.min(y, RAIL_H - h) + 'px';
    });
  }

  /* ============ bài quạt cong — chỉ skill ============ */
  const can = s => !s.locked && UI.hand.canAct && UI.hand.nl >= (s.nl || 0);   /* nhiệt không chặn dùng skill (người chơi tự chịu rủi ro quá tải) */

  UI.setHand = function (skills, ctx) {
    Object.assign(UI.hand, ctx || {}); UI.hand.skills = skills || [];
    const box = $('#skills'); box.innerHTML = ''; hideTip();
    const list = UI.hand.skills.filter(s => !(CFG.hideBasic && CFG.isBasic(s)));
    UI.hand.shown = list;
    if (!list.length) { box.appendChild(mk('div', 'empty', 'Chưa có kỹ năng')); layoutHand(); return; }
    list.forEach((s, i) => {
      const [label, tcls] = typeOf(s.eff);
      const b = mk('button', 'sk ' + tcls + (s.locked ? ' locked' : ''));
      b.type = 'button';
      b.style.setProperty('--z', i + 1);
      b.style.setProperty('--rc', RC[clamp(s.r || 1, 1, 6)]);
      b.innerHTML = '<span class="sk-face"></span>' +
        '<span class="sk-cb sk-nl">' + (s.nl || 0) + '</span><span class="sk-cb sk-hl">🔥' + (s.hl || 0) + '</span>' +
        '<span class="sk-stars">' + '★'.repeat(clamp(s.r || 0, 0, 5)) + '</span>' +
        '<span class="sk-ic">' + (s.img ? '<img src="' + esc(s.img) + '" alt="">' : esc(s.ic || '✦')) + '</span>' +
        '<span class="sk-type">' + label + '</span><span class="sk-name' + ((s.n || '').length > 16 ? ' long2' : (s.n || '').length > 10 ? ' long' : '') + '">' + esc(s.n) + '</span>';
      b._s = s; b._tc = tcls; b._label = label;
      b.addEventListener('mouseenter', () => showTip(b));
      b.addEventListener('mouseleave', hideTip);
      b.addEventListener('click', () => {
        const touch = matchMedia('(hover: none)').matches;
        if (touch && !b.classList.contains('sel')) { box.querySelectorAll('.sel').forEach(x => x.classList.remove('sel')); b.classList.add('sel'); showTip(b); return; }
        if (!can(s)) return;
        box.querySelectorAll('.sel').forEach(x => x.classList.remove('sel')); hideTip();
        emit('skill', s, UI.hand.skills.indexOf(s));
      });
      box.appendChild(b);
    });
    layoutHand(); handState();
  };
  function layoutHand() {
    const box = $('#skills'), f = CFG.fan, { width, height, x, y } = UI.layout;
    const cards = [...box.querySelectorAll('.sk')], n = cards.length;
    const sp = Math.min(f.spacing, (f.maxSpread + (width - W)) / Math.max(1, n - 1));
    cards.forEach((b, i) => {
      const th = f.flat ? 0 : (i - (n - 1) / 2) * sp / f.radius;
      const bx = x + (f.flat ? f.cx + (i - (n - 1) / 2) * sp : f.cx + f.radius * Math.sin(th));
      const by = y + (f.flat ? f.bottom : f.bottom + f.radius - f.radius * Math.cos(th));
      b.style.setProperty('--x', Math.round(bx - f.w / 2) + 'px');
      b.style.setProperty('--y', Math.round(by - f.h) + 'px');
      b.style.setProperty('--r', (th * 180 / Math.PI).toFixed(1) + 'deg');
    });
    const empty = box.querySelector('.empty');
    if (empty) { empty.style.left = (270 + x) + 'px'; empty.style.top = (height - 30) + 'px'; }
    hideTip();
  }
  function handState() { $('#skills').querySelectorAll('.sk').forEach(b => b.classList.toggle('off', !can(b._s))); }
  UI.setResources = (nl, hl) => { UI.hand.nl = nl; UI.hand.hl = hl; handState(); };
  UI.setCanAct = on => { UI.hand.canAct = !!on; handState(); const e = $('#bEnd'); e.disabled = !on; e.classList.toggle('ready', !!on); };

  function showTip(b) {
    const s = b._s, tip = $('#skill-tip');
    tip.style.setProperty('--tc', getComputedStyle(b).getPropertyValue('--tc') || '#277da1');
    tip.innerHTML = '<div class="tt">' + esc(s.n) + '<span class="tg">' + b._label + '</span></div>' + esc(s.d || '') +
      '<div class="cost">Tiêu hao: <span class="nl">⚡ ' + (s.nl || 0) + ' NL</span> · <span class="hl">🔥 +' + (s.hl || 0) + ' Nhiệt</span></div>';
    tip.classList.remove('hidden');
    const cx = parseFloat(b.style.getPropertyValue('--x')) + CFG.fan.w / 2;       // căn giữa theo lá bài, giữ trong vùng 330..590
    const tw = tip.offsetWidth || 214;                                          // theo bề rộng thật (CSS có thể đổi 214 → 230)
    tip.style.left = clamp(Math.round(cx - tw / 2), 84, UI.layout.width - 66 - tw) + 'px';
  }
  function hideTip() { $('#skill-tip').classList.add('hidden'); }

  /* ============ hiệu ứng ============ */
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const center = u => ({ x: u.slot.x, y: u.slot.y - u.lift - (u.sp.bodyH || u.sp.h) * 0.5 });
  const head = u => ({ x: u.slot.x, y: u.slot.y - u.lift - (u.sp.bodyH || u.sp.h) * 0.78 });
  const put = (el, x, y, life) => { el.style.left = x + 'px'; el.style.top = y + 'px'; $('#fx').appendChild(el); setTimeout(() => el.remove(), life); return el; };

  UI.fx = {
    lunge(id) { const u = UI.units.get(id); if (!u) return; const c = u.team === 'ally' ? 'lunge-r' : 'lunge-l'; u.body.classList.remove('lunge-r', 'lunge-l'); void u.body.offsetWidth; u.body.classList.add(c); setTimeout(() => u.body.classList.remove(c), 300); },
    hit(id, ms) { const u = UI.units.get(id); if (!u) return; u.el.classList.add('hit'); setTimeout(() => u.el.classList.remove('hit'), ms || 260); },
    pop(id, text, kind) { const u = UI.units.get(id); if (!u) return; const p = head(u); put(mk('div', 'pop ' + (kind || 'dmg'), esc(text)), p.x + (Math.random() * 14 - 7), p.y, 900); },
    beam(fromId, toId, color) {
      const a = UI.units.get(fromId), b = UI.units.get(toId); if (!a || !b) return;
      const p = center(a), q = center(b), dx = q.x - p.x, dy = q.y - p.y, len = Math.hypot(dx, dy);
      const e = mk('div', 'beam'); e.style.width = len + 'px'; e.style.transform = 'rotate(' + Math.atan2(dy, dx) + 'rad)'; if (color) e.style.setProperty('--bc', color);
      put(e, p.x, p.y, 260);
    },
    slash(id) { const u = UI.units.get(id); if (!u) return; const p = center(u); put(mk('div', 'slash'), p.x, p.y, 260); },
    shake() { const g = $('#game'); g.classList.remove('shake'); void g.offsetWidth; g.classList.add('shake'); setTimeout(() => g.classList.remove('shake'), 220); },
    camera(id, zoom, ms) {
      const u = UI.units.get(id), w = $('#world'); if (!u) return;
      const p = center(u);
      w.style.transitionDuration = ((ms || 220) / 1000) + 's';
      w.style.transformOrigin = (p.x + UI.layout.x) + 'px ' + (p.y + UI.layout.y) + 'px';
      w.style.transform = 'scale(' + (zoom || 1.06) + ')';
    },
    cameraReset(ms) { const w = $('#world'); w.style.transitionDuration = ((ms || 300) / 1000) + 's'; w.style.transform = 'scale(1)'; },
    async hitStop(ms) { const g = $('#game'); g.classList.add('freeze'); await sleep(ms || 80); g.classList.remove('freeze'); }
  };

  UI.banner = function (text) { const b = $('#banner'); b.textContent = text; b.classList.remove('show'); void b.offsetWidth; b.classList.add('show'); };
  UI.log = function (html) { const l = $('#log'); const p = mk('p', '', html); l.insertBefore(p, l.firstChild); while (l.children.length > 80) l.lastChild.remove(); };
  UI.showPassives = function (items) {
    const p = $('#pasv');
    p.innerHTML = '<h4>Nội tại</h4><ul>' + (items || []).map(i => '<li><b>' + esc(i.n) + '</b> — ' + esc(i.d) + '</li>').join('') + '</ul>';
    p.classList.toggle('hidden');
  };
  UI.modal = {
    open(content) { const m = $('#modal'); m.innerHTML = ''; const box = mk('div', 'box px'); if (typeof content === 'string') box.innerHTML = content; else box.appendChild(content); m.appendChild(box); m.classList.remove('hidden'); },
    close() { $('#modal').classList.add('hidden'); }
  };

  /* ============ khởi tạo ============ */
  UI.init = function (o) {
    o = o || {};
    if (o.cfg) Object.assign(CFG, o.cfg);
    if (Q.get('debug')) $('#game').classList.add('debug');
    fit(); addEventListener('resize', fit);
    buildPanels();
    UI.sceneReady = UI.setScene(o.scene || 'forest', o.sceneName, o.customBg);
    UI.setRound(o.round || 1);

    $('#bLog').onclick = () => $('#log').classList.toggle('open');
    $('#bPas').onclick = () => emit('passives');
    $('#bBag').onclick = () => emit('bag');
    $('#bSum').onclick = () => emit('summon');
    $('#bRun').onclick = () => emit('run');
    $('#bEnd').onclick = () => emit('end');
    $('#bSet').onclick = () => emit('settings');
    $('#bAuto').onclick = () => { UI.auto = !UI.auto; $('#bAuto').textContent = 'Auto ' + (UI.auto ? '●' : '○'); $('#bAuto').classList.toggle('on', UI.auto); emit('auto', UI.auto); };
    $('#bSpd').onclick = () => { const i = (CFG.speeds.indexOf(UI.speed) + 1) % CFG.speeds.length; UI.speed = CFG.speeds[i]; $('#bSpd').textContent = 'x' + UI.speed; emit('speed', UI.speed); };
    const fs = $('#bFs');
    if (fs) {
      if (!document.documentElement.requestFullscreen) fs.style.display = 'none';
      else fs.onclick = () => {
        const d = document;
        if (d.fullscreenElement) { d.exitFullscreen(); return; }
        d.documentElement.requestFullscreen().then(() => { try { screen.orientation.lock('landscape').catch(() => {}); } catch (e) {} }).catch(() => {});
      };
    }
    addEventListener('orientationchange', () => setTimeout(fit, 120));
    document.addEventListener('fullscreenchange', fit);
    $('#modal').addEventListener('click', e => { if (e.target.id === 'modal') UI.modal.close(); });
    document.addEventListener('click', e => { if (!e.target.closest('#status-pop')) hideStatusPop(); });
    $('#pasv').addEventListener('click', () => $('#pasv').classList.add('hidden'));
    return UI;
  };
})(window);
