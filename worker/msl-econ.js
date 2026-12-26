/* msl-econ.js — Kho máy chủ + Chợ giữa người chơi (chạy trong Durable Object Accounts).
   s = hàng trong kho, c = hạn mức được phép gửi. Hạn mức chỉ sinh ra từ hạ quái / nhiệm vụ / thành tựu,
   số lượng bị chặn theo database của game. Kết quả trận vẫn do máy người chơi báo (chưa mô phỏng trận trên máy chủ). */
import { trade } from './msl-trade.js';
const TIERS = ['thuong', 'trung', 'cao', 'sieu'];
const KILL_GAP = 12000, AGAIN = 36e5, MAX_LIST = 20, BIG = 1e12;
const out = (o, st) => new Response(JSON.stringify(o), { status: st || 200, headers: { 'Content-Type': 'application/json; charset=utf-8' } });
const okId = id => typeof id === 'string' && /^[\w.\-]{1,60}$/.test(id) && !['__proto__', 'constructor', 'prototype'].includes(id);
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const int = v => { v = Math.floor(+v); return isFinite(v) && v > 0 && v <= BIG ? v : 0; };
export const bag = () => ({ st: {}, it: {} });

/* {st:{loại:n}, it:{id:n}} hợp lệ, không rỗng; sai trả null */
export function goods(g) {
  if (!g || typeof g !== 'object') return null;
  const r = bag(); let n = 0;
  for (const kind of ['st', 'it']) for (const [k, v] of Object.entries(g[kind] || {})) {
    if (!int(v) || !(kind === 'st' ? TIERS.includes(k) : okId(k)) || ++n > 20) return null;
    r[kind][k] = int(v);
  }
  return n ? r : null;
}
export const has = (b, g) => ['st', 'it'].every(k => Object.keys(g[k]).every(i => (own(b[k], i) ? b[k][i] : 0) >= g[k][i]));
export function move(b, g, sign) {
  for (const k of ['st', 'it']) for (const i of Object.keys(g[k])) {
    const v = (own(b[k], i) ? b[k][i] : 0) + sign * g[k][i];
    if (v > 0) b[k][i] = v; else delete b[k][i];
  }
}

/* ===== Đọc database của game (nhớ 10 phút) ===== */
const cache = new Map();
export async function data(env, name) {
  const c = cache.get(name); if (c && Date.now() - c.t < 6e5) return c.v;
  const r = await fetch((env.DATA_URL || 'https://mecha-star-link.pages.dev') + '/database/' + name + '.json');
  if (!r.ok) throw new Error('data ' + r.status);
  const v = await r.json(); cache.set(name, { v, t: Date.now() }); return v;
}
function blueprints(j) {
  const s = new Set();
  (function walk(o) { if (!o || typeof o !== 'object') return; if (o.blueprint && o.blueprint.id) s.add(o.blueprint.id); Object.values(o).forEach(walk); })(j);
  return s;
}
function fromReward(r, g) {
  if (!r) return;
  TIERS.forEach(t => { const n = int(r.stones && r.stones[t]); if (n) g.st[t] = (g.st[t] || 0) + n; });
  (r.items || []).forEach(i => { if (i && okId(i.id)) g.it[i.id] = (own(g.it, i.id) ? g.it[i.id] : 0) + (int(i.q) || 1); });
}

/* Quà thử nghiệm: mỗi tài khoản (cũ và mới) nhận 1 lần 10 linh thạch siêu cấp vào Kho. */
export function gift(db, k) {
  const sql = db.sql;
  if (db.rows("SELECT 1 AS n FROM once WHERE k = ? AND id = 'gift:sieu10'", k)[0]) return;
  const r = db.rows('SELECT s, c, lk FROM econ WHERE k = ?', k)[0], s = r ? JSON.parse(r.s) : bag();
  s.st.sieu = (s.st.sieu || 0) + 10;
  sql.exec('INSERT OR REPLACE INTO econ (k, s, c, lk) VALUES (?, ?, ?, ?)', k, JSON.stringify(s), r ? r.c : JSON.stringify(bag()), r ? r.lk : 0);
  sql.exec("INSERT INTO once (k, id, ts) VALUES (?, 'gift:sieu10', ?)", k, Date.now());
}

