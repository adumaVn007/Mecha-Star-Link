/* vg-loot.js — Vật phẩm rơi khi hạ dị thú ("xác quái") và rơi từ sự kiện.
   Chạy trong battle.html lúc thắng trận: tung xúc xắc -> cho vào túi (SV) -> hiện ở bảng "Chiến thắng"
   -> ghi SV.result.loot để bản đồ (index.html) chỉ việc ghi nhật ký, không tung lại.
   Cấu hình: database/drops.json (thiếu file thì dùng mặc định bên dưới).
   Nguồn rơi:
     1) drops[] của sự kiện (database/world-events.json, sửa bằng EditEvent.html) — như trước
     2) drops[] của từng con quái nếu có (database/monsters.json, cùng dạng {id,q,chance})
     3) Bản vẽ Skill: blueprintChance % rơi 1 bản vẽ ngẫu nhiên trong toàn bộ skill có bản vẽ (400) */
(function (g) {
  var VG = g.VG = g.VG || {}, L = VG.loot = {};
  L.CFG = { blueprintChance: 20, bossBlueprintChance: 20, blueprintQty: 1 };
  var LD = {};
  L.ready = false;
  function num(v) { v = +v; return isFinite(v) ? v : 0; }
  function getJSON(p) {
    if (g.__VG_DATA && g.__VG_DATA[p]) return Promise.resolve(g.__VG_DATA[p]);
    return fetch(p + '?t=' + Date.now()).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .catch(function () { return VG.fetchJSON ? VG.fetchJSON(p).catch(function () { return null; }) : null; });
  }
  L.setConfig = function (j) {
    var m = (j && j.monster) || {}, C = L.CFG;
    if (m.blueprintChance != null && m.blueprintChance !== '') C.blueprintChance = Math.max(0, Math.min(100, num(m.blueprintChance)));
    if (m.bossBlueprintChance != null && m.bossBlueprintChance !== '') C.bossBlueprintChance = Math.max(0, Math.min(100, num(m.bossBlueprintChance)));
    if (num(m.blueprintQty) >= 1) C.blueprintQty = Math.floor(num(m.blueprintQty));
  };
  L.load = function () {
    return Promise.all([getJSON('database/drops.json'), getJSON('database/linh-duoc.json'), getJSON('database/city-items.json')]).then(function (a) {
      L.setConfig(a[0]);
      [a[1], a[2]].forEach(function (j) { ['materials', 'items'].forEach(function (k) { ((j && j[k]) || []).forEach(function (e) { if (e && e.id && !LD[e.id]) LD[e.id] = e.name || e.id; }); }); });
      L.ready = true; return true;
    }).catch(function () { return false; });
  };
  L.name = function (id) {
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
