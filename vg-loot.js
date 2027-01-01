/* vg-loot.js — Vật phẩm rơi khi hạ dị thú ("xác quái") và rơi từ sự kiện.
   Chạy trong battle.html lúc thắng trận: tung xúc xắc -> cho vào túi (SV) -> hiện ở bảng "Chiến thắng"
   -> ghi SV.result.loot để bản đồ (index.html) chỉ việc ghi nhật ký, không tung lại.
   Cấu hình: database/drops.json (thiếu file thì dùng mặc định bên dưới).
   Nguồn rơi:
     1) drops[] của sự kiện (database/world-events.json, sửa bằng EditEvent.html) — như trước
     2) drops[] của từng con quái nếu có (database/monsters.json, cùng dạng {id,q,chance})
     3) Bản vẽ Skill: blueprintChance % rơi 1 bản vẽ ngẫu nhiên trong toàn bộ skill có bản vẽ (400)
     4) Đồ Prime (drops.json → prime): "hên thì ra luôn, xui thì bản vẽ về chế" — itemChance % rơi thẳng 1 bộ phận Prime,
        nếu không thì bpChance % rơi bản vẽ của 1 bộ phận. Prime + ô chọn ngẫu nhiên; BẬC theo cảnh giới quái
        (Hoàng → 1 … Thiên → 4, Thánh T1–T8 → 5, Thánh T9–T12 → 6). Boss nhân bossMul. 10 Prime × 72 món × (đồ + bản vẽ) = 1440 thứ có thể rơi.
     5) Tiên Đan đột phá (drops.json → brk): khi người chơi đang ở cảnh giới bình cảnh (VG.game.gate(lv)), chance % rơi đúng
        Tiên Đan cần cho bình cảnh đó (boss: bossChance %) — để không bị kẹt nếu chưa luyện được đan. */
