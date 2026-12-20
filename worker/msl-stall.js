/* msl-stall.js — Gian hàng cho thuê trong thành (giai đoạn 2: máy chủ quyết định). Chạy trong Durable Object Accounts.
   Cấu hình: database/stalls.json (qua data(env,'stalls') — phải được deploy lên Pages trước).
   Siêu dùng để đấu giá nằm trong KHO máy chủ (econ.s.st.sieu), bị trừ khi ra giá và hoàn lại khi bị trả giá cao hơn.
   Luật: mở thứ 2 (UTC+7) · giá 1→maxBid(25), mỗi lần +minStep(1), ra giá maxBid = MUA ĐỨT (thắng ngay) · slot không ai ra giá thì mở tiếp ngày sau ·
   mỗi người 1 slot/thành · chủ cũ không ưu tiên · thuế do chủ thuê chỉnh (≤ taxMaxPct) · nộp chủ thành ≤ cityCutMaxPct (tông chủ/phó tông chủ chỉnh).
   Thông báo: ghi vào bảng msg (f='') — hiện trong tin nhắn hệ thống của vg-social. */
import { data, gift } from './msl-econ.js';
const DAY = 864e5, TZ = 7 * 36e5;
const R = (o, s) => new Response(JSON.stringify(o), { status: s || 200 });
const dayIdx = ms => Math.floor((ms + TZ) / DAY), dayStart = d => d * DAY - TZ, dow = d => (((d + 4) % 7) + 7) % 7;
const nextMon = d => d + ((8 - dow(d)) % 7 || 7);
const firstMon = ms => { const d = dayIdx(ms); return dow(d) === 1 ? d : nextMon(d); };
const okId = s => typeof s === 'string' && /^[\w.\-]{1,40}$/.test(s);

export function stallInit(sql) {
  sql.exec('CREATE TABLE IF NOT EXISTS st_slot (key TEXT PRIMARY KEY, pid TEXT NOT NULL, kind TEXT NOT NULL, n INTEGER NOT NULL, k TEXT NOT NULL, name TEXT NOT NULL, since INTEGER NOT NULL, end INTEGER NOT NULL, tax REAL NOT NULL, vault REAL NOT NULL, earned REAL NOT NULL, paid INTEGER NOT NULL, fin INTEGER NOT NULL)');
  sql.exec('CREATE INDEX IF NOT EXISTS st_slot_p ON st_slot(pid)');
  sql.exec('CREATE TABLE IF NOT EXISTS st_auc (key TEXT NOT NULL, d INTEGER NOT NULL, pid TEXT NOT NULL, hi INTEGER NOT NULL, k TEXT NOT NULL, name TEXT NOT NULL, state INTEGER NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (key, d))');
  sql.exec('CREATE TABLE IF NOT EXISTS st_city (pid TEXT PRIMARY KEY, clan INTEGER NOT NULL, cut INTEGER NOT NULL, pool REAL NOT NULL)');
  sql.exec('CREATE TABLE IF NOT EXISTS st_meta (k TEXT PRIMARY KEY, v INTEGER NOT NULL)');
}

