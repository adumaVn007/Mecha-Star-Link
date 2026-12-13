/* msl-social.js — Bạn bè, nhân mạch, kẻ thù, đạo lữ, tin nhắn riêng. Chỉ chạy sau khi đã xác thực. */
const R = (o, s) => new Response(JSON.stringify(o), { status: s || 200 });
export function socialInit(sql) {
  sql.exec('CREATE TABLE IF NOT EXISTS rel (k TEXT NOT NULL, o TEXT NOT NULL, t TEXT NOT NULL, PRIMARY KEY (k, o))');
  sql.exec('CREATE TABLE IF NOT EXISTS couple (k TEXT PRIMARY KEY, o TEXT NOT NULL)');
  sql.exec('CREATE TABLE IF NOT EXISTS msg (id INTEGER PRIMARY KEY AUTOINCREMENT, f TEXT NOT NULL, t TEXT NOT NULL, x TEXT NOT NULL, ts INTEGER NOT NULL)');
  sql.exec('CREATE TABLE IF NOT EXISTS seen (k TEXT PRIMARY KEY, id INTEGER NOT NULL)');
}
export function social(db, a, M, p, b) {
  const sql = db.sql, me = a.k;
  if (M === 'GET' && p === '/api/social') {
    const rel = db.rows('SELECT r.o AS k, u.name AS name, r.t AS t FROM rel r JOIN users u ON u.k = r.o WHERE r.k = ?', me);
    const mine = db.rows('SELECT c.o AS k, u.name AS name FROM couple c JOIN users u ON u.k = c.o WHERE c.k = ?', me)[0] || null;
    const asks = db.rows('SELECT c.k AS k, u.name AS name FROM couple c JOIN users u ON u.k = c.k WHERE c.o = ?', me);
    /* f = '' là thông báo hệ thống */
    const msgs = db.rows('SELECT m.id AS id, m.f AS f, m.t AS t, m.x AS x, u.name AS name FROM msg m LEFT JOIN users u ON u.k = CASE WHEN m.f = ? THEN m.t ELSE m.f END WHERE m.f = ? OR m.t = ? ORDER BY m.id DESC LIMIT 200', me, me, me).reverse();
    const s = db.rows('SELECT id FROM seen WHERE k = ?', me)[0];
    return R({ ok: true, me, rel, mine, asks, msgs, seen: s ? s.id : 0 });
  }
  if (M !== 'POST') return R({ err: 'Không tìm thấy.' }, 404);
  if (p === '/api/social/seen') { sql.exec('INSERT OR REPLACE INTO seen (k, id) VALUES (?, ?)', me, Math.floor(+b.id) || 0); return R({ ok: true }); }
  const name = String(b.user || '').trim();
  const u = db.rows('SELECT k FROM users WHERE k = ? OR name = ? COLLATE NOCASE LIMIT 1', name, name)[0];
  if (!u || u.k === me) return R({ err: 'Không tìm thấy người chơi này.' }, 404);
  if (p === '/api/social/rel') {
    if (['ban', 'mach', 'thu'].includes(b.t)) {
      if (db.rows('SELECT COUNT(*) AS n FROM rel WHERE k = ?', me)[0].n >= 200) return R({ err: 'Danh sách đã đầy (200).' }, 409);
      sql.exec('INSERT OR REPLACE INTO rel (k, o, t) VALUES (?, ?, ?)', me, u.k, b.t);
    } else if (b.t === 'xoa') sql.exec('DELETE FROM rel WHERE k = ? AND o = ?', me, u.k);
    else if (b.t === 'dl') sql.exec('INSERT OR REPLACE INTO couple (k, o) VALUES (?, ?)', me, u.k);
    else if (b.t === 'huydl') sql.exec('DELETE FROM couple WHERE k = ? AND o = ?', me, u.k);
    else return R({ err: 'Dữ liệu không hợp lệ.' }, 400);
    return R({ ok: true });
  }
  if (p === '/api/social/msg') {
    const x = String(b.text || '').trim().slice(0, 200);
    if (!x) return R({ err: 'Tin nhắn trống.' }, 400);
    if (db.hit(db.regs, 'msg:' + me, 20, 60000, true)) return R({ err: 'Bạn gửi quá nhanh.' }, 429);
    if (db.rows("SELECT 1 AS n FROM rel WHERE k = ? AND o = ? AND t = 'thu'", u.k, me)[0]) return R({ err: 'Không gửi được cho người này.' }, 403);
    sql.exec('INSERT INTO msg (f, t, x, ts) VALUES (?, ?, ?, ?)', me, u.k, x, Date.now());
    return R({ ok: true });
  }
  return R({ err: 'Không tìm thấy.' }, 404);
}
