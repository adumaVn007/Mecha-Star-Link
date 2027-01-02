/* Terrain V2 review: 4×4 legacy cells, 256×128 footprint, 256×384 RGBA.
   Isolated editor overlay. Never mutates or serializes the game world. */
(function (g) {
  'use strict';
  var SIZE = 4, DIR = 'assets/worldmap/terrain-v2/', states = new WeakMap();
  var names = ['Cao nguyên & hồ thác', 'Rừng ven sông', 'Đồi bậc thang', 'Núi & thác lớn', 'Rừng mùa thu', 'Đầm nước', 'Rừng thông & đá', 'Ngã ba sông', 'Đầm liễu', 'Đồi đá & thác nhỏ', 'Núi đá xám có sương', 'Núi hai đỉnh', 'Núi đèo quanh co', 'Núi hang động', 'Núi thác nhiều tầng', 'Núi ruộng bậc thang', 'Núi linh thạch xanh', 'Núi linh thạch đỏ', 'Núi chùa cổ', 'Núi thung lũng chữ U'];
  var tiles = names.map(function (name, i) { var id = String(i + 1).padStart(2, '0'); return { id: id, name: name, path: DIR + id + '.png', hdPath: DIR + 'hd/' + id + '.webp' }; });
  var byId = Object.create(null); tiles.forEach(function (t) { byId[t.id] = t; });
  function state(w) { if (!states.has(w)) states.set(w, { stamps: new Map() }); return states.get(w); }
  function key(x, y) { return Math.floor(x / SIZE) * SIZE + ',' + Math.floor(y / SIZE) * SIZE; }
  function snap(w, c) {
    if (!w || !c || !Number.isFinite(c.x) || !Number.isFinite(c.y) || c.x < 0 || c.y < 0) return null;
    var x = Math.floor(c.x / SIZE) * SIZE, y = Math.floor(c.y / SIZE) * SIZE;
    return x + SIZE <= w.w && y + SIZE <= w.h ? { x: x, y: y } : null;
  }
  function safe(w, p) {
    return !(w.spawn && w.spawn.x >= p.x && w.spawn.x < p.x + SIZE && w.spawn.y >= p.y && w.spawn.y < p.y + SIZE) &&
      !(w.places || []).some(function (a) { return a.x >= p.x && a.x < p.x + SIZE && a.y >= p.y && a.y < p.y + SIZE; });
  }
  function set(w, c, id) {
    var p = snap(w, c), t = byId[id]; if (!p || !t || !safe(w, p)) return false;
    state(w).stamps.set(key(p.x, p.y), { x: p.x, y: p.y, id: t.id, path: t.path }); return true;
  }
  function erase(w, c) { var p = snap(w, c); return !!p && state(w).stamps.delete(key(p.x, p.y)); }
  function clear(w) { if(w) state(w).stamps.clear(); }
  function entries(w) { return w ? Array.from(state(w).stamps.values()) : []; }
  function sample(w, c) {
    if (!w || w.w < 8 || w.h < 8) return null;
    var cx = c && Number.isFinite(c.x) ? c.x : w.w / 2, cy = c && Number.isFinite(c.y) ? c.y : w.h / 2;
    var best = null, dist = Infinity;
    for (var y = 0; y + 8 <= w.h; y += SIZE) for (var x = 0; x + 8 <= w.w; x += SIZE) {
      var d = Math.pow(x + 4 - cx, 2) + Math.pow(y + 4 - cy, 2); if (d >= dist) continue;
      var ps = [{x:x,y:y},{x:x,y:y+4},{x:x+4,y:y},{x:x+4,y:y+4}];
      if (ps.every(function (p) { return safe(w, p); })) { best = ps; dist = d; }
    }
    if (!best) return null;
    best.forEach(function (p, i) { set(w, p, ['01','02','03','08'][i]); });
    return { x:best[0].x+4, y:best[0].y+4 };
  }
  // HD source is lazy-loaded only when the physical pixel footprint exceeds the base sprite.
  function imageFor(t, z, dpr, load) {
    var hd = byId[t.id] && byId[t.id].hdPath;
    if (hd && z * dpr > 1.05) { var sharp = load(hd); if (sharp) return sharp; }
    return load(t.path);
  }
  function draw(c, im, px, py, z) {
    if (!im) return false;
    var smoothing = c.imageSmoothingEnabled, quality = c.imageSmoothingQuality;
    c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high';
    try { c.drawImage(im, px - 128*z, py - 256*z, 256*z, 384*z); }
    finally { c.imageSmoothingEnabled = smoothing; c.imageSmoothingQuality = quality; }
    return true;
  }
  var V = g.MSLTerrainV2 = { SIZE: SIZE, tiles: tiles, key: key, snap: snap, set: set, erase: erase, clear: clear, entries: entries, sample: sample, imageFor: imageFor, draw: draw };
  if (g.WMT) g.WMT.TOOLS.terrainv2 = {
    name: 'Terrain V2', key: 'T', icon: '◆', hint: 'Đặt ô 4×4 · Shift+kéo để xoá · chỉ xem thử, không lưu vào game',
    down: function (ctx, c, ev) {
      this.drag = { erase: !!(ctx.opt.v2Erase || ev && (ev.shift || ev.shiftKey)), last: null }; this.move(ctx, c);
    },
    move: function (ctx, c) {
      if (!this.drag || !ctx.layers.terrainv2.visible || ctx.layers.terrainv2.locked) return;
      var p = snap(ctx.world,c); if(!p) return;
      var k = key(p.x,p.y); if (k === this.drag.last) return; this.drag.last = k;
      if (this.drag.erase) erase(ctx.world,p);
      else if (!set(ctx.world,p,ctx.opt.v2Id || '01')) ctx.toast('Vùng 4×4 có địa điểm/điểm xuất phát; chọn vùng khác.');
    },
    up: function (ctx) { this.drag = null; ctx.paletteChanged(); },
    cancel: function () { this.drag = null; },
    preview: function (ctx,c) { var p = snap(ctx.world,c); return p ? {rect:{x0:p.x,y0:p.y,x1:p.x+3,y1:p.y+3},count:16} : null; }
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = V;
})(typeof window !== 'undefined' ? window : globalThis);