(function (g) {
  var VG = g.VG = g.VG || {}, L = VG.loot = {};
  L.CFG = { blueprintChance: 20, bossBlueprintChance: 20, blueprintQty: 1, brk: { chance: 8, bossChance: 40 }, prime: { itemChance: 0.5, bpChance: 3, bossMul: 5, tiers: [[4, 1], [7, 2], [10, 3], [13, 4], [37, 5], [999, 6]] } };
  var PCAT = null;
  var LD = {};
  L.ready = false;
  function num(v) { v = +v; return isFinite(v) ? v : 0; }
  function getJSON(p) {
    if (g.__VG_DATA && g.__VG_DATA[p]) return Promise.resolve(g.__VG_DATA[p]);
    return fetch(p, { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .catch(function () { return VG.fetchJSON ? VG.fetchJSON(p).catch(function () { return null; }) : null; });
  }
  L.setConfig = function (j) {
    var m = (j && j.monster) || {}, C = L.CFG;
    if (m.blueprintChance != null && m.blueprintChance !== '') C.blueprintChance = Math.max(0, Math.min(100, num(m.blueprintChance)));
    if (m.bossBlueprintChance != null && m.bossBlueprintChance !== '') C.bossBlueprintChance = Math.max(0, Math.min(100, num(m.bossBlueprintChance)));
    if (num(m.blueprintQty) >= 1) C.blueprintQty = Math.floor(num(m.blueprintQty));
    var p = (j && j.prime) || {};
    ['itemChance', 'bpChance', 'bossMul'].forEach(function (k) { if (p[k] != null && p[k] !== '') C.prime[k] = Math.max(0, num(p[k])); });
    if (Array.isArray(p.tiers) && p.tiers.length) C.prime.tiers = p.tiers;
    var bk = (j && j.brk) || {}; ['chance', 'bossChance'].forEach(function (k) { if (bk[k] != null && bk[k] !== '') C.brk[k] = Math.max(0, Math.min(100, num(bk[k]))); });
  };
  L.load = function () {
    if (VG.solomon && VG.solomon.load) VG.solomon.load().then(function (c) { PCAT = c; }).catch(function () {});
    return Promise.all([getJSON('database/drops.json'), getJSON('database/linh-duoc.json'), getJSON('database/city-items.json')]).then(function (a) {
      L.setConfig(a[0]);
      [a[1], a[2]].forEach(function (j) { ['materials', 'items'].forEach(function (k) { ((j && j[k]) || []).forEach(function (e) { if (e && e.id && !LD[e.id]) LD[e.id] = e.name || e.id; }); }); });
      L.ready = true; return true;
    }).catch(function () { return false; });
  };
  L.name = function (id) {
    var pn = primeName(id); if (pn) return pn;
    if (VG.pill && VG.pill.by && VG.pill.by[id]) return VG.pill.by[id].name;
    var SKI = VG.skillitem, n = VG.bag && VG.bag.nameOf ? VG.bag.nameOf(id) : null;
    if (n) return n;
    if (SKI && SKI.BP && SKI.BP[id]) { var x = SKI.BP[id], d = SKI.def(x.sid); return x.bp.name || ('Bản vẽ ' + (d ? d.name : x.sid)); }
    if (LD[id]) return LD[id];
    if (SKI && SKI.def && SKI.def(id)) return SKI.def(id).name;
    return id;
  };
  function rollList(list, out, src) {
    (Array.isArray(list) ? list : []).forEach(function (it) {
      if (!it || !it.id) return;
      var ch = it.chance == null || it.chance === '' ? 100 : num(it.chance);
      if (Math.random() * 100 < ch) out.push({ id: String(it.id), q: Math.max(1, Math.round(num(it.q)) || 1), src: src });
    });
  }
  L.bpPool = function () {
    var SKI = VG.skillitem;
    return SKI && SKI.list ? SKI.list.filter(function (s) { return s && s.blueprint && s.blueprint.id; }) : [];
  };
  /* ===== Đồ Prime ===== */
  var SLOTS = ['head', 'body', 'shoulder', 'arm', 'glove', 'leg', 'boot', 'weapon', 'backpack', 'wing', 'drone', 'pet'];
  function primeName(id) {
    var S = VG.solomon, m = /^(bp_)?sol_([a-z0-9]+)_([a-z]+)(?:_t([1-6]))?$/.exec(String(id || '')); if (!m || !S || !PCAT) return '';
    var md = (PCAT.models || []).filter(function (x) { return x.id === m[2]; })[0]; if (!md) return '';
    return (m[1] ? 'Bản vẽ ' : '') + md.name + ' – ' + ((S.LABEL && S.LABEL[m[3]]) || m[3]) + ' · ' + ((S.TIER && S.TIER[+m[4] || 3]) || '');
  }
  L.primeTier = function (rank) { var t = L.CFG.prime.tiers, r = num(rank); for (var i = 0; i < t.length; i++) if (r < num(t[i][0])) return num(t[i][1]) || 1; return 6; };
  L.rollPrime = function (mon, boss) {
    var P = L.CFG.prime, S = VG.solomon; if (!S || !S.equipId || !PCAT || !(PCAT.models || []).length) return null;
    var k = boss ? Math.max(1, num(P.bossMul)) : 1, r = Math.random() * 100, kind = r < P.itemChance * k ? 'item' : r < (P.itemChance + P.bpChance) * k ? 'bp' : '';
    if (!kind) return null;
    var sl, id, tier = L.primeTier(mon && mon.rank), models = PCAT.models.slice();
    // Fenrir uses native Mecha Studio IDs; include only when this tier is loaded.
    // Same overall Prime drop chances and slot weights; no new independent roll.
    if (VG.bag && VG.bag.findItem && SLOTS.every(function (slot) {
      var eid = 'fenrir_' + slot + '_t' + tier;
      return VG.bag.findItem(eid) && VG.bag.findItem('bp_' + eid);
    })) models.push({ id: 'fenrir' });
    var md = models[Math.floor(Math.random() * models.length)];
    sl = SLOTS[Math.floor(Math.random() * SLOTS.length)];
    id = md.id === 'fenrir' ? 'fenrir_' + sl + '_t' + tier : S.equipId(md.id, sl, tier);
    return { id: kind === 'bp' ? 'bp_' + id : id, q: 1, src: kind === 'bp' ? 'primebp' : 'prime' };
  };
  /* o = { ev: định nghĩa sự kiện, mon: định nghĩa quái, boss: true/false } -> [{id,q,src}] */
  L.roll = function (o) {
    o = o || {}; var out = [];
    rollList(o.ev && o.ev.drops, out, 'event');
    rollList(o.mon && o.mon.drops, out, 'mon');
    var ch = o.boss ? L.CFG.bossBlueprintChance : L.CFG.blueprintChance, pool;
    if (ch > 0 && Math.random() * 100 < ch && (pool = L.bpPool()).length) {
      var s = pool[Math.floor(Math.random() * pool.length)];
      out.push({ id: s.blueprint.id, q: L.CFG.blueprintQty, src: 'bp', sid: s.id });
    }
    var pr = L.rollPrime(o.mon, o.boss); if (pr) out.push(pr);
    var gk = o.lv != null && VG.game && VG.game.gate ? VG.game.gate(o.lv) : '';
    if (gk && Math.random() * 100 < (o.boss ? L.CFG.brk.bossChance : L.CFG.brk.chance)) out.push({ id: gk, q: 1, src: 'brk' });
    return out;
  };
  /* Cho vào túi từng món; món nào túi đầy thì bỏ lại (không làm mất các món khác). */
  L.grant = function (ST, list) {
    var got = [], lost = [];
    (list || []).forEach(function (it) {
      var r = VG.bag && VG.bag.add ? VG.bag.add(ST, it.id, it.q) : { ok: false };
      var row = { id: it.id, q: it.q, name: L.name(it.id), src: it.src };
      if (r && r.ok) { if (r.where === 'pet') row.pet = 1; got.push(row); } else lost.push(row);
    });
    return { got: got, lost: lost };
  };
  L.text = function (rows) { return (rows || []).map(function (x) { return x.q + '× ' + x.name; }).join(', '); };
})(window);
