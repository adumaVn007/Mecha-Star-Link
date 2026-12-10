/* msl-world.js — Cloudflare Worker + Durable Object cho Vân Giáp (giai đoạn 1).
   Chức năng: thế giới chung tối đa 50 người, đồng bộ vị trí + tên + quốc gia, chat thế giới.
   KHÔNG đụng save, linh thạch, vật phẩm. Server chỉ nhận: hi / mv / chat. Không lưu gì xuống đĩa. */
const MAX = 50, W = 300, H = 600;
const MV_MIN_MS = 90, CHAT_MIN_MS = 1500, CHAT_MAX = 120;
const ORIGINS = ['https://mecha-star-link.pages.dev', 'https://adumavn007.github.io'];

function okOrigin(o) {
  if (!o) return true; /* công cụ không gửi Origin (test) */
  if (ORIGINS.indexOf(o) >= 0) return true;
  if (/^https:\/\/[a-z0-9-]+\.mecha-star-link\.pages\.dev$/.test(o)) return true; /* bản preview */
  return /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(o);
}
const cors = { 'Access-Control-Allow-Origin': '*', 'Content-Type': 'application/json; charset=utf-8' };
const txt = (s, n, d) => { s = String(s == null ? '' : s).replace(/[\u0000-\u001f\u007f<>&"'\\]/g, '').replace(/\s+/g, ' ').trim().slice(0, n); return s || d || ''; };
const ci = (v, lo, hi) => { v = Math.round(+v); return isFinite(v) ? Math.max(lo, Math.min(hi, v)) : null; };
const pub = a => ({ id: a.id, name: a.name, c: a.c, x: a.x, y: a.y });

export default {
  async fetch(req, env) {
    const url = new URL(req.url), stub = env.WORLD.get(env.WORLD.idFromName('world-1'));
    if (url.pathname === '/ws') {
      if (req.headers.get('Upgrade') !== 'websocket') return new Response('Cần kết nối WebSocket', { status: 426 });
      if (!okOrigin(req.headers.get('Origin'))) return new Response('Origin không được phép', { status: 403 });
      return stub.fetch(req);
    }
    if (url.pathname === '/health') {
      const r = await stub.fetch(new Request(url.origin + '/count'));
      return new Response(await r.text(), { headers: cors });
    }
    return new Response('MSL world server OK', { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
  }
};

export class World {
  constructor(state, env) {
    this.ctx = state;
    this.ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong')); /* giữ kết nối, không đánh thức DO */
  }
  peers() {
    return this.ctx.getWebSockets().map(ws => ({ ws, a: ws.deserializeAttachment() })).filter(p => p.a && p.a.joined);
  }
  bcast(obj, except) {
    const s = JSON.stringify(obj);
    this.peers().forEach(p => { if (p.ws !== except) { try { p.ws.send(s); } catch (e) {} } });
  }
  async fetch(req) {
    const url = new URL(req.url), n = this.ctx.getWebSockets().length;
    if (url.pathname === '/count') return new Response(JSON.stringify({ online: this.peers().length, max: MAX }), { headers: cors });
    if (n >= MAX) return new Response('Server đầy (' + MAX + '/' + MAX + ')', { status: 503 });
    const pair = new WebSocketPair(), c = pair[0], s = pair[1];
    this.ctx.acceptWebSocket(s);
    s.serializeAttachment({ joined: false });
    return new Response(null, { status: 101, webSocket: c });
  }
  webSocketMessage(ws, raw) {
    if (typeof raw !== 'string' || raw.length > 400) return;
    let m; try { m = JSON.parse(raw); } catch (e) { return; }
    if (!m || typeof m !== 'object') return;
    let a = ws.deserializeAttachment() || {}; const now = Date.now();
    if (m.t === 'hi') {
      if (a.joined) return;
      const pid = txt(m.pid, 40), x = ci(m.x, 0, W - 1), y = ci(m.y, 0, H - 1);
      if (!pid || x === null || y === null) return ws.close(4001, 'Dữ liệu không hợp lệ');
      this.peers().forEach(p => { if (p.a.pid === pid) { try { p.ws.close(4000, 'Đăng nhập ở nơi khác'); } catch (e) {} } });
      a = { joined: true, id: crypto.randomUUID().slice(0, 8), pid, name: txt(m.name, 20, 'Vô danh'), c: ci(m.c, 0, 3) || 0, x, y, lm: 0, lc: 0 };
      ws.serializeAttachment(a);
      const others = this.peers().filter(p => p.ws !== ws && p.a.pid !== pid).map(p => pub(p.a));
      ws.send(JSON.stringify({ t: 'welcome', id: a.id, players: others, online: others.length + 1, max: MAX }));
      this.bcast({ t: 'join', p: pub(a) }, ws);
      return;
    }
    if (!a.joined) return;
    if (m.t === 'mv') {
      if (now - a.lm < MV_MIN_MS) return;
      const x = ci(m.x, 0, W - 1), y = ci(m.y, 0, H - 1);
      if (x === null || y === null || (x === a.x && y === a.y)) return;
      a.x = x; a.y = y; a.lm = now; ws.serializeAttachment(a);
      this.bcast({ t: 'mv', id: a.id, x, y }, ws);
    } else if (m.t === 'chat') {
      const text = txt(m.text, CHAT_MAX);
      if (!text) return;
      if (now - a.lc < CHAT_MIN_MS) return ws.send(JSON.stringify({ t: 'err', msg: 'Bạn gửi tin quá nhanh.' }));
      a.lc = now; ws.serializeAttachment(a);
      this.bcast({ t: 'chat', id: a.id, name: a.name, c: a.c, text, ts: now });
    } else if (m.t === 'name') { /* đổi tên/quốc gia sau khi tạo nhân vật */
      a.name = txt(m.name, 20, a.name); a.c = ci(m.c, 0, 3) || 0; ws.serializeAttachment(a);
      this.bcast({ t: 'info', id: a.id, name: a.name, c: a.c }, ws);
    }
  }
  webSocketClose(ws) {
    const a = ws.deserializeAttachment();
    try { ws.close(1000, 'bye'); } catch (e) {}
    if (a && a.joined) this.bcast({ t: 'leave', id: a.id }, ws);
  }
  webSocketError(ws) { this.webSocketClose(ws); }
}