export async function stall(db, env, a, M, p, b) {
  let cfg; try { cfg = await data(env, 'stalls'); } catch (e) { return R({ err: 'Máy chủ chưa đọc được cấu hình gian hàng (database/stalls.json).' }, 503); }
  if (!cfg || !Array.isArray(cfg.kinds)) return R({ err: 'Cấu hình gian hàng không hợp lệ.' }, 503);
  const sql = db.sql, now = Date.now(), today = dayIdx(now), me = a.k, err = m => R({ err: m }, 409);
  const START = +cfg.startBid || 1, STEP = +cfg.minStep || 1, MAXB = +cfg.maxBid || 25, SLOTS = Math.max(1, +cfg.slotsPerKind || 4), TAXMAX = +cfg.taxMaxPct || 20, CUTMAX = +cfg.cityCutMaxPct || 20, MINL = +cfg.minLeaseDays || 1;
  const kind = id => cfg.kinds.find(k => k.id === id);
  const one = (q, ...v) => db.rows(q, ...v)[0];
  gift(db, me);
  const meta = sql.exec('SELECT v FROM st_meta WHERE k = ?', 't0').toArray()[0];
  let t0; if (meta) t0 = meta.v; else { t0 = firstMon(now); sql.exec('INSERT INTO st_meta (k, v) VALUES (?, ?)', 't0', t0); }

  /* --- Kho (econ) --- */
  const load = k => { const r = one('SELECT s, c, lk FROM econ WHERE k = ?', k); return r ? { s: JSON.parse(r.s), c: r.c, lk: r.lk } : { s: { st: {}, it: {} }, c: JSON.stringify({ st: {}, it: {} }), lk: 0 }; };
  const save = (k, e) => sql.exec('INSERT OR REPLACE INTO econ (k, s, c, lk) VALUES (?, ?, ?, ?)', k, JSON.stringify(e.s), e.c, e.lk);
  const have = (k, t) => load(k).s.st[t] || 0;
  const credit = (k, t, n) => { n = Math.floor(n); if (!(n > 0)) return; const e = load(k); e.s.st[t] = (e.s.st[t] || 0) + n; save(k, e); };
  const debit = (k, t, n) => { const e = load(k); if ((e.s.st[t] || 0) < n) return false; e.s.st[t] -= n; if (e.s.st[t] <= 0) delete e.s.st[t]; save(k, e); return true; };
  const note = (k, x) => sql.exec("INSERT INTO msg (f, t, x, ts) VALUES ('', ?, ?, ?)", k, '🏬 ' + x, Date.now());
  const kn = id => (kind(id) || {}).name || id;
  const cityCut = pid => { const c = one('SELECT cut FROM st_city WHERE pid = ?', pid); const v = c ? c.cut : +cfg.cityCutDefaultPct || 0; return Math.max(0, Math.min(CUTMAX, v)); };
  const leaseEndDay = d => { let m = nextMon(d + 1); if (m - (d + 1) < MINL) m += 7; return m; };

  /* --- Chốt phiên + hết hạn cho một thành (lười, mỗi lần gọi) --- */
  function settle(pid) {
    for (const L of db.rows('SELECT * FROM st_slot WHERE pid = ? AND fin = 0 AND end <= ?', pid, now)) {
      const v = Math.floor(L.vault); if (v > 0) credit(L.k, 'thuong', v);
      sql.exec('UPDATE st_slot SET fin = 1, vault = vault - ? WHERE key = ?', v, L.key);
      note(L.k, 'Hết hạn thuê ' + kn(L.kind) + ' #' + (L.n + 1) + ' tại thành ' + pid + '. Doanh thu còn lại ' + v + ' Hạ đã chuyển vào Kho.');
    }
    for (const A of db.rows('SELECT * FROM st_auc WHERE pid = ? AND state = 0 AND (d < ? OR at > 0) ORDER BY d', pid, today)) {
      const s = one('SELECT end FROM st_slot WHERE key = ?', A.key);
      if (s && s.end > (A.at || dayStart(A.d + 1))) { sql.exec('UPDATE st_auc SET state = 2 WHERE key = ? AND d = ?', A.key, A.d); continue; }
      const parts = A.key.split('|'), since = A.at || dayStart(A.d + 1), end = dayStart(leaseEndDay(A.d));
      sql.exec('INSERT OR REPLACE INTO st_slot (key, pid, kind, n, k, name, since, end, tax, vault, earned, paid, fin) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, ?, 0)', A.key, pid, parts[1], +parts[2], A.k, A.name, since, end, +cfg.defaultTaxPct || 10, A.hi);
      sql.exec('UPDATE st_auc SET state = 1 WHERE key = ? AND d = ?', A.key, A.d);
      note(A.k, 'Đấu giá thành công: ' + kn(parts[1]) + ' #' + (+parts[2] + 1) + ' tại thành ' + pid + ' với ' + A.hi + ' Siêu. Thuê đến ' + ['Chủ nhật', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7'][dow(leaseEndDay(A.d))] + ' 00:00. Vào gian hàng để chỉnh thuế.');
    }
  }
  const myLeases = () => db.rows('SELECT * FROM st_slot WHERE k = ? AND fin = 0 AND end > ?', me, now);
  const leaseOut = L => ({ pid: L.pid, kind: L.kind, n: L.n, since: L.since, end: L.end, tax: L.tax, vault: L.vault, earned: L.earned, paid: L.paid });

  /* --- GET --- */
  if (M === 'GET') {
    const pid = (b && b._pid) || '';
    if (p === '/api/stall/mine') {
      for (const r of db.rows('SELECT DISTINCT pid FROM st_slot WHERE k = ? AND fin = 0', me)) settle(r.pid);
      for (const r of db.rows('SELECT DISTINCT pid FROM st_auc WHERE k = ? AND state = 0', me)) settle(r.pid);
      const since = Math.max(0, Math.floor(+(b && b._since) || 0));
      const notes = db.rows("SELECT x, ts FROM msg WHERE f = '' AND t = ? AND ts > ? AND x LIKE '🏬%' ORDER BY ts DESC LIMIT 20", me, since).reverse();
      const bid = db.rows('SELECT * FROM st_auc WHERE k = ? AND state = 0', me).map(r => ({ pid: r.pid, kind: r.key.split('|')[1], n: +r.key.split('|')[2], amt: r.hi }));
      return R({ ok: true, now, t0: dayStart(t0), mine: myLeases().map(leaseOut), bids: bid, notes });
    }
    if (p === '/api/stall') {
      if (!okId(pid)) return err('Thiếu mã thành.');
      settle(pid);
      const slots = {}, tdy = today >= t0;
      for (const k of cfg.kinds) for (let n = 0; n < SLOTS; n++) {
        const key = pid + '|' + k.id + '|' + n, L = one('SELECT * FROM st_slot WHERE key = ? AND fin = 0 AND end > ?', key, now);
        if (L) { slots[k.id + '|' + n] = L.k === me ? { st: 'mine' } : { st: 'taken', owner: L.name, tax: L.tax, end: L.end }; continue; }
        if (!tdy) { slots[k.id + '|' + n] = { st: 'wait' }; continue; }
        const A = one('SELECT hi, k, name FROM st_auc WHERE key = ? AND d = ? AND state = 0', key, today);
        slots[k.id + '|' + n] = { st: 'open', hi: A ? A.hi : 0, lead: A ? A.name : null, meLead: !!(A && A.k === me), min: A ? A.hi + STEP : START, closes: dayStart(today + 1) };
      }
      const c = one('SELECT c.cut AS cut, c.clan AS clan, k.name AS cn FROM st_city c LEFT JOIN clan k ON k.id = c.clan WHERE c.pid = ?', pid), mc = one('SELECT c, role FROM cm WHERE k = ?', me);
      const e = load(me);
      return R({ ok: true, now, t0: dayStart(t0), slots, kho: { sieu: e.s.st.sieu || 0, thuong: e.s.st.thuong || 0 }, city: { clan: c && c.clan ? c.cn : null, cut: cityCut(pid), canSet: !!(c && c.clan && mc && mc.c === c.clan && mc.role > 0) }, mine: myLeases().map(leaseOut) });
    }
    return err('Không tìm thấy.');
  }

  /* --- POST --- */
  if (M !== 'POST') return err('Không tìm thấy.');
  const pid = b.pid, kd = kind(b.kind), n = Math.floor(+b.n);
  if (p === '/api/stall/admin') {
    if (!env.STALL_ADMIN || b.key !== env.STALL_ADMIN) return R({ err: 'Không có quyền.' }, 403);
    if (!okId(pid)) return err('Mã thành không hợp lệ.');
    const cl = Math.floor(+b.clan) || 0;
    if (cl && !one('SELECT 1 AS x FROM clan WHERE id = ?', cl)) return err('Không có Tông môn này.');
    const c = one('SELECT cut, pool FROM st_city WHERE pid = ?', pid);
    sql.exec('INSERT OR REPLACE INTO st_city (pid, clan, cut, pool) VALUES (?, ?, ?, ?)', pid, cl, c ? c.cut : +cfg.cityCutDefaultPct || 0, c ? c.pool : 0);
    return R({ ok: true });
  }
  if (!okId(pid)) return err('Mã thành không hợp lệ.');
  if (p === '/api/stall/city') {
    const c = one('SELECT clan, cut, pool FROM st_city WHERE pid = ?', pid), mc = one('SELECT c, role FROM cm WHERE k = ?', me), cut = Math.floor(+b.cut);
    if (!c || !c.clan) return err('Thành này chưa có chủ thành.');
    if (!mc || mc.c !== c.clan || !(mc.role > 0)) return err('Chỉ Tông chủ / Phó tông chủ của Tông môn chủ thành được chỉnh.');
    if (!(cut >= 0 && cut <= CUTMAX)) return err('Tỷ lệ nộp thành từ 0 đến ' + CUTMAX + '%.');
    sql.exec('UPDATE st_city SET cut = ? WHERE pid = ?', cut, pid); return R({ ok: true, cut });
  }
  if (!kd || !(n >= 0 && n < SLOTS)) return err('Gian hàng không hợp lệ.');
  const key = pid + '|' + kd.id + '|' + n;
  settle(pid);

  if (p === '/api/stall/bid') {
    const amt = Math.floor(+b.amt);
    if (today < t0) return err('Phiên đấu giá đầu tiên mở vào thứ 2.');
    if (one('SELECT 1 AS x FROM st_slot WHERE key = ? AND fin = 0 AND end > ?', key, now)) return err('Slot này đã có người thuê.');
    if (one('SELECT 1 AS x FROM st_slot WHERE pid = ? AND k = ? AND fin = 0 AND end > ?', pid, me, now)) return err('Bạn đã thuê một gian hàng ở thành này (mỗi người 1 slot/thành).');
    if (one('SELECT 1 AS x FROM st_auc WHERE pid = ? AND k = ? AND state = 0', pid, me)) return err('Bạn đang dẫn giá ở một slot của thành này (mỗi người 1 slot/thành).');
    const A = one('SELECT hi, k, name FROM st_auc WHERE key = ? AND d = ? AND state = 0', key, today), min = A ? A.hi + STEP : START;
    if (!(amt >= min)) return err('Giá tối thiểu hiện tại là ' + min + ' Siêu.');
    if (amt > MAXB) return err('Giá tối đa (mua đứt) là ' + MAXB + ' Siêu.');
    if (!debit(me, 'sieu', amt)) return err('Kho máy chủ không đủ Siêu (cần ' + amt + '). Chưa bị trừ gì.');
    if (A) { credit(A.k, 'sieu', A.hi); note(A.k, 'Bạn bị ' + a.name + ' trả giá cao hơn ở ' + kn(kd.id) + ' #' + (n + 1) + ' tại thành ' + pid + '. Đã hoàn ' + A.hi + ' Siêu; có thể ra giá lại.'); }
    const buy = amt >= MAXB;
    sql.exec('INSERT OR REPLACE INTO st_auc (key, d, pid, hi, k, name, state, at) VALUES (?, ?, ?, ?, ?, ?, 0, ?)', key, today, pid, amt, me, a.name, buy ? now : 0);
    if (buy) settle(pid);
    return R({ ok: true, buyout: buy, amt });
  }
  const L = one('SELECT * FROM st_slot WHERE key = ? AND fin = 0 AND end > ?', key, now);
  if (!L) return err('Gian hàng này hiện không có người thuê.');
  if (p === '/api/stall/tax') {
    if (L.k !== me) return err('Bạn không thuê slot này.');
    const tax = Math.round(+b.tax * 10) / 10; if (!(tax >= 0 && tax <= TAXMAX)) return err('Thuế từ 0 đến ' + TAXMAX + '%.');
    sql.exec('UPDATE st_slot SET tax = ? WHERE key = ?', tax, key); return R({ ok: true, tax });
  }
  if (p === '/api/stall/col') {
    if (L.k !== me) return err('Bạn không thuê slot này.');
    const v = Math.floor(L.vault); if (v < 1) return err('Chưa có doanh thu để rút.');
    sql.exec('UPDATE st_slot SET vault = vault - ? WHERE key = ?', v, key); credit(me, 'thuong', v); return R({ ok: true, got: v });
  }
  if (p === '/api/stall/use') {
    if (!kd.job) return err('Gian hàng này không có dịch vụ dùng chung.');
    if (L.k === me) return err('Gian hàng của bạn: dùng miễn phí.');
    const fee = Math.ceil((+kd.service || 0) * L.tax / 100);
    if (fee > 0 && !debit(me, 'thuong', fee)) return err('Kho máy chủ không đủ Linh thạch Hạ (cần ' + fee + ').');
    const cut = Math.floor(fee * cityCut(pid) / 100), c = one('SELECT clan FROM st_city WHERE pid = ?', pid);
    if (cut > 0) {
      if (c && c.clan) { const cl = one('SELECT t FROM clan WHERE id = ?', c.clan); if (cl) { const t = JSON.parse(cl.t || '{}'); t.thuong = (t.thuong || 0) + cut; sql.exec('UPDATE clan SET t = ? WHERE id = ?', JSON.stringify(t), c.clan); } else sql.exec('UPDATE st_city SET pool = pool + ? WHERE pid = ?', cut, pid); }
      else sql.exec('INSERT INTO st_city (pid, clan, cut, pool) VALUES (?, 0, ?, ?) ON CONFLICT(pid) DO UPDATE SET pool = pool + ?', pid, +cfg.cityCutDefaultPct || 0, cut, cut);
    }
    sql.exec('UPDATE st_slot SET vault = vault + ?, earned = earned + ? WHERE key = ?', fee - cut, fee - cut, key);
    return R({ ok: true, fee, until: now + 36e5, kind: kd.id });
  }
  return err('Không tìm thấy.');
}
