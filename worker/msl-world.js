/* msl-world.js — Cloudflare Worker + Durable Object cho Vân Giáp.
   (1) World: thế giới chung tối đa 50 người, đồng bộ vị trí + tên + quốc gia, chat thế giới (giữ nguyên, không lưu đĩa).
   (2) Accounts: tài khoản + lưu tiến trình (/api/register, login, logout, password, me, save). Mật khẩu băm PBKDF2, không lưu mật khẩu thô. */
import { econ, econInit, data as gameData } from './msl-econ.js';
import { checkSave, suspicious } from './msl-guard.js';
import { evInit, evLoad, evHandle, evWelcome, electHost } from './msl-events.js';
import { clan, clanInit } from './msl-clan.js';
import { stall, stallInit } from './msl-stall.js';
import { social, socialInit } from './msl-social.js';
import { noticeInit, noticeHandle } from './msl-notice.js';
const MAX = 50, W = 300, H = 600, IP_MAX = 10, BIG_MSG = 200000;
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

/* ===== API tài khoản: CORS + chuyển tiếp vào Durable Object Accounts ===== */
const J = (o, st, h) => new Response(JSON.stringify(o), { status: st || 200, headers: h || cors });
async function api(req, env) {
  const o = req.headers.get('Origin');
  if (!okOrigin(o)) return J({ err: 'Origin không được phép.' }, 403);
  const h = { 'Access-Control-Allow-Origin': o || '*', 'Access-Control-Allow-Headers': 'Content-Type, Authorization', 'Access-Control-Allow-Methods': 'GET, POST, PUT, OPTIONS', 'Access-Control-Max-Age': '86400', 'Vary': 'Origin', 'Cache-Control': 'no-store', 'Content-Type': 'application/json; charset=utf-8' };
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: h });
  if ((+req.headers.get('Content-Length') || 0) > 2000000) return J({ err: 'Dữ liệu quá lớn.' }, 413, h);
  let body;
  if (req.method !== 'GET' && req.method !== 'HEAD') { body = await req.text(); if (body.length > 2000000) return J({ err: 'Dữ liệu quá lớn.' }, 413, h); }
  const stub = env.ACCT.get(env.ACCT.idFromName('accounts-1'));
  try {
    const r = await stub.fetch(new Request(req.url, { method: req.method, body, headers: { 'Authorization': req.headers.get('Authorization') || '', 'X-IP': req.headers.get('CF-Connecting-IP') || '' } }));
    return new Response(r.body, { status: r.status, headers: h });
  } catch (e) { return J({ err: 'Lỗi máy chủ.' }, 500, h); }
}

