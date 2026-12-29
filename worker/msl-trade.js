/* Giao dịch trực tiếp P2P: chỉ đổi hàng trong Kho máy chủ. Không có await nên hoán đổi là nguyên khối. */
import { goods, has, move, bag } from './msl-econ.js';
const out = (o, st) => new Response(JSON.stringify(o), { status: st || 200, headers: { 'Content-Type': 'application/json; charset=utf-8' } });
const TTL = 90000, empty = g => !Object.keys(g.st).length && !Object.keys(g.it).length;
export function trade(db, a, b, load, save) {
  const sql = db.sql, now = Date.now();
  sql.exec('CREATE TABLE IF NOT EXISTS trade (id TEXT PRIMARY KEY, a TEXT, b TEXT, ap TEXT, bp TEXT, d TEXT, ts INTEGER)');
  sql.exec('DELETE FROM trade WHERE ts < ?', now - TTL);
  /* không tin b.me: mã trong thế giới lấy từ bản ghi máy chủ đã xác thực bằng token */
  const me = (db.rows('SELECT wid FROM wsid WHERE k = ?', a.k)[0] || {}).wid || '', op = b.op;
  let t = db.rows('SELECT * FROM trade WHERE a = ? OR b = ?', a.k, a.k)[0];
  if (!t && me) t = db.rows("SELECT * FROM trade WHERE b = '' AND bp = ?", me)[0]; /* lời mời gửi tới mình */
  const side = t && t.a === a.k ? 0 : 1, d = t && JSON.parse(t.d);
  const put = () => sql.exec('UPDATE trade SET b = ?, d = ?, ts = ? WHERE id = ?', t.b, JSON.stringify(d), Date.now(), t.id);
  const view = msg => {
    const s = load(a.k).s;
    if (!t) return out({ ok: true, s, t: null, msg });
    const o = 1 - side;
    return out({ ok: true, s, msg, t: { invited: side === 1 && !t.b, waiting: !t.b, peer: side ? t.ap : t.bp, name: d.n[o], rev: d.rev, done: d.done,
      mine: d.o[side], theirs: d.o[o], lock: [d.l[side], d.l[o]], ok: [d.c[side], d.c[o]] } });
  };
  if (op === 'invite') {
    const to = String(b.to || '').slice(0, 40);
    if (t && !d.done) return view('Bạn đang có một giao dịch khác.');
    if (!me) return out({ err: 'Hãy kết nối lại Thế giới chung sau khi đăng nhập rồi thử lại.' }, 409);
    if (!to || me === to) return out({ err: 'Người chơi không hợp lệ.' }, 400);
    if (db.rows('SELECT 1 AS n FROM trade WHERE ap = ? OR bp = ?', to, to)[0]) return out({ err: 'Người này đang bận giao dịch.' }, 409);
    if (t) sql.exec('DELETE FROM trade WHERE id = ?', t.id);
    const nd = { n: [a.name, ''], o: [bag(), bag()], l: [0, 0], c: [0, 0], rev: 1, done: 0 };
    sql.exec("INSERT INTO trade (id, a, b, ap, bp, d, ts) VALUES (?, ?, '', ?, ?, ?, ?)", crypto.randomUUID(), a.k, me, to, JSON.stringify(nd), now);
    t = db.rows('SELECT * FROM trade WHERE a = ?', a.k)[0];
    return out({ ok: true, s: load(a.k).s, t: { waiting: true, peer: to } });
  }
  if (!t) return view();
  if (op === 'cancel') { sql.exec('DELETE FROM trade WHERE id = ?', t.id); t = null; return view('Đã hủy giao dịch.'); }
  if (d.done) return view();
  if (op === 'accept' && side === 1 && !t.b) { t.b = a.k; d.n[1] = a.name; put(); return view(); }
  if (!t.b) { if (side === 0) put(); return view(); }
  if (op === 'offer') {
    const n = Object.keys((b.g && b.g.st) || {}).length + Object.keys((b.g && b.g.it) || {}).length, g = n ? goods(b.g) : bag();
    if (!g || !has(load(a.k).s, g)) return view('Đề nghị không hợp lệ hoặc Kho không đủ.');
    d.o[side] = g; d.l = [0, 0]; d.c = [0, 0]; d.rev++;
  } else if (op === 'lock' || op === 'confirm') {
    if (b.rev !== d.rev) return view('Đề nghị vừa thay đổi, hãy xem lại.');
    if (op === 'lock') d.l[side] = 1;
    else if (d.l[0] && d.l[1]) d.c[side] = 1;
    if (d.c[0] && d.c[1]) {
      const A = load(t.a), B = load(t.b);
      if ((empty(d.o[0]) && empty(d.o[1])) || !has(A.s, d.o[0]) || !has(B.s, d.o[1])) { d.l = [0, 0]; d.c = [0, 0]; d.rev++; put(); return view('Không thể đổi: đề nghị trống hoặc Kho không đủ.'); }
      move(A.s, d.o[0], -1); move(B.s, d.o[1], -1); move(A.s, d.o[1], 1); move(B.s, d.o[0], 1);
      save(t.a, A); save(t.b, B); d.done = 1;
    }
  }
  put(); return view();
}
