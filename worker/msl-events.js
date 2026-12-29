/* msl-events.js — Quái / boss dùng chung (chạy trong Durable Object World), khớp giao thức của vg-net.js.
   Chủ phòng (người vào sớm nhất) được gieo và thêm quái; mọi người được báo hạ quái; người không phải chủ phòng chỉ dời quái tối đa 2 ô.
   Lưu thành 1 dòng SQLite để còn nguyên khi Durable Object ngủ. */
const MAX_EV = 1000, BOSS_MS = 600000, DEL_BURST = 60, DEL_REFILL = 3000;
const id = s => typeof s === 'string' && /^[\w.\-]{1,60}$/.test(s) && !['__proto__', 'constructor', 'prototype'].includes(s);
const at = (v, hi) => Number.isInteger(v) && v >= 0 && v < hi;
const isBoss = e => !!e.boss || e.uid.startsWith('boss_');
function clean(e) {
  if (!e || !id(e.uid) || !id(e.id) || !id(e.mon) || !at(e.x, 300) || !at(e.y, 600)) return null;
  const o = { uid: e.uid, id: e.id, mon: e.mon, x: e.x, y: e.y };
  if (e.boss) o.boss = 1;
  if (e.home && at(e.home.x, 300) && at(e.home.y, 600)) o.home = { x: e.home.x, y: e.home.y };
  return o;
}

export function evInit(sql) { sql.exec('CREATE TABLE IF NOT EXISTS world_ev (k INTEGER PRIMARY KEY, v TEXT NOT NULL)'); }
export function evLoad(sql) {
  const r = sql.exec('SELECT v FROM world_ev WHERE k = 1').toArray()[0], s = r ? JSON.parse(r.v) : { list: [], bd: {} };
  return { map: new Map(s.list.map(e => [e.uid, e])), bd: s.bd };
}
function save(w) {
  w.ctx.storage.sql.exec('INSERT OR REPLACE INTO world_ev (k, v) VALUES (1, ?)', JSON.stringify({ list: [...w.ev.map.values()], bd: w.ev.bd }));
}
export function electHost(w, gone) {
  const L = w.peers().filter(p => p.ws !== gone).sort((a, b) => a.a.since - b.a.since);
  return L.length ? L[0].a.id : null;
}
export function evWelcome(w) { return { host: electHost(w), evs: [...w.ev.map.values()], bd: w.ev.bd }; }

export function evHandle(w, ws, a, m) {
  const map = w.ev.map, bd = w.ev.bd, host = electHost(w) === a.id, now = Date.now();
  const add = raw => {
    const e = clean(raw);
    if (!e || map.has(e.uid) || map.size >= MAX_EV) return null;
    if (isBoss(e)) { if (bd[e.mon] && now - bd[e.mon] < BOSS_MS) return null; delete bd[e.mon]; }
    map.set(e.uid, e); return e;
  };
  if (m.t === 'evreq') return ws.send(JSON.stringify({ t: 'evs', evs: [...map.values()], bd }));
  if (m.t === 'evseed') {
    if (!host || map.size || !Array.isArray(m.events)) return;
    m.events.slice(0, MAX_EV).forEach(add); save(w);
    return w.bcast({ t: 'evs', evs: [...map.values()], bd }, ws);
  }
  if (m.t === 'evadd') {
    const e = host && add(m.e); if (!e) return;
    save(w); return w.bcast({ t: 'evadd', e }, ws);
  }
  if (m.t === 'evmv') {
    if (!Array.isArray(m.m)) return;
    const done = [];
    for (const t of m.m.slice(0, 300)) {
      if (!Array.isArray(t)) continue;
      const e = map.get(t[0]), x = t[1], y = t[2];
      if (!e || !at(x, 300) || !at(y, 600) || (!host && Math.max(Math.abs(x - e.x), Math.abs(y - e.y)) > 2)) continue;
      e.x = x; e.y = y; done.push([e.uid, x, y]);
    }
    if (done.length) { save(w); w.bcast({ t: 'evmv', m: done }, ws); }
    return;
  }
  if (m.t === 'evdel') {
    const e = map.get(m.uid); if (!e) return;
    /* chống xóa sạch bản đồ: tối đa 60 lần liền, sau đó 1 lần mỗi 3 giây */
    const left = Math.min(DEL_BURST, (a.dn == null ? DEL_BURST : a.dn) + (now - (a.dt || now)) / DEL_REFILL);
    if (left < 1) return;
    ws.serializeAttachment(Object.assign(a, { dn: left - 1, dt: now }));
    map.delete(e.uid); if (isBoss(e)) bd[e.mon] = now;
    save(w); w.bcast({ t: 'evdel', uid: e.uid, bd }, ws);
  }
}