async function notice(req, env) {
  const o = req.headers.get('Origin');
  if (!okOrigin(o)) return J({ err: 'Origin không được phép.' }, 403);
  const h = { 'Access-Control-Allow-Origin': o || '*', 'Access-Control-Allow-Headers': 'Content-Type, Authorization', 'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS', 'Vary': 'Origin', 'Cache-Control': 'no-store', 'Content-Type': 'application/json; charset=utf-8' };
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: h });
  if ((+req.headers.get('Content-Length') || 0) > 4000) return J({ err: 'Dữ liệu quá lớn.' }, 413, h);
  const body = req.method === 'POST' ? (await req.text()).slice(0, 4000) : undefined;
  const stub = env.WORLD.get(env.WORLD.idFromName('world-1'));
  const r = await stub.fetch(new Request(req.url, { method: req.method, body, headers: { 'Authorization': req.headers.get('Authorization') || '', 'X-IP': req.headers.get('CF-Connecting-IP') || '' } }));
  return new Response(r.body, { status: r.status, headers: h });
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (url.pathname === '/api/notice') return notice(req, env);
    if (url.pathname.indexOf('/api/') === 0) return api(req, env);
    const stub = env.WORLD.get(env.WORLD.idFromName('world-1'));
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
    this.env = env; noticeInit(state.storage.sql); evInit(state.storage.sql); this.ev = evLoad(state.storage.sql);
  }
  peers() {
    return this.ctx.getWebSockets().map(ws => ({ ws, a: ws.deserializeAttachment() })).filter(p => p.a && p.a.joined);
  }
  bcast(obj, except) {
    const s = JSON.stringify(obj);
    this.peers().forEach(p => { if (p.ws !== except) { try { p.ws.send(s); } catch (e) {} } });
  }
  async fetch(req) {
    const url = new URL(req.url);
    if (url.pathname === '/api/notice') return noticeHandle(req, this.ctx.storage.sql, this.env, o => this.bcast(o));
    if (url.pathname === '/count') return new Response(JSON.stringify({ online: this.peers().length, max: MAX }), { headers: cors });
    /* dọn kết nối treo không gửi 'hi' và giới hạn số kết nối mỗi IP */
    const ip = req.headers.get('CF-Connecting-IP') || '?', now = Date.now();
    let live = 0, same = 0;
    for (const w of this.ctx.getWebSockets()) {
      const at = w.deserializeAttachment() || {};
      if (!at.joined && now - (at.at || 0) > 10000) { try { w.close(4002, 'Hết thời gian chờ'); } catch (e) {} continue; }
      live++; if (at.ip === ip) same++;
    }
    if (same >= IP_MAX) return new Response('Quá nhiều kết nối từ một địa chỉ', { status: 429 });
    if (live >= MAX) return new Response('Server đầy (' + MAX + '/' + MAX + ')', { status: 503 });
    const pair = new WebSocketPair(), c = pair[0], s = pair[1];
    this.ctx.acceptWebSocket(s);
    s.serializeAttachment({ joined: false, at: now, ip });
    return new Response(null, { status: 101, webSocket: c });
  }
  /* ===== Du Hí Quán: ghép phòng và chuyển tiếp nước đi ===== */
  pvpMatch(g, force) {
    const need = g === 'mj' ? 4 : 2, L = this.peers().filter(p => p.a.q === g).slice(0, need);
    if (L.length < need && !(force && L.length > 1)) return L.forEach(p => p.ws.send(JSON.stringify({ t: 'pwait', n: L.length })));
    const room = crypto.randomUUID().slice(0, 8), seed = crypto.getRandomValues(new Uint32Array(1))[0], names = L.map(p => p.a.name);
    L.forEach((p, seat) => { p.ws.serializeAttachment(Object.assign(p.a, { q: null, room, seat })); p.ws.send(JSON.stringify({ t: 'pm', room, seat, seed, names })); });
  }
  pvpLeave(ws) {
    const a = ws.deserializeAttachment(); if (!a || (!a.q && !a.room)) return;
    if (a.room) this.peers().forEach(p => { if (p.ws !== ws && p.a.room === a.room) { try { p.ws.send(JSON.stringify({ t: 'pleft', seat: a.seat })); } catch (e) {} } });
    a.q = a.room = null; ws.serializeAttachment(a);
  }
  /* hỏi Durable Object Accounts xem token thuộc tài khoản nào, đồng thời gắn mã trong thế giới cho tài khoản đó */
  async verify(tok, wid) {
    if (!/^[0-9a-f]{64}$/.test(tok || '')) return null;
    try {
      const stub = this.env.ACCT.get(this.env.ACCT.idFromName('accounts-1'));
      const r = await stub.fetch('https://internal/internal/ws', { method: 'POST', headers: { Authorization: 'Bearer ' + tok }, body: JSON.stringify({ wid }) });
      return r.ok ? (await r.json()).k : null;
    } catch (e) { return null; }
  }
  async webSocketMessage(ws, raw) {
    if (typeof raw !== 'string' || raw.length > BIG_MSG) return;
    let m; try { m = JSON.parse(raw); } catch (e) { return; }
    if (!m || typeof m !== 'object') return;
    if (raw.length > 400 && ['evseed', 'evadd', 'evmv'].indexOf(m.t) < 0) return;
    let a = ws.deserializeAttachment() || {}; const now = Date.now();
    if (m.t === 'hi') {
      if (a.joined || a.busy) return;
      const pid = txt(m.pid, 40), x = ci(m.x, 0, W - 1), y = ci(m.y, 0, H - 1);
      if (!pid || x === null || y === null) return ws.close(4001, 'Dữ liệu không hợp lệ');
      const id = crypto.randomUUID().slice(0, 8);
      ws.serializeAttachment(Object.assign(a, { busy: true }));
      const k = await this.verify(m.tok, id); /* không có / sai token = khách, vẫn vào chơi được */
      if (ws.readyState !== 1) return; /* đã đóng trong lúc chờ */
      const old = this.peers().filter(p => p.a.pid === pid || (k && p.a.k === k));
      old.forEach(p => { p.ws.serializeAttachment(Object.assign(p.a, { joined: false, at: 0 })); try { p.ws.close(4000, 'Đăng nhập ở nơi khác'); } catch (e) {} this.bcast({ t: 'leave', id: p.a.id }, p.ws); });
      a = { joined: true, id, pid, k, ip: a.ip, since: now, name: txt(m.name, 20, 'Vô danh'), c: ci(m.c, 0, 3) || 0, x, y, lm: 0, lc: 0 };
      ws.serializeAttachment(a);
      const others = this.peers().filter(p => p.ws !== ws && p.a.pid !== pid).map(p => pub(p.a));
      ws.send(JSON.stringify(Object.assign({ t: 'welcome', id: a.id, players: others, online: others.length + 1, max: MAX }, evWelcome(this))));
      this.bcast({ t: 'join', p: pub(a) }, ws);
      if (old.length) this.bcast({ t: 'host', id: electHost(this) }, ws);
      return;
    }
    if (!a.joined) return;
    if (String(m.t).indexOf('ev') === 0) return evHandle(this, ws, a, m);
    if (m.t === 'pq') {
      if (['xq', 'cw', 'mj'].indexOf(m.g) < 0) return;
      this.pvpLeave(ws); a = ws.deserializeAttachment(); a.q = m.g; ws.serializeAttachment(a); return this.pvpMatch(m.g, false);
    }
    if (m.t === 'pgo') { if (a.q) this.pvpMatch(a.q, true); return; }
    if (m.t === 'px') return this.pvpLeave(ws);
    if (m.t === 'pmv') {
      if (!a.room) return;
      const s = JSON.stringify({ t: 'pmv', seat: a.seat, d: m.d });
      this.peers().forEach(p => { if (p.a.room === a.room) { try { p.ws.send(s); } catch (e) {} } });
      return;
    }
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
    this.pvpLeave(ws);
    const a = ws.deserializeAttachment();
    try { ws.close(1000, 'bye'); } catch (e) {}
    if (a && a.joined) {
      this.bcast({ t: 'leave', id: a.id }, ws);
      const h = electHost(this, ws); if (h) this.bcast({ t: 'host', id: h }, ws);
    }
  }
  webSocketError(ws) { this.webSocketClose(ws); }
}

