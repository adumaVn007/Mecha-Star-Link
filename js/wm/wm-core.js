/* wm-core.js — lõi dữ liệu Worldmap dùng chung cho Studio (editor) và game.
   Ý tưởng mượn từ engine lớn:
   - Unreal "FScopedTransaction" / Unity "Undo.RecordObject": mọi thay đổi nằm trong 1 transaction có tên, có Undo + Redo + lịch sử nhảy tới được.
   - Unreal World Partition / Godot TileMap quadrant: chỉ mục không gian theo chunk 16×16 để truy vấn nhanh theo vùng nhìn thấy.
   - Godot RenderingServer: dữ liệu "bẩn" (dirty rect) để GPU chỉ cập nhật đúng phần đã đổi.
   Không phụ thuộc DOM. Cần worldmap-gen.js (WM) để đọc/ghi JSON. */
(function (g) {
  'use strict';
  var WMC = g.WMC = g.WMC || {};
  var CH = WMC.CHUNK = 16;

  /* ---------- Emitter nhỏ ---------- */
  function Emitter() { this._h = {}; }
  Emitter.prototype.on = function (e, f) { (this._h[e] = this._h[e] || []).push(f); return this; };
  Emitter.prototype.off = function (e, f) { var a = this._h[e]; if (a) { var i = a.indexOf(f); if (i >= 0) a.splice(i, 1); } return this; };
  Emitter.prototype.emit = function (e, a, b) { var l = this._h[e]; if (!l) return; l = l.slice(); for (var i = 0; i < l.length; i++) { try { l[i](a, b); } catch (x) { if (g.console) console.error(x); } } };
  WMC.Emitter = Emitter;

  function clonePlace(p) { return JSON.parse(JSON.stringify(p)); }
  function cloneDecos(a) { var r = new Array(a.length); for (var i = 0; i < a.length; i++) r[i] = { t: a[i].t, x: a[i].x, y: a[i].y }; return r; }

  /* ---------- World ---------- */
  function World(m) {
    Emitter.call(this);
    this.hist = []; this.hcur = 0; this.maxHist = 400; this.maxHistCost = 96e6; this.histCost = 0;
    this.rev = 0; this.waterRev = 0; this.savedPos = 0; this._tx = null; this._depth = 0;
    this.dirty = null;                 // {x0,y0,x1,y1} vùng ô đã đổi, GPU lấy bằng consumeDirty()
    this._loadMap(m);
  }
  World.prototype = Object.create(Emitter.prototype);
  World.prototype.constructor = World;

  World.fromJSON = function (j) { var m = g.WM.fromJSON(j); var w = new World(m); w.legacyZone = j.legacyZone || null; return w; };
  World.empty = function () { return new World(g.WM.empty()); };

  World.prototype._loadMap = function (m) {
    this.w = m.w; this.h = m.h;
    this.herb = m.herb && m.herb.length === m.tiles.length ? m.herb : new Uint8Array(m.tiles.length);
    this.coast = m.coast && m.coast.length === m.tiles.length ? m.coast : new Uint8Array(m.tiles.length);
    this.ruin = m.ruin && m.ruin.length === m.tiles.length ? m.ruin : new Uint8Array(m.tiles.length);
    this.volcano = m.volcano && m.volcano.length === m.tiles.length ? m.volcano : new Uint8Array(m.tiles.length);
    this.tiles = m.tiles; this.owner = m.owner; this.wallH = m.wallH && m.wallH.length === m.tiles.length ? m.wallH : new Uint8Array(m.tiles.length);   /* độ cao tường theo ô: 0 = mặc định, n = ×n/10 */
    this.places = m.places || []; this.decos = m.decos || [];
    this.spawn = m.spawn || { x: m.w >> 1, y: m.h >> 1 };
    this.countries = m.countries || g.WM.COUNTRIES.map(function (c) { return { id: c.id, name: c.name, color: c.color }; });
    this.seed = m.seed || 0; this.legacyZone = m.legacyZone || null;
    this.reindex(); this.markAll();
  };

  /* chỉ mục: deco/place theo ô + theo chunk */
  World.prototype.reindex = function () {
    var i, W = this.w;
    this.decoMap = new Map(); this.placeMap = new Map(); this.dBuckets = new Map(); this.pBuckets = new Map();
    for (i = 0; i < this.decos.length; i++) this._dIdx(this.decos[i]);
    for (i = 0; i < this.places.length; i++) this._pIdx(this.places[i]);
  };
  World.prototype._bk = function (x, y) { return ((y / CH) | 0) * 4096 + ((x / CH) | 0); };
  World.prototype._dIdx = function (d) { this.decoMap.set(d.y * this.w + d.x, d); var k = this._bk(d.x, d.y), a = this.dBuckets.get(k); if (!a) this.dBuckets.set(k, a = []); a.push(d); };
  World.prototype._dUn = function (d) { var i = d.y * this.w + d.x; if (this.decoMap.get(i) === d) this.decoMap.delete(i); var a = this.dBuckets.get(this._bk(d.x, d.y)); if (a) { var j = a.indexOf(d); if (j >= 0) a.splice(j, 1); } };
  World.prototype._pIdx = function (p) { this.placeMap.set(p.y * this.w + p.x, p); var k = this._bk(p.x, p.y), a = this.pBuckets.get(k); if (!a) this.pBuckets.set(k, a = []); a.push(p); };
  World.prototype._pUn = function (p) { var i = p.y * this.w + p.x; if (this.placeMap.get(i) === p) this.placeMap.delete(i); var a = this.pBuckets.get(this._bk(p.x, p.y)); if (a) { var j = a.indexOf(p); if (j >= 0) a.splice(j, 1); } };

  World.prototype.inb = function (x, y) { return x >= 0 && y >= 0 && x < this.w && y < this.h; };
  World.prototype.idx = function (x, y) { return y * this.w + x; };
  World.prototype.decoAt = function (x, y) { return this.decoMap.get(y * this.w + x) || null; };
  World.prototype.placeAt = function (x, y) { return this.placeMap.get(y * this.w + x) || null; };
  World.prototype.terrainAt = function (x, y) { return this.tiles[y * this.w + x]; };
  World.prototype.isBlockedCode = function (c) { return g.WM.isBlocked(c); };
  /* duyệt deco/place trong hình chữ nhật ô [x0..x1]×[y0..y1] */
  World.prototype.queryDecos = function (x0, y0, x1, y1, cb) { this._q(this.dBuckets, x0, y0, x1, y1, cb); };
  World.prototype.queryPlaces = function (x0, y0, x1, y1, cb) { this._q(this.pBuckets, x0, y0, x1, y1, cb); };
  World.prototype._q = function (B, x0, y0, x1, y1, cb) {
    var cx0 = Math.max(0, (x0 / CH) | 0), cx1 = Math.min(((this.w - 1) / CH) | 0, (x1 / CH) | 0), cy0 = Math.max(0, (y0 / CH) | 0), cy1 = Math.min(((this.h - 1) / CH) | 0, (y1 / CH) | 0);
    for (var cy = cy0; cy <= cy1; cy++) for (var cx = cx0; cx <= cx1; cx++) { var a = B.get(cy * 4096 + cx); if (!a) continue; for (var i = 0; i < a.length; i++) { var o = a[i]; if (o.x >= x0 && o.x <= x1 && o.y >= y0 && o.y <= y1) cb(o); } }
  };

  /* ---------- dirty rect cho GPU ---------- */
  World.prototype._mark = function (x, y) { var d = this.dirty; if (!d) this.dirty = { x0: x, y0: y, x1: x, y1: y }; else { if (x < d.x0) d.x0 = x; if (x > d.x1) d.x1 = x; if (y < d.y0) d.y0 = y; if (y > d.y1) d.y1 = y; } };
  World.prototype.markAll = function () { this.dirty = { x0: 0, y0: 0, x1: this.w - 1, y1: this.h - 1 }; };
  World.prototype.consumeDirty = function () { var d = this.dirty; this.dirty = null; return d; };

  /* ---------- Transaction ---------- */
  World.prototype.begin = function (name) {
    if (this._depth++ === 0) this._tx = { name: name || 'Chỉnh sửa', ops: [], cost: 0, t: Date.now() };
    return this;
  };
  World.prototype.commit = function () {
    if (this._depth === 0) return;
    if (--this._depth > 0) return;
    if (g.MSLRoadHD && g.MSLRoadHD.conflicts(this, this._tx.ops)) {
      this.cancel(); this.emit('roadConflict'); return;
    }
    var tx = this._tx; this._tx = null;
    if (!tx.ops.length) return;
    if (this.hcur < this.hist.length) { if (this.savedPos > this.hcur) this.savedPos = -1; for (var i = this.hcur; i < this.hist.length; i++) this.histCost -= this.hist[i].cost; this.hist.length = this.hcur; }
    this.hist.push(tx); this.hcur = this.hist.length; this.histCost += tx.cost;
    while (this.hist.length > 1 && (this.hist.length > this.maxHist || this.histCost > this.maxHistCost)) { this.histCost -= this.hist[0].cost; this.hist.shift(); this.hcur--; this.savedPos = Math.max(-1, this.savedPos - 1); }
    this.rev++;
    this.emit('history'); this.emit('change', 'commit');
  };
  /* huỷ transaction đang mở (hoàn tác các op đã ghi mà không đưa vào lịch sử) */
  World.prototype.cancel = function () {
    if (!this._tx) { this._depth = 0; return; }
    var tx = this._tx; this._tx = null; this._depth = 0;
    for (var i = tx.ops.length - 1; i >= 0; i--) this._revert(tx.ops[i]);
    this.emit('change', 'cancel');
  };
  World.prototype.transact = function (name, fn) { this.begin(name); try { return fn(this); } finally { this.commit(); } };
  World.prototype._rec = function (op, cost) { if (this._tx) { this._tx.ops.push(op); this._tx.cost += cost || 64; } return op; };
  World.prototype._auto = function () { if (!this._tx) { this.begin('Chỉnh sửa'); return true; } return false; };
  World.prototype._arrOp = function (k) {
    var ops = this._tx.ops, last = ops[ops.length - 1];
    if (last && last.k === k) return last;
    var o = { k: k, idx: [], old: [], neu: [] }; ops.push(o); return o;
  };

  /* ---------- Mutators (đều ghi vào transaction) ---------- */
  World.prototype.setTile = function (x, y, code) { return this.setTileI(y * this.w + x, code); };
  World.prototype.setTileI = function (i, code, variant) {
    var old = this.tiles[i], id = code === g.WM.tIndex.rock ? variant || 0 : 0;
    var herbId = code === g.WM.tIndex.herb && Number.isInteger(variant) && variant>=1 && variant<=24 ? variant : 0;
    var coastId = code === g.WM.tIndex.water && Number.isInteger(variant) && variant>=1 && variant<=13 ? variant : 0;
    var ruinId = code === g.WM.tIndex.ruin && Number.isInteger(variant) && variant>=1 && variant<=24 ? variant : 0;
    if(old===code && this.coast[i]===coastId && this.herb[i]===herbId && this.ruin[i]===ruinId && this.volcano[i]===id) return false;
    var a=this._auto();
    if(this.volcano[i]!==id){
      var op=this._arrOp('volcano');
      op.idx.push(i); op.old.push(this.volcano[i]); op.neu.push(id); this._tx.cost+=12;
      this.volcano[i]=id;
    }
    if(this.herb[i]!==herbId){
      var op=this._arrOp('herb');
      op.idx.push(i); op.old.push(this.herb[i]); op.neu.push(herbId); this._tx.cost+=12;
      this.herb[i]=herbId;
    }
    if(this.coast[i]!==coastId){
      var op=this._arrOp('coast');
      op.idx.push(i); op.old.push(this.coast[i]); op.neu.push(coastId); this._tx.cost+=12;
      this.coast[i]=coastId;
    }
    if(this.ruin[i]!==ruinId){
      var op=this._arrOp('ruin');
      op.idx.push(i); op.old.push(this.ruin[i]); op.neu.push(ruinId); this._tx.cost+=12;
      this.ruin[i]=ruinId;
    }
    var o = this._arrOp('tiles'); o.idx.push(i); o.old.push(old); o.neu.push(code); this._tx.cost += 12;
    if (old === g.WM.tIndex.water || code === g.WM.tIndex.water) this.waterRev++;
    this.tiles[i] = code; this._mark(i % this.w, (i / this.w) | 0);
    if (a) this.commit(); return true;
  };
  /* độ cao tường riêng của 1 ô (hệ số 0.3..6, 0 = dùng mặc định chung). Ghi vào transaction như tile/owner. */
  World.prototype.setWallHI = function (i, v) {
    v = v ? Math.max(5, Math.min(60, Math.round(v * 10))) : 0;
    var old = this.wallH[i]; if (old === v) return false;
    var a = this._auto(); var o = this._arrOp('wh'); o.idx.push(i); o.old.push(old); o.neu.push(v); this._tx.cost += 12;
    this.wallH[i] = v; this._mark(i % this.w, (i / this.w) | 0);
    if (a) this.commit(); return true;
  };
  World.prototype.wallHAt = function (x, y) { return (this.wallH[y * this.w + x] || 0) / 10; };
  World.prototype.setOwner = function (x, y, id) { return this.setOwnerI(y * this.w + x, id); };
  World.prototype.setOwnerI = function (i, id) {
    var old = this.owner[i]; if (old === id) return false;
    var a = this._auto(); var o = this._arrOp('owner'); o.idx.push(i); o.old.push(old); o.neu.push(id); this._tx.cost += 12;
    this.owner[i] = id; this._mark(i % this.w, (i / this.w) | 0);
    if (a) this.commit(); return true;
  };
  World.prototype.addDeco = function (t, x, y) {
    if(g.MSLHome16&&!g.MSLHome16.fits(this,t,x,y))return null;
    if (!this.inb(x, y) || this.decoAt(x, y)) return null;
    var a = this._auto(), d = { t: t, x: x, y: y }; this.decos.push(d); this._dIdx(d); this._rec({ k: 'dadd', d: d }); this.emit('change', 'decos'); if (a) this.commit(); return d;
  };
  World.prototype.removeDeco = function (d) {
    var j = this.decos.indexOf(d); if (j < 0) return false;
    var a = this._auto(); this.decos.splice(j, 1); this._dUn(d); this._rec({ k: 'ddel', d: d }); this.emit('change', 'decos'); if (a) this.commit(); return true;
  };
  World.prototype.moveDeco = function (d, x, y) {
    if(g.MSLHome16&&!g.MSLHome16.fits(this,d.t,x,y,d))return false;
    if (!this.inb(x, y) || (d.x === x && d.y === y)) return false; var o = this.decoAt(x, y); if (o && o !== d) return false;
    var a = this._auto(), ox = d.x, oy = d.y; this._dUn(d); d.x = x; d.y = y; this._dIdx(d); this._rec({ k: 'dmove', d: d, ox: ox, oy: oy, nx: x, ny: y }); this.emit('change', 'decos'); if (a) this.commit(); return true;
  };
  World.prototype.addPlace = function (p) {
    var a = this._auto(); this.places.push(p); this._pIdx(p); this._rec({ k: 'padd', p: p }, 400); this.emit('change', 'places'); if (a) this.commit(); return p;
  };
  World.prototype.removePlace = function (p) {
    var j = this.places.indexOf(p); if (j < 0) return false;
    var a = this._auto(); this.places.splice(j, 1); this._pUn(p); this._rec({ k: 'pdel', p: p }, 400); this.emit('change', 'places'); if (a) this.commit(); return true;
  };
  /* patch = {field: value}; value === undefined => xoá field. Chỉ ghi các field thật sự đổi. */
  World.prototype.editPlace = function (p, patch) {
    var before = {}, after = {}, n = 0, k;
    for (k in patch) { var nv = patch[k], ov = p[k]; if (JSON.stringify(nv) === JSON.stringify(ov)) continue; before[k] = ov === undefined ? undefined : JSON.parse(JSON.stringify(ov)); after[k] = nv === undefined ? undefined : JSON.parse(JSON.stringify(nv)); n++; }
    if (!n) return false;
    var a = this._auto(); this._applyPlaceFields(p, after); this._rec({ k: 'pedit', p: p, before: before, after: after }, 300); this.emit('change', 'places'); if (a) this.commit(); return true;
  };
  World.prototype._applyPlaceFields = function (p, f) {
    var mv = ('x' in f) || ('y' in f); if (mv) this._pUn(p);
    for (var k in f) { if (f[k] === undefined) delete p[k]; else p[k] = JSON.parse(JSON.stringify(f[k])); }
    if (mv) this._pIdx(p);
  };
  World.prototype.setSpawn = function (x, y) {
    if (this.spawn.x === x && this.spawn.y === y) return false;
    var a = this._auto(), old = { x: this.spawn.x, y: this.spawn.y }; this.spawn = { x: x, y: y }; this._rec({ k: 'spawn', old: old, neu: { x: x, y: y } }); this.emit('change', 'spawn'); if (a) this.commit(); return true;
  };

  /* thay toàn bộ (random / nhập file / lấy từ GitHub) — 1 bước Undo duy nhất */
  World.prototype.snapshotState = function () {
    return { w: this.w, h: this.h, tiles: this.tiles.slice(), owner: this.owner.slice(), volcano: this.volcano.slice(), coast: this.coast.slice(), herb: this.herb.slice(), ruin: this.ruin.slice(), wallH: this.wallH.slice(), places: this.places.map(clonePlace), decos: cloneDecos(this.decos), spawn: { x: this.spawn.x, y: this.spawn.y }, countries: JSON.parse(JSON.stringify(this.countries)), seed: this.seed };
  };
  World.prototype._loadState = function (S) {
    this.w = S.w; this.h = S.h; this.volcano = S.volcano ? S.volcano.slice() : new Uint8Array(S.tiles.length); this.coast = S.coast ? S.coast.slice() : new Uint8Array(S.tiles.length); this.herb = S.herb ? S.herb.slice() : new Uint8Array(S.tiles.length); this.ruin = S.ruin ? S.ruin.slice() : new Uint8Array(S.tiles.length); this.tiles = S.tiles.slice(); this.owner = S.owner.slice(); this.wallH = S.wallH ? S.wallH.slice() : new Uint8Array(S.tiles.length); this.places = S.places.map(clonePlace); this.decos = cloneDecos(S.decos);
    this.spawn = { x: S.spawn.x, y: S.spawn.y }; this.countries = JSON.parse(JSON.stringify(S.countries)); this.seed = S.seed || 0;
    this.reindex(); this.markAll(); this.emit('reset');
  };
  World.prototype.replaceAll = function (m, name) {
    var a = this._auto(), before = this.snapshotState();
    this._loadMap({ w: m.w, h: m.h, tiles: m.tiles, owner: m.owner, volcano: m.volcano, coast: m.coast, herb: m.herb, ruin: m.ruin, wallH: m.wallH, places: m.places, decos: m.decos, spawn: m.spawn, countries: m.countries || this.countries, seed: m.seed, legacyZone: this.legacyZone });
    var after = this.snapshotState();
    this._rec({ k: 'snap', a: before, b: after }, this.w * this.h * 4 + 4000); this._tx.name = name || this._tx.name; this.emit('reset'); this.emit('change', 'reset'); if (a) this.commit();
  };
  /* đổi riêng tile+owner theo snapshot cục bộ (dùng cho random địa hình giữ nguyên địa điểm) */
  World.prototype.replaceTerrain = function (tiles, owner, name) {
    this.begin(name || 'Thay địa hình');
    var o1 = this._arrOp('tiles'), o2, i, n = this.w * this.h;
    for (i = 0; i < n; i++) if (this.tiles[i] !== tiles[i]) { o1.idx.push(i); o1.old.push(this.tiles[i]); o1.neu.push(tiles[i]); this.tiles[i] = tiles[i]; }
    if (owner) { this._tx.ops.push(o2 = { k: 'owner', idx: [], old: [], neu: [] }); for (i = 0; i < n; i++) if (this.owner[i] !== owner[i]) { o2.idx.push(i); o2.old.push(this.owner[i]); o2.neu.push(owner[i]); this.owner[i] = owner[i]; } }
    for (i=0;i<n;i++) if(this.herb[i] && tiles[i]!==g.WM.tIndex.herb) this.setTileI(i,tiles[i]);
    for (i=0;i<n;i++) if(this.coast[i] && tiles[i]!==g.WM.tIndex.water) this.setTileI(i,tiles[i]);
    for (i=0;i<n;i++) if(this.ruin[i] && tiles[i]!==g.WM.tIndex.ruin) this.setTileI(i,tiles[i]);
    for (i=0;i<n;i++) if(this.volcano[i] && tiles[i]!==g.WM.tIndex.rock) this.setTileI(i,tiles[i]);
    if(o1.idx.length)this.waterRev++;
    this._tx.cost += (o1.idx.length + (o2 ? o2.idx.length : 0)) * 12; this.markAll(); this.emit('change', 'tiles'); this.commit();
  };

  /* ---------- Apply / Revert ---------- */
  World.prototype._apply = function (o) {   // làm lại
    var i, W = this.w;
    switch (o.k) {
      case 'tiles': this.waterRev++; for (i = 0; i < o.idx.length; i++) { this.tiles[o.idx[i]] = o.neu[i]; this._mark(o.idx[i] % W, (o.idx[i] / W) | 0); } break;
      case 'owner': for (i = 0; i < o.idx.length; i++) { this.owner[o.idx[i]] = o.neu[i]; this._mark(o.idx[i] % W, (o.idx[i] / W) | 0); } break;
      case 'herb': for (i = 0; i < o.idx.length; i++) { this.herb[o.idx[i]] = o.neu[i]; this._mark(o.idx[i] % W, (o.idx[i] / W) | 0); } break;
      case 'coast': for (i = 0; i < o.idx.length; i++) { this.coast[o.idx[i]] = o.neu[i]; this._mark(o.idx[i] % W, (o.idx[i] / W) | 0); } break;
      case 'ruin': for (i = 0; i < o.idx.length; i++) { this.ruin[o.idx[i]] = o.neu[i]; this._mark(o.idx[i] % W, (o.idx[i] / W) | 0); } break;
      case 'volcano': for (i = 0; i < o.idx.length; i++) { this.volcano[o.idx[i]] = o.neu[i]; this._mark(o.idx[i] % W, (o.idx[i] / W) | 0); } break;
      case 'wh': for (i = 0; i < o.idx.length; i++) { this.wallH[o.idx[i]] = o.neu[i]; this._mark(o.idx[i] % W, (o.idx[i] / W) | 0); } break;
      case 'dadd': this.decos.push(o.d); this._dIdx(o.d); break;
      case 'ddel': i = this.decos.indexOf(o.d); if (i >= 0) this.decos.splice(i, 1); this._dUn(o.d); break;
      case 'dmove': this._dUn(o.d); o.d.x = o.nx; o.d.y = o.ny; this._dIdx(o.d); break;
      case 'padd': this.places.push(o.p); this._pIdx(o.p); break;
      case 'pdel': i = this.places.indexOf(o.p); if (i >= 0) this.places.splice(i, 1); this._pUn(o.p); break;
      case 'pedit': this._applyPlaceFields(o.p, o.after); break;
      case 'spawn': this.spawn = { x: o.neu.x, y: o.neu.y }; break;
      case 'snap': this._loadState(o.b); break;
    }
  };
  World.prototype._revert = function (o) {  // hoàn tác
    var i, W = this.w;
    switch (o.k) {
      case 'tiles': this.waterRev++; for (i = o.idx.length - 1; i >= 0; i--) { this.tiles[o.idx[i]] = o.old[i]; this._mark(o.idx[i] % W, (o.idx[i] / W) | 0); } break;
      case 'owner': for (i = o.idx.length - 1; i >= 0; i--) { this.owner[o.idx[i]] = o.old[i]; this._mark(o.idx[i] % W, (o.idx[i] / W) | 0); } break;
      case 'herb': for (i = o.idx.length - 1; i >= 0; i--) { this.herb[o.idx[i]] = o.old[i]; this._mark(o.idx[i] % W, (o.idx[i] / W) | 0); } break;
      case 'coast': for (i = o.idx.length - 1; i >= 0; i--) { this.coast[o.idx[i]] = o.old[i]; this._mark(o.idx[i] % W, (o.idx[i] / W) | 0); } break;
      case 'ruin': for (i = o.idx.length - 1; i >= 0; i--) { this.ruin[o.idx[i]] = o.old[i]; this._mark(o.idx[i] % W, (o.idx[i] / W) | 0); } break;
      case 'volcano': for (i = o.idx.length - 1; i >= 0; i--) { this.volcano[o.idx[i]] = o.old[i]; this._mark(o.idx[i] % W, (o.idx[i] / W) | 0); } break;
      case 'wh': for (i = o.idx.length - 1; i >= 0; i--) { this.wallH[o.idx[i]] = o.old[i]; this._mark(o.idx[i] % W, (o.idx[i] / W) | 0); } break;
      case 'dadd': i = this.decos.indexOf(o.d); if (i >= 0) this.decos.splice(i, 1); this._dUn(o.d); break;
      case 'ddel': this.decos.push(o.d); this._dIdx(o.d); break;
      case 'dmove': this._dUn(o.d); o.d.x = o.ox; o.d.y = o.oy; this._dIdx(o.d); break;
      case 'padd': i = this.places.indexOf(o.p); if (i >= 0) this.places.splice(i, 1); this._pUn(o.p); break;
      case 'pdel': this.places.push(o.p); this._pIdx(o.p); break;
      case 'pedit': this._applyPlaceFields(o.p, o.before); break;
      case 'spawn': this.spawn = { x: o.old.x, y: o.old.y }; break;
      case 'snap': this._loadState(o.a); break;
    }
  };
  World.prototype.canUndo = function () { return this._depth === 0 && this.hcur > 0; };
  World.prototype.canRedo = function () { return this._depth === 0 && this.hcur < this.hist.length; };
  World.prototype.undo = function () {
    if (!this.canUndo()) return null; var tx = this.hist[--this.hcur];
    for (var i = tx.ops.length - 1; i >= 0; i--) this._revert(tx.ops[i]);
    this.rev++; this.emit('history'); this.emit('change', 'undo'); return tx.name;
  };
  World.prototype.redo = function () {
    if (!this.canRedo()) return null; var tx = this.hist[this.hcur++];
    for (var i = 0; i < tx.ops.length; i++) this._apply(tx.ops[i]);
    this.rev++; this.emit('history'); this.emit('change', 'redo'); return tx.name;
  };
  World.prototype.jumpTo = function (n) { n = Math.max(0, Math.min(this.hist.length, n)); while (this.hcur > n) this.undo(); while (this.hcur < n) this.redo(); };
  World.prototype.markSaved = function () { this.savedPos = this.hcur; this.emit('history'); };
  World.prototype.isDirty = function () { return this.hcur !== this.savedPos; };
  World.prototype.clearHistory = function () { this.savedPos = this.savedPos === this.hcur ? 0 : -1; this.hist = []; this.hcur = 0; this.histCost = 0; this.emit('history'); };
  /* xuất JSON (tương thích WM.toJSON) */
  World.prototype.toJSON = function () { var j = g.WM.toJSON(this); if (this.legacyZone) j.legacyZone = this.legacyZone; return j; };

  WMC.World = World;

  /* ---------- Tiện ích hình học iso (TW=64, TH=32) ---------- */
  WMC.TW = 64; WMC.TH = 32;
  WMC.wx = function (x, y) { return (x - y) * 32; };
  WMC.wy = function (x, y) { return (x + y) * 16; };
  /* ô chứa điểm world (X,Y) — dùng tâm ô tại (wx, wy+16) */
  WMC.cellAtWorld = function (X, Y) { var a = X / 32, b = Y / 16, gx = (a + b) / 2, gy = (b - a) / 2; return { x: Math.floor(gx), y: Math.floor(gy), gx: gx, gy: gy }; };
})(typeof window != 'undefined' ? window : globalThis);