export function econInit(sql) {
  sql.exec('CREATE TABLE IF NOT EXISTS econ (k TEXT PRIMARY KEY, s TEXT NOT NULL, c TEXT NOT NULL, lk INTEGER NOT NULL)');
  sql.exec('CREATE TABLE IF NOT EXISTS once (k TEXT NOT NULL, id TEXT NOT NULL, ts INTEGER NOT NULL, PRIMARY KEY (k, id))');
  sql.exec('CREATE TABLE IF NOT EXISTS market (id TEXT PRIMARY KEY, k TEXT NOT NULL, g TEXT NOT NULL, p TEXT NOT NULL, ts INTEGER NOT NULL)');
}

export async function econ(db, env, a, M, p, b) {
  const sql = db.sql;
  gift(db, a.k);
  const load = k => {
    const r = db.rows('SELECT s, c, lk FROM econ WHERE k = ?', k)[0];
    return r ? { s: JSON.parse(r.s), c: JSON.parse(r.c), lk: r.lk } : { s: bag(), c: bag(), lk: 0 };
  };
  const save = (k, e) => sql.exec('INSERT OR REPLACE INTO econ (k, s, c, lk) VALUES (?, ?, ?, ?)', k, JSON.stringify(e.s), JSON.stringify(e.c), e.lk);
  const state = e => out({ ok: true, s: e.s, c: e.c });
  const seen = id => db.rows('SELECT ts FROM once WHERE k = ? AND id = ?', a.k, id)[0];
  const mark = id => sql.exec('INSERT OR REPLACE INTO once (k, id, ts) VALUES (?, ?, ?)', a.k, id, Date.now());

  /* ----- Cộng hạn mức: tải database TRƯỚC, sau đó đọc/ghi liền một mạch (không await) ----- */
  if (M === 'POST' && (p === '/api/econ/kill' || p === '/api/econ/quest' || p === '/api/econ/ach')) {
    const kind = p.slice(10); let key, repeat = false, g = bag(), world, mons, ski, qs;
    try {
      if (kind === 'kill') [world, mons, ski] = await Promise.all([data(env, 'world-events'), data(env, 'monsters'), data(env, 'skill-items').catch(() => null)]);
      else qs = await data(env, 'quests');
    } catch (e) { return out({ err: 'Máy chủ chưa đọc được dữ liệu game.' }, 503); }
    if (kind === 'kill') {
      const ev = (world.events || []).find(x => x.id === b.ev);
      if (!ev || !okId(b.uid)) return out({ err: 'Trận không hợp lệ.' }, 400);
      key = 'k:' + b.uid; repeat = b.uid.startsWith('boss_');
      TIERS.forEach(t => { const r = ev.stone && ev.stone[t]; if (!r) return; g.st[t] = Math.min(r[1], Math.max(r[0], int(b.st && b.st[t]))); });
      const mon = (mons.monsters || []).concat(world.monsters || []).find(m => m.id === b.mon) || {}, max = {};
      (ev.drops || []).concat(mon.drops || []).forEach(d => { if (d && okId(d.id)) max[d.id] = (own(max, d.id) ? max[d.id] : 0) + (int(d.q) || 1); });
      const bps = blueprints(ski);
      (Array.isArray(b.it) ? b.it.slice(0, 20) : []).forEach(i => {
        if (!i || !okId(i.id)) return;
        const lim = own(max, i.id) ? max[i.id] : bps.has(i.id) ? 1 : 0, n = Math.min(lim, int(i.q));
        if (n) g.it[i.id] = n;
      });
    } else if (kind === 'quest') {
      const q = (qs.quests || []).find(x => x.id === b.id);
      if (!q) return out({ ok: true });
      key = 'q:' + q.id; repeat = !!q.repeat;
      fromReward(q.rewards, g); const ch = q.choices && q.choices[b.ci | 0]; if (ch) fromReward(ch.rewards, g);
    } else {
      const ac = (qs.achievements || []).find(x => x.id === b.id);
      if (!ac) return out({ ok: true });
      key = 'a:' + ac.id; fromReward(ac.reward, g);
    }
    const old = seen(key);
    if (old && !(repeat && Date.now() - old.ts >= AGAIN)) return out({ ok: true, dup: true });
    const e = load(a.k);
    if (kind === 'kill') { if (Date.now() - e.lk < KILL_GAP) return out({ err: 'Báo trận quá nhanh.' }, 429); e.lk = Date.now(); }
    move(e.c, g, 1); save(a.k, e); mark(key);
    return out({ ok: true, add: g });
  }

  if (M === 'POST' && p === '/api/econ/trade') return trade(db, a, b || {}, load, save);
  if (M === 'GET' && p === '/api/econ') return state(load(a.k));

  if (M === 'POST' && (p === '/api/econ/deposit' || p === '/api/econ/withdraw')) {
    const g = goods(b); if (!g) return out({ err: 'Số lượng không hợp lệ.' }, 400);
    const e = load(a.k), dep = p.endsWith('deposit'), from = dep ? e.c : e.s, to = dep ? e.s : e.c;
    if (!has(from, g)) return out({ err: dep ? 'Vượt hạn mức được gửi.' : 'Trong kho không đủ.' }, 409);
    move(from, g, -1); move(to, g, 1); save(a.k, e); return state(e);
  }

  if (M === 'GET' && p === '/api/market') {
    const q = 'SELECT m.id, m.k, m.g, m.p, u.name FROM market m JOIN users u ON u.k = m.k ';
    const rows = db.rows(q + 'WHERE m.k = ? ORDER BY m.ts DESC', a.k).concat(db.rows(q + 'WHERE m.k <> ? ORDER BY m.ts DESC LIMIT 100', a.k));
    return out({ ok: true, list: rows.map(r => ({ id: r.id, mine: r.k === a.k, g: JSON.parse(r.g), p: JSON.parse(r.p), n: r.name })) });
  }

  if (M === 'POST' && p === '/api/market/list') {
    const g = goods(b.g), pr = goods({ st: b.p });
    if (!g || !pr) return out({ err: 'Hàng hoặc giá không hợp lệ.' }, 400);
    if (db.rows('SELECT COUNT(*) AS n FROM market WHERE k = ?', a.k)[0].n >= MAX_LIST) return out({ err: 'Tối đa ' + MAX_LIST + ' tin đăng.' }, 409);
    const e = load(a.k);
    if (!has(e.s, g)) return out({ err: 'Trong kho không đủ.' }, 409);
    move(e.s, g, -1); save(a.k, e);
    sql.exec('INSERT INTO market (id, k, g, p, ts) VALUES (?, ?, ?, ?, ?)', crypto.randomUUID().replace(/-/g, ''), a.k, JSON.stringify(g), JSON.stringify(pr.st), Date.now());
    return state(e);
  }

  if (M === 'POST' && (p === '/api/market/buy' || p === '/api/market/cancel')) {
    const l = db.rows('SELECT id, k, g, p FROM market WHERE id = ?', String(b.id || ''))[0];
    if (!l) return out({ err: 'Tin đăng không còn.' }, 404);
    const g = JSON.parse(l.g), e = load(a.k);
    if (p.endsWith('cancel')) {
      if (l.k !== a.k) return out({ err: 'Không phải tin của bạn.' }, 403);
    } else {
      if (l.k === a.k) return out({ err: 'Không thể mua tin của chính mình.' }, 409);
      const pay = { st: JSON.parse(l.p), it: {} };
      if (!has(e.s, pay)) return out({ err: 'Linh thạch trong Kho máy chủ không đủ.' }, 409);
      const sel = load(l.k); move(e.s, pay, -1); move(sel.s, pay, 1); save(l.k, sel);
      sql.exec('INSERT INTO msg (f, t, x, ts) VALUES (?, ?, ?, ?)', '', l.k, a.name + ' đã mua một món bạn rao bán.', Date.now());
    }
    move(e.s, g, 1); save(a.k, e); sql.exec('DELETE FROM market WHERE id = ?', l.id);
    return state(e);
  }
  return out({ err: 'Không tìm thấy.' }, 404);
}