/* ===== Durable Object Accounts (SQLite): users / sessions / saves (giữ 3 phiên bản gần nhất) ===== */
const USER_RE = /^[A-Za-z0-9_.\-]{3,20}$/, ITERS = 100000, SES_MS = 30 * 864e5, KEEP = 3, SAVE_MAX = 1900000;
const enc = new TextEncoder();
const hex = u => Array.from(u, b => b.toString(16).padStart(2, '0')).join('');
const unhex = s => Uint8Array.from((s.match(/../g) || []), h => parseInt(h, 16));
async function pbk(pw, salt, it) {
  const k = await crypto.subtle.importKey('raw', enc.encode(pw), 'PBKDF2', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: it }, k, 256));
}
async function sha(s) { return hex(new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(s)))); }
function same(a, b) { if (a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a[i] ^ b[i]; return d === 0; }

export class Accounts {
  constructor(state, env) {
    this.env = env; this.sql = state.storage.sql; econInit(this.sql); socialInit(this.sql); clanInit(this.sql); stallInit(this.sql); this.fails = new Map(); this.regs = new Map();
    this.sql.exec('CREATE TABLE IF NOT EXISTS wsid (k TEXT PRIMARY KEY, wid TEXT NOT NULL)');
    const q = s => this.sql.exec(s);
    q('CREATE TABLE IF NOT EXISTS users (k TEXT PRIMARY KEY, name TEXT NOT NULL, salt TEXT NOT NULL, hash TEXT NOT NULL, iters INTEGER NOT NULL, created INTEGER NOT NULL)');
    q('CREATE TABLE IF NOT EXISTS sessions (h TEXT PRIMARY KEY, k TEXT NOT NULL, created INTEGER NOT NULL, seen INTEGER NOT NULL)');
    q('CREATE INDEX IF NOT EXISTS ses_k ON sessions(k)');
    q('CREATE TABLE IF NOT EXISTS saves (k TEXT NOT NULL, ver INTEGER NOT NULL, ts INTEGER NOT NULL, name TEXT, lv INTEGER, data TEXT NOT NULL, PRIMARY KEY (k, ver))');
  }
  rows(q, ...a) { return this.sql.exec(q, ...a).toArray(); }
  /* giới hạn số lần: map {khóa → [số lần, mốc đầu]} */
  hit(map, key, max, ms, add) {
    const now = Date.now(); if (map.size > 5000) map.clear();
    let e = map.get(key); if (!e || now - e[1] > ms) e = [0, now];
    if (add) { e[0]++; map.set(key, e); }
    return e[0] >= max;
  }
  async auth(req) {
    const m = /^Bearer ([0-9a-f]{64})$/.exec(req.headers.get('Authorization') || ''); if (!m) return null;
    const h = await sha(m[1]), now = Date.now();
    const r = this.rows('SELECT s.k AS k, s.seen AS seen, u.name AS name FROM sessions s JOIN users u ON u.k = s.k WHERE s.h = ? AND s.seen > ?', h, now - SES_MS)[0];
    if (!r) return null;
    if (now - r.seen > 36e5) this.sql.exec('UPDATE sessions SET seen = ? WHERE h = ?', now, h);
    return { k: r.k, name: r.name, h };
  }
  async newSession(k) {
    const t = hex(crypto.getRandomValues(new Uint8Array(32))), now = Date.now();
    this.sql.exec('INSERT INTO sessions (h, k, created, seen) VALUES (?, ?, ?, ?)', await sha(t), k, now, now);
    this.sql.exec('DELETE FROM sessions WHERE k = ? AND h NOT IN (SELECT h FROM sessions WHERE k = ? ORDER BY seen DESC LIMIT 10)', k, k);
    return t;
  }
  async fetch(req) {
    const url = new URL(req.url), p = url.pathname.replace(/\/+$/, ''), M = req.method, ip = req.headers.get('X-IP') || '?';
    let b = {};
    if (M === 'POST' || M === 'PUT') { try { b = JSON.parse(await req.text() || '{}'); } catch (e) { return J({ err: 'Dữ liệu không hợp lệ.' }, 400); } if (!b || typeof b !== 'object') return J({ err: 'Dữ liệu không hợp lệ.' }, 400); }

    /* chỉ Durable Object World gọi được: đường dẫn ngoài /api/ không được chuyển tiếp từ internet vào đây */
    if (M === 'POST' && p === '/internal/ws') {
      const u = await this.auth(req);
      if (!u || !/^[0-9a-f]{8}$/.test(b.wid || '')) return J({ err: 'no' }, 401);
      this.sql.exec('INSERT OR REPLACE INTO wsid (k, wid) VALUES (?, ?)', u.k, b.wid);
      return J({ k: u.k });
    }

    if (M === 'POST' && p === '/api/register') {
      const u = typeof b.user === 'string' ? b.user.trim() : '', pw = b.pass;
      if (!USER_RE.test(u)) return J({ err: 'Tên đăng nhập 3–20 ký tự: chữ, số, _ . -' }, 400);
      if (typeof pw !== 'string' || pw.length < 8 || pw.length > 100) return J({ err: 'Mật khẩu phải từ 8 đến 100 ký tự.' }, 400);
      if (this.hit(this.regs, ip, 5, 36e5, false)) return J({ err: 'Tạo tài khoản quá nhiều lần, hãy thử lại sau.' }, 429);
      const k = u.toLowerCase();
      if (this.rows('SELECT 1 FROM users WHERE k = ?', k).length) return J({ err: 'Tên đăng nhập đã có người dùng.' }, 409);
      const salt = crypto.getRandomValues(new Uint8Array(16)), hs = await pbk(pw, salt, ITERS);
      try { this.sql.exec('INSERT INTO users (k, name, salt, hash, iters, created) VALUES (?, ?, ?, ?, ?, ?)', k, u, hex(salt), hex(hs), ITERS, Date.now()); }
      catch (e) { return J({ err: 'Tên đăng nhập đã có người dùng.' }, 409); }
      this.hit(this.regs, ip, 5, 36e5, true);
      return J({ ok: true, token: await this.newSession(k), user: u });
    }

    if (M === 'POST' && p === '/api/login') {
      const u = typeof b.user === 'string' ? b.user.trim() : '', pw = typeof b.pass === 'string' ? b.pass : '', k = u.toLowerCase(), fk = ip + '|' + k;
      if (!USER_RE.test(u) || !pw || pw.length > 100) return J({ err: 'Sai tên đăng nhập hoặc mật khẩu.' }, 401);
      if (this.hit(this.fails, fk, 8, 6e5, false)) return J({ err: 'Nhập sai quá nhiều lần, hãy thử lại sau 10 phút.' }, 429);
      const r = this.rows('SELECT name, salt, hash, iters FROM users WHERE k = ?', k)[0];
      const got = await pbk(pw, r ? unhex(r.salt) : new Uint8Array(16), r ? r.iters : ITERS);
      if (!r || !same(got, unhex(r.hash))) { this.hit(this.fails, fk, 8, 6e5, true); return J({ err: 'Sai tên đăng nhập hoặc mật khẩu.' }, 401); }
      this.fails.delete(fk);
      return J({ ok: true, token: await this.newSession(k), user: r.name });
    }

    /* đổi mật khẩu: xác minh mật khẩu cũ (không cần đang đăng nhập); xong thì đăng xuất mọi thiết bị. Trả 403 (không phải 401) khi sai để không làm client tự đăng xuất. */
    if (M === 'POST' && p === '/api/password') {
      const u = typeof b.user === 'string' ? b.user.trim() : '', k = u.toLowerCase(), fk = ip + '|' + k;
      if (!USER_RE.test(u) || typeof b.old !== 'string' || !b.old || b.old.length > 100) return J({ err: 'Sai tên đăng nhập hoặc mật khẩu hiện tại.' }, 403);
      if (typeof b.pass !== 'string' || b.pass.length < 8 || b.pass.length > 100) return J({ err: 'Mật khẩu mới phải từ 8 đến 100 ký tự.' }, 400);
      if (this.hit(this.fails, fk, 8, 6e5, false)) return J({ err: 'Nhập sai quá nhiều lần, hãy thử lại sau 10 phút.' }, 429);
      const r = this.rows('SELECT salt, hash, iters FROM users WHERE k = ?', k)[0];
      const got = await pbk(b.old, r ? unhex(r.salt) : new Uint8Array(16), r ? r.iters : ITERS);
      if (!r || !same(got, unhex(r.hash))) { this.hit(this.fails, fk, 8, 6e5, true); return J({ err: 'Sai tên đăng nhập hoặc mật khẩu hiện tại.' }, 403); }
      this.fails.delete(fk);
      const salt = crypto.getRandomValues(new Uint8Array(16)), hs = await pbk(b.pass, salt, ITERS);
      this.sql.exec('UPDATE users SET salt = ?, hash = ?, iters = ? WHERE k = ?', hex(salt), hex(hs), ITERS, k);
      this.sql.exec('DELETE FROM sessions WHERE k = ?', k);
      return J({ ok: true });
    }

    if (p === '/api/logout' && M === 'POST') { const a = await this.auth(req); if (a) this.sql.exec('DELETE FROM sessions WHERE h = ?', a.h); return J({ ok: true }); }

    /* các đường dẫn dưới đây cần đăng nhập */
    const a = await this.auth(req);
    if (!a) return J({ err: 'Phiên đăng nhập đã hết hạn.' }, 401);

    if (M === 'GET' && p === '/api/me') {
      const s = this.rows('SELECT ver, name, lv FROM saves WHERE k = ? ORDER BY ver DESC LIMIT 1', a.k)[0];
      return J({ ok: true, user: a.name, ver: s ? s.ver : 0, name: s ? s.name : '', lv: s ? s.lv : 0 });
    }

    if (p === '/api/save' && M === 'GET') {
      const v = +url.searchParams.get('ver') || 0;
      const s = v ? this.rows('SELECT ver, ts, name, lv, data FROM saves WHERE k = ? AND ver = ?', a.k, v)[0] : this.rows('SELECT ver, ts, name, lv, data FROM saves WHERE k = ? ORDER BY ver DESC LIMIT 1', a.k)[0];
      if (!s) return J({ err: 'Chưa có bản lưu trên máy chủ.' }, 404);
      let save; try { save = JSON.parse(s.data); } catch (e) { return J({ err: 'Bản lưu bị lỗi.' }, 500); }
      return J({ ok: true, ver: s.ver, ts: s.ts, name: s.name, lv: s.lv, save });
    }

    if (p === '/api/save' && M === 'PUT') {
      const sv = b.save;
      if (!sv || typeof sv !== 'object' || Array.isArray(sv) || !sv.p || !sv.pos) return J({ err: 'Bản lưu không hợp lệ.' }, 400);
      const data = JSON.stringify(sv);
      if (enc.encode(data).length > SAVE_MAX) return J({ err: 'Bản lưu quá lớn (tối đa khoảng 1.9 MB).' }, 413);
      const cur = this.rows('SELECT ver, name, lv FROM saves WHERE k = ? ORDER BY ver DESC LIMIT 1', a.k)[0], cv = cur ? cur.ver : 0;
      if (!b.force && (+b.base | 0) !== cv) return J({ err: 'Bản trên máy chủ mới hơn bản của bạn.', ver: cv, name: cur ? cur.name : '', lv: cur ? cur.lv : 0 }, 409);
      let table = null; try { table = await gameData(this.env, 'stat-formula'); } catch (e) {}
      /* GUARD = "log" trong wrangler.toml: chỉ ghi log, không chặn */
      const why = checkSave(sv, table);
      if (why) {
        console.warn('GUARD', a.k, why);
        if (this.env.GUARD !== 'log') return J({ err: 'Máy chủ từ chối bản lưu: dữ liệu không hợp lệ (' + why + '). Tiến trình trên máy bạn vẫn còn.' }, 422);
      }
      /* đọc lại phiên bản sau await để không ghi trùng */
      const last = this.rows('SELECT ver FROM saves WHERE k = ? ORDER BY ver DESC LIMIT 1', a.k)[0];
      if ((last ? last.ver : 0) !== cv) return J({ err: 'Bản trên máy chủ vừa thay đổi, hãy thử lại.', ver: last.ver }, 409);
      if (cur) {
        try {
          const sus = suspicious(sv, JSON.parse(this.rows('SELECT data FROM saves WHERE k = ? AND ver = ?', a.k, cv)[0].data));
          if (sus.length) console.warn('GUARD nghi ngờ', a.k, sus.join('; '));
        } catch (e) {}
      }
      const nv = cv + 1, nm = sv.char && typeof sv.char.name === 'string' ? sv.char.name.slice(0, 30) : '', lv = sv.p && isFinite(+sv.p.lv) ? Math.round(+sv.p.lv) : 0;
      this.sql.exec('INSERT INTO saves (k, ver, ts, name, lv, data) VALUES (?, ?, ?, ?, ?, ?)', a.k, nv, Date.now(), nm, lv, data);
      this.sql.exec('DELETE FROM saves WHERE k = ? AND ver <= ?', a.k, nv - KEEP);
      return J({ ok: true, ver: nv });
    }

    if (p === '/api/social' || p.indexOf('/api/social/') === 0) return social(this, a, M, p, b);

    if (p === '/api/clan') return clan(this, a, M, p, b);

    /* Gian hàng cho thuê */
    if (p === '/api/stall' || p.indexOf('/api/stall/') === 0) { if (M === 'GET') b = { _pid: url.searchParams.get('pid') || '', _since: url.searchParams.get('since') || '' }; return stall(this, this.env, a, M, p, b); }

    /* Kho & Chợ */
    if (p === '/api/econ' || p.indexOf('/api/econ/') === 0 || p === '/api/market' || p.indexOf('/api/market/') === 0) return econ(this, this.env, a, M, p, b);

    return J({ err: 'Không tìm thấy.' }, 404);
  }
}
