/* msl-clan.js — Tông môn + Mỏ linh thạch. Máy chủ quyết định thời gian, quỹ và quyền. Quỹ nhận từ Kho (bảng econ). */
import { data, gift } from './msl-econ.js';
const FEE = 10; /* phí lập tông môn: linh thạch siêu cấp, trừ từ Kho */
const R = (o, s) => new Response(JSON.stringify(o), { status: s || 200 });
const T = ['thuong', 'trung', 'cao', 'sieu'], RATE = [1, 2, 10, 100], YIELD = [100, 50, 10, 1];
const MEM = [0, 15, 20, 25, 30, 35, 45], NEED = [0, 0, 10000, 30000, 75000, 180000, 400000];
const COST = { 2: [0, 100000], 3: [0, 300000], 4: [1, 50000], 5: [1, 100000], 6: [2, 20000] };
const DAY = 864e5, WEEK = 7 * DAY;
export function clanInit(sql) {
  sql.exec('CREATE TABLE IF NOT EXISTS clan (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT UNIQUE COLLATE NOCASE, rank INTEGER, exp INTEGER, t TEXT, day INTEGER, dx INTEGER)');
  sql.exec('CREATE TABLE IF NOT EXISTS cm (k TEXT PRIMARY KEY, c INTEGER, role INTEGER, ci INTEGER)');
  sql.exec('CREATE TABLE IF NOT EXISTS mine (id INTEGER PRIMARY KEY, c INTEGER, s TEXT, def INTEGER, x TEXT)');
  for (let i = 1; i <= 12; i++) sql.exec("INSERT OR IGNORE INTO mine VALUES (?, 0, '[0]', 0, '{}')", i);
}
export async function clan(db, a, M, p, b) {
  /* đọc vị trí mỏ TRƯỚC mọi thao tác ghi để giữ tính liền mạch */
  let spots = null;
  if (b && b.act === 'take') { try { spots = (await data(db.env, 'mines')).mines; } catch (e) { return R({ err: 'Máy chủ chưa đọc được vị trí mỏ.' }, 503); } }
  gift(db, a.k);
  const sql = db.sql, me = a.k, now = Date.now(), today = Math.floor((now + 7 * 36e5) / DAY);
  const one = (q, ...v) => db.rows(q, ...v)[0], err = m => R({ err: m }, 409);
  const my = one('SELECT c, role, ci FROM cm WHERE k = ?', me);
  const C = id => { const c = one('SELECT * FROM clan WHERE id = ?', id); c.t = JSON.parse(c.t); return c; };
  const put = c => sql.exec('UPDATE clan SET rank=?, exp=?, t=?, day=?, dx=? WHERE id=?', c.rank, c.exp, JSON.stringify(c.t), c.day, c.dx, c.id);
  const gain = (c, s) => { const d = s.filter(x => x).reduce((n, x) => n + Math.min(now - x, WEEK) / DAY, 0); return YIELD.map(y => Math.floor(d * y)); };
  const add = (c, g) => T.forEach((k, i) => { c.t[k] = (c.t[k] || 0) + g[i]; });
  const power = () => { const r = one('SELECT data FROM saves WHERE k = ? ORDER BY ver DESC LIMIT 1', me); if (!r) return 0; const s = JSON.parse(r.data), e = s.eqB || {}; return Math.round((+s.p.atk + (+e.atk || 0)) * 10 + +s.p.max + (+e.max || 0)) || 0; };
  /* Kho: linh thạch dạng { st: {loại: n}, it: {} } */
  const vault = () => { const e = one('SELECT s FROM econ WHERE k = ?', me); return e ? JSON.parse(e.s) : { st: {}, it: {} }; };
  const pay = v => sql.exec('UPDATE econ SET s = ? WHERE k = ?', JSON.stringify(v), me);
  const state = () => {
    const m = one('SELECT c, role, ci FROM cm WHERE k = ?', me);
    if (!m) return R({ ok: true, clan: null, fee: FEE, sieu: vault().st.sieu || 0, list: db.rows('SELECT c.id AS id, c.name AS name, c.rank AS rank, COUNT(m.k) AS n FROM clan c JOIN cm m ON m.c = c.id GROUP BY c.id LIMIT 50') });
    const c = C(m.c);
    return R({ ok: true, now, me, role: m.role, checked: m.ci === today, clan: c, donated: c.day === today ? c.dx : 0,
      members: db.rows('SELECT m.k AS k, u.name AS name, m.role AS role FROM cm m JOIN users u ON u.k = m.k WHERE m.c = ? ORDER BY m.role DESC', m.c),
      mines: db.rows('SELECT m.id AS id, m.c AS c, m.s AS s, m.def AS def, c.name AS owner FROM mine m LEFT JOIN clan c ON c.id = m.c').map(x => ({ ...x, s: JSON.parse(x.s) })) });
  };
  if (M === 'GET') return state();
  const act = b.act;
  if (act === 'create' || act === 'join') {
    if (my) return err('Bạn đã ở trong một Tông môn.');
    let id, role = 0;
    if (act === 'create') {
      const name = String(b.name || '').replace(/[<>&"'\\]/g, '').trim();
      if (name.length < 3 || name.length > 20) return err('Tên Tông môn từ 3 đến 20 ký tự.');
      if (one('SELECT 1 AS n FROM clan WHERE name = ?', name)) return err('Tên Tông môn đã có.');
      const v = vault();
      if (!((v.st.sieu || 0) >= FEE)) return err('Cần ' + FEE + ' linh thạch siêu cấp trong Kho để lập tông môn.');
      v.st.sieu -= FEE; pay(v);
      sql.exec("INSERT INTO clan (name, rank, exp, t, day, dx) VALUES (?, 1, 0, '{}', 0, 0)", name);
      id = one('SELECT id FROM clan WHERE name = ?', name).id; role = 2;
    } else {
      const c = one('SELECT id, rank FROM clan WHERE id = ?', +b.id || 0);
      if (!c) return err('Không tìm thấy Tông môn.');
      if (one('SELECT COUNT(*) AS n FROM cm WHERE c = ?', c.id).n >= MEM[c.rank]) return err('Tông môn đã đủ người.');
      id = c.id;
    }
    sql.exec('INSERT INTO cm VALUES (?, ?, ?, 0)', me, id, role);
    return state();
  }
  if (!my) return err('Bạn chưa có Tông môn.');
  const c = C(my.c), boss = my.role > 0;
  if (c.day !== today) { c.day = today; c.dx = 0; }
  if (act === 'checkin') {
    if (my.ci === today) return err('Hôm nay đã điểm danh.');
    sql.exec('UPDATE cm SET ci = ? WHERE k = ?', today, me); c.exp += 20;
  } else if (act === 'donate') {
    const i = T.indexOf(b.type), n = Math.floor(+b.n);
    if (i < 0 || !(n > 0 && n <= 1e9)) return err('Số lượng không hợp lệ.');
    const v = vault();
    if (!((v.st[b.type] || 0) >= n)) return err('Kho của bạn không đủ linh thạch (hãy gửi vào Kho trước).');
    v.st[b.type] -= n; pay(v);
    c.t[b.type] = (c.t[b.type] || 0) + n;
    const x = Math.min(n * RATE[i], 2000 - c.dx); c.dx += x; c.exp += x;
  } else if (act === 'leave') {
    const n = one('SELECT COUNT(*) AS n FROM cm WHERE c = ?', c.id).n;
    if (my.role === 2 && n > 1) return err('Hãy chuyển chức Tông chủ trước khi rời.');
    sql.exec('DELETE FROM cm WHERE k = ?', me);
    if (n === 1) { sql.exec('UPDATE mine SET c = 0, def = 0 WHERE c = ?', c.id); sql.exec('DELETE FROM clan WHERE id = ?', c.id); return state(); }
  } else {
    if (!boss) return err('Chỉ Tông chủ hoặc Phó tông chủ được làm việc này.');
    if (act === 'upgrade') {
      const r = c.rank + 1, q = COST[r];
      if (!q) return err('Đã đạt bậc tối đa.');
      if (c.exp < NEED[r]) return err('Chưa đủ Tông môn EXP.');
      if ((c.t[T[q[0]]] || 0) < q[1]) return err('Quỹ Tông môn không đủ phí thăng bậc.');
      c.t[T[q[0]]] -= q[1]; c.rank = r;
    } else if (act === 'vice' || act === 'member' || act === 'lead' || act === 'kick') {
      const o = one('SELECT role FROM cm WHERE k = ? AND c = ?', String(b.k), c.id);
      if (!o || b.k === me || o.role >= my.role || (act !== 'kick' && my.role !== 2)) return err('Không đủ quyền.');
      if (act === 'kick') sql.exec('DELETE FROM cm WHERE k = ?', b.k);
      else { sql.exec('UPDATE cm SET role = ? WHERE k = ?', { vice: 1, member: 0, lead: 2 }[act], b.k); if (act === 'lead') sql.exec('UPDATE cm SET role = 1 WHERE k = ?', me); }
    } else {
      const m = one('SELECT * FROM mine WHERE id = ?', +b.id || 0);
      if (!m) return err('Không tìm thấy mỏ.');
      const s = JSON.parse(m.s), x = JSON.parse(m.x), own = m.c === c.id;
      const save = (o, def) => sql.exec('UPDATE mine SET c=?, s=?, def=?, x=? WHERE id=?', o, JSON.stringify(s), def, JSON.stringify(x), m.id);
      if (act === 'take') {
        if (own) return err('Mỏ đã thuộc Tông môn.');
        const spot = (spots || []).find(z => z.id === m.id), sv = one('SELECT data FROM saves WHERE k = ? ORDER BY ver DESC LIMIT 1', me), at = sv && JSON.parse(sv.data).pos;
        if (!spot || !at || Math.max(Math.abs(at.x - spot.x), Math.abs(at.y - spot.y)) > 1) return err('Bạn phải đến tận mỏ mới chiếm được.');
        if (one('SELECT COUNT(*) AS n FROM mine WHERE c = ?', c.id).n >= c.rank) return err('Đã đạt giới hạn mỏ của bậc Tông môn.');
        const pw = power();
        if (!pw) return err('Cần "Lưu lên máy chủ" để có đội hình.');
        const last = x[c.id] || {};
        if (m.c) {
          if (now - (last.a || 0) < 36e5) return err('Chờ 1 giờ mới đánh lại mỏ này.');
          last.a = now; x[c.id] = last;
          if (pw <= m.def) { const d = C(m.c); d.exp += 300; put(d); save(m.c, m.def); return R({ err: 'Thua đội hình thủ (' + pw + ' / ' + m.def + ').' }, 409); }
          add(c, gain(c, s));
        }
        if (now - (last.e || 0) >= DAY) { c.exp += 500; last.e = now; x[c.id] = last; }
        s.forEach((_, i) => { s[i] = now; }); save(c.id, pw);
      } else {
        if (!own) return err('Mỏ không thuộc Tông môn.');
        if (act === 'slot') { if (s.length >= 6) return err('Mỏ đã đủ 6 slot.'); s.push(now); save(c.id, m.def); }
        else if (act === 'harvest') { add(c, gain(c, s)); c.exp += 200 * s.filter(t => now - t >= WEEK).length; s.forEach((_, i) => { s[i] = now; }); save(c.id, m.def); }
        else if (act === 'def') { const pw = power(); if (!pw) return err('Cần "Lưu lên máy chủ" trước.'); save(c.id, pw); }
        else return err('Lệnh không hợp lệ.');
      }
    }
  }
  put(c); return state();
}
