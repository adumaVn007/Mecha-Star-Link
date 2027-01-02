/* World Map V2: 1 existing gameplay cell = 256×128 logical ground, 256×384 sprite.
   Legacy camera uses 64×32 units: nominal V2 zoom 100% = projection zoom 4.
   Keep coordinates, movement and saved data; terrain and actor scales are independent. */
(function (g) {
  'use strict';
  var SIZE = 1, DIR = 'assets/worldmap/terrain-v2/', states = new WeakMap();
  var names = ['Cao nguyên & hồ thác', 'Rừng ven sông', 'Đồi bậc thang', 'Núi & thác lớn', 'Rừng mùa thu', 'Đầm nước', 'Rừng thông & đá', 'Ngã ba sông', 'Đầm liễu', 'Đồi đá & thác nhỏ', 'Núi đá xám có sương', 'Núi hai đỉnh', 'Núi đèo quanh co', 'Núi hang động', 'Núi thác nhiều tầng', 'Núi ruộng bậc thang', 'Núi linh thạch xanh', 'Núi linh thạch đỏ', 'Núi chùa cổ', 'Núi thung lũng chữ U','Đồng bằng · Làng ven hồ','Đồng bằng · Đường hoa','Đồng bằng · Vườn quả','Đồng bằng · Ruộng nước','Đồng bằng · Song điện','Đồng bằng · Đồi sương','Đồng bằng · Thành đồi','Đồng bằng · Cối nước','Đồng bằng · Ven sông','Đồng bằng · Xưởng Mecha'];
  var tiles = names.map(function (name, i) { var id = String(i + 1).padStart(2, '0'); return { id: id, name: name, path: DIR + id + '.png', hdPath: DIR + 'hd/' + id + '.webp' }; });
  var FOOTPRINT = Object.freeze([256,128]), CANVAS = Object.freeze([256,384]), FACTOR = 4;
  var VERSION = 'worldmap-v2-gemini-24';
  var cities = ['Thành hào tròn','Thành núi thác','Thành hào vuông','Thành ruộng bậc thang'].map(function(name,i){
    var n=String(i+1).padStart(2,'0');return {id:'C'+n,name:name,label:name,path:DIR+'city/'+n+'.png',hdPath:'assets/worldmap/building-hd/MSL-City-HD-V2-'+n+'.png'};
  });
  var all = tiles.concat(cities), byId = Object.create(null); all.forEach(function(t){byId[t.id]=t;});
  function scale(z){return z/FACTOR;}
  function projectionZoom(z){return z*FACTOR;}
  function logicalZoom(z){return scale(z);}
  function defaultZoom(width,height,v2){var z=Math.min(width,height)<520?.85:1;return v2?projectionZoom(z):z;}
  function actorZoom(z,v2){return v2?logicalZoom(z):z;}
  // A main-map Mecha is at most 64px on its longest side at nominal 100%.
  function actorScale(w,h,k,z,v2,max){return (v2?Math.min(k,max/Math.max(w,h)):k)*actorZoom(z,v2);}
  function project(x,y){return [(x-y)*FOOTPRINT[0]/2,(x+y)*FOOTPRINT[1]/2];}
  function legacyProject(x,y){return project(x,y).map(function(n){return n/FACTOR;});}
  function hash(x,y){var h=Math.imul(x,374761393)^Math.imul(y,668265263);h=Math.imul(h^h>>>13,1274126177);return(h^h>>>16)>>>0;}
  function terrain(kind,x,y){var i=(kind==='forest'?0:kind==='mountain'?10:kind==='grass'?20:-10);return i<0?null:tiles[i+hash(x,y)%10];}
  function cityByPath(path){return cities.find(function(t){return t.path===path||t.hdPath===path;})||null;}
  function city(p){if(!p||!['capital','city','fortress'].includes(p.kind))return null;
    return cityByPath(p.img)||cities[hash(p.x,p.y)%cities.length];
  }
  function url(path){return path+'?v='+VERSION;}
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
    if (!w || w.w < 2 || w.h < 2) return null;
    var cx = c && Number.isFinite(c.x) ? c.x : w.w / 2, cy = c && Number.isFinite(c.y) ? c.y : w.h / 2;
    var best = null, dist = Infinity;
    for (var y = 0; y + 2 <= w.h; y += SIZE) for (var x = 0; x + 2 <= w.w; x += SIZE) {
      var d = Math.pow(x + 1 - cx, 2) + Math.pow(y + 1 - cy, 2); if (d >= dist) continue;
      var ps = [{x:x,y:y},{x:x,y:y+1},{x:x+1,y:y},{x:x+1,y:y+1}];
      if (ps.every(function (p) { return safe(w, p); })) { best = ps; dist = d; }
    }
    if (!best) return null;
    best.forEach(function (p, i) { set(w, p, ['C01','02','15','08'][i]); });
    return { x:best[0].x+1, y:best[0].y+1 };
  }
  // HD source is lazy-loaded only when the physical pixel footprint exceeds the base sprite.
  function imageFor(t, z, dpr, load) {
    var hd = byId[t.id] && byId[t.id].hdPath;
    if (hd && scale(z) * dpr > 1.05) { var sharp = load(url(hd)); if (sharp) return sharp; }
    return load(url(t.path));
  }
  function draw(c, im, px, py, z) {
    if (!im) return false;
    var smoothing = c.imageSmoothingEnabled, quality = c.imageSmoothingQuality;
    c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high';
    try { var s=scale(z); c.drawImage(im, px - FOOTPRINT[0]/2*s, py - (CANVAS[1]-FOOTPRINT[1])*s, CANVAS[0]*s, CANVAS[1]*s); }
    finally { c.imageSmoothingEnabled = smoothing; c.imageSmoothingQuality = quality; }
    return true;
  }
  var V = g.MSLTerrainV2 = { SIZE: SIZE, FOOTPRINT:FOOTPRINT, CANVAS:CANVAS, FACTOR:FACTOR, version:VERSION, scale:scale, projectionZoom:projectionZoom, logicalZoom:logicalZoom, defaultZoom:defaultZoom, actorZoom:actorZoom, actorScale:actorScale, project:project, legacyProject:legacyProject, terrain:terrain, city:city, cityByPath:cityByPath, cities:cities, tiles: all, terrainTiles:tiles, key: key, snap: snap, set: set, erase: erase, clear: clear, entries: entries, sample: sample, imageFor: imageFor, draw: draw };
  if (g.WMT) g.WMT.TOOLS.terrainv2 = {
    name: 'Terrain V2', key: 'T', icon: '◆', hint: 'Đặt 1 ô V2 · Shift+kéo để xoá · chỉ xem thử, không lưu vào game',
    down: function (ctx, c, ev) {
      this.drag = { erase: !!(ctx.opt.v2Erase || ev && (ev.shift || ev.shiftKey)), last: null }; this.move(ctx, c);
    },
    move: function (ctx, c) {
      if (!this.drag || !ctx.layers.terrainv2.visible || ctx.layers.terrainv2.locked) return;
      var p = snap(ctx.world,c); if(!p) return;
      var k = key(p.x,p.y); if (k === this.drag.last) return; this.drag.last = k;
      if (this.drag.erase) erase(ctx.world,p);
      else if (!set(ctx.world,p,ctx.opt.v2Id || '01')) ctx.toast('Ô có địa điểm/điểm xuất phát; chọn ô khác.');
    },
    up: function (ctx) { this.drag = null; ctx.paletteChanged(); },
    cancel: function () { this.drag = null; },
    preview: function (ctx,c) { var p = snap(ctx.world,c); return p ? {rect:{x0:p.x,y0:p.y,x1:p.x,y1:p.y},count:1} : null; }
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = V;
})(typeof window !== 'undefined' ? window : globalThis);
