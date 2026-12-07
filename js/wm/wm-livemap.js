/* wm-livemap.js — "Địa hình sống" trên BẢN ĐỒ THẬT (patch-6): quản lý các ô sống theo từng ô worldmap.
   Logic thuần (không DOM) → chạy được ở Studio, game và Node (test tất định / port sang backend).
   Mỗi ô worldmap = 1 ô sống (WML.makeCell): độ phì, trạng thái, tài nguyên, vật thể, nhật ký. Chỉ tạo ô khi cần (ô đang nhìn thấy), rồi "tua" từ ngày 0 tới ngày hiện tại
   → cùng (seed, ngày, loại đất, ô) luôn ra cùng kết quả, KHÔNG phụ thuộc thứ tự tạo ô. Sự kiện ép tay được ghi lại để phát lại khi dựng lại ô.
   Không ghi gì vào file bản đồ (file map chỉ giữ baseline; trạng thái sống thuộc backend sau này — xem claude/msl-worldmap-live-ops-draft.md). */
(function (g) {
  'use strict';
  var WML = g.WML || (typeof require === 'function' ? require('./wm-living.js') : null);
  if (!WML) return;

  /* date() được gọi hàng trăm lần/ô khi tua → nhớ kết quả theo (lịch, ngày). Bọc 1 lần. */
  if (!WML._dateMemo) {
    var raw = WML.date, memo = {};
    WML.date = function (d) { var k = (WML.REAL ? 'r' : 'g') + (d | 0), o = memo[k]; if (o) return o; if (Object.keys(memo).length > 4000) memo = {}; return (memo[k] = raw(d)); };
    WML._dateMemo = true;
  }

  /* opt: { seed, w, h, keyAt(x,y) → khoá WML.TERRAIN hoặc null (ô không mô phỏng: nước, tường), onEvent(cell, ev, day) } */
  function MapSim(opt) {
    this.seed = (opt && opt.seed) | 0; this.w = opt.w; this.h = opt.h; this.keyAt = opt.keyAt; this.onEvent = opt.onEvent || null;
    this.day = 0; this.cells = new Map(); this.forced = new Map(); this.events = []; this._ek = new Set(); this.budget = 1e9;
  }
  WML.MapSim = MapSim;
  var P = MapSim.prototype;

  P.idx = function (x, y) { return y * this.w + x; };
  /* xoá bộ nhớ ô (đổi seed / lùi ngày / sửa địa hình) — sự kiện ép tay vẫn giữ để phát lại */
  P.clear = function () { this.cells.clear(); this.events = []; this._ek = new Set(); };
  P.setSeed = function (s) { s = s | 0; if (s !== this.seed) { this.seed = s; this.clear(); } };
  /* đặt ngày: tiến thì tua các ô đã có tới ngày mới; lùi thì xoá cache (ô dựng lại khi cần) */
  P.setDay = function (d) {
    d = Math.max(0, d | 0); if (d === this.day) return;
    if (d < this.day) { this.day = d; this.clear(); return; }
    this.day = d; var me = this; this.cells.forEach(function (c) { me._advance(c, d); });
  };
  P.invalidate = function (x, y) { this.cells.delete(this.idx(x, y)); };   /* đổi loại đất của 1 ô → dựng lại */

  P._logEv = function (c, ev, day) {
    if (day < this.day - 30) return;   /* chỉ nhật ký "gần đây" — không tràn sự kiện cũ khi tua từ ngày 0 */
    var k = c.x + ',' + c.y + ',' + day + ',' + ev.id; if (this._ek.has(k)) return; this._ek.add(k);
    this.events.push({ day: day, x: c.x, y: c.y, id: ev.id, name: ev.name }); if (this.events.length > 300) { var o = this.events.shift(); this._ek.delete(o.x + ',' + o.y + ',' + o.day + ',' + o.id); }
    if (this.onEvent) this.onEvent(c, ev, day);
  };
  P._advance = function (c, to) {
    var fl = this.forced.get(this.idx(c.x, c.y)), d, ev, j;
    for (d = c.lastDay + 1; d <= to; d++) {
      ev = WML.stepCell(c, d); if (ev) this._logEv(c, ev, d);
      if (fl) for (j = 0; j < fl.length; j++) if (fl[j].day === d) { var e2 = WML.EVENT[fl[j].id]; if (e2) { WML.applyEvent(c, e2, d); this._logEv(c, e2, d); } }
    }
    if (c.lastDay < to) c.lastDay = to;
  };
  /* lấy ô sống tại (x,y); null nếu ô không mô phỏng. create=false: chỉ lấy ô đã có (dùng khi vẽ có giới hạn ngân sách) */
  P.get = function (x, y, create) {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return null;
    var i = this.idx(x, y), c = this.cells.get(i);
    if (c) { var kk = this.keyAt(x, y); if (kk === c.terrain) return c; this.cells.delete(i); c = null; if (!kk) return null; }   /* đất đổi (vẽ lại ô) → dựng lại ô */
    if (create === false || this.budget <= 0) return null;
    var key = this.keyAt(x, y); if (!key) return null; this.budget--;
    c = WML.makeCell(x, y, key, this.seed); c.cd = {}; this.cells.set(i, c); this._advance(c, this.day); return c;
  };
  /* ép sự kiện lên ô ở ngày hiện tại (và nhớ để phát lại khi dựng lại) */
  P.force = function (x, y, evId) {
    var e = WML.EVENT[evId], c = this.get(x, y, true); if (!e || !c) return null;
    var i = this.idx(x, y), a = this.forced.get(i); if (!a) this.forced.set(i, a = []); a.push({ day: this.day, id: evId });
    WML.applyEvent(c, e, this.day); this._logEv(c, e, this.day); return c;
  };
  P.clearForced = function () { this.forced.clear(); this.clear(); };
  /* chữ ký tất định của 1 hình chữ nhật ô (đã dựng đủ ô trong đó) — dùng cho test */
  P.signature = function (x0, y0, x1, y1) {
    var cells = [], x, y, c, sv = this.budget; this.budget = 1e9;
    for (y = y0; y <= y1; y++) for (x = x0; x <= x1; x++) { c = this.get(x, y, true); if (c) cells.push(c); }
    this.budget = sv; return WML.signature({ cells: cells });
  };
})(typeof window !== 'undefined' ? window : globalThis);
