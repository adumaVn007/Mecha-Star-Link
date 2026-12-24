/* msl-notice.js — Thông báo toàn máy chủ (lưu trong Durable Object World).
   GET /api/notice              ai cũng đọc được
   POST /api/notice             cần khóa quản trị  {title, text, level:'thuong'|'quan', hours}
   DELETE /api/notice?id=N      cần khóa quản trị
   Khóa quản trị là secret ADMIN_KEY đặt trên Cloudflare, KHÔNG ghi vào code. */
const KEEP = 50, fails = new Map();
const clean = (s, n) => String(s == null ? '' : s).replace(/[\u0000-\u0009\u000b-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, '').trim().slice(0, n);
const digest = async s => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));

export function noticeInit(sql) {
  sql.exec('CREATE TABLE IF NOT EXISTS notices (id INTEGER PRIMARY KEY AUTOINCREMENT, ts INTEGER NOT NULL, exp INTEGER NOT NULL, level TEXT NOT NULL, title TEXT NOT NULL, text TEXT NOT NULL)');
}
export function noticeList(sql) {
  return sql.exec('SELECT id, ts, exp, level, title, text FROM notices WHERE exp > ? ORDER BY id DESC LIMIT ?', Date.now(), KEEP).toArray();
}
/* Dùng được cả cho sự kiện do máy chủ tự phát: noticePublish(sql, {...}) rồi bcast({t:'notice', n}). */
export function noticePublish(sql, b) {
  const text = clean(b && b.text, 500); if (!text) return null;
  const title = clean(b.title, 60).replace(/\n/g, ' ') || 'Thông báo';
  const level = b.level === 'quan' ? 'quan' : 'thuong';
  const hours = Math.max(1, Math.min(720, Math.round(+b.hours) || 72)), ts = Date.now();
  const n = sql.exec('INSERT INTO notices (ts, exp, level, title, text) VALUES (?, ?, ?, ?, ?) RETURNING id, ts, exp, level, title, text', ts, ts + hours * 36e5, level, title, text).one();
  sql.exec('DELETE FROM notices WHERE exp <= ? OR id <= ?', ts, n.id - KEEP);
  return n;
}
export async function noticeHandle(req, sql, env, bcast) {
  const R = (o, st) => new Response(JSON.stringify(o), { status: st || 200 });
  if (req.method === 'GET') return R({ ok: true, list: noticeList(sql) });
  if (req.method !== 'POST' && req.method !== 'DELETE') return R({ err: 'Phương thức không hỗ trợ.' }, 405);
  if (!env.ADMIN_KEY || env.ADMIN_KEY.length < 12) return R({ err: 'Máy chủ chưa đặt ADMIN_KEY (tối thiểu 12 ký tự).' }, 503);
  const ip = req.headers.get('X-IP') || '?', now = Date.now();
  if (fails.size > 5000) fails.clear();
  let f = fails.get(ip); if (!f || now - f[1] > 6e5) f = [0, now];
  if (f[0] >= 8) return R({ err: 'Nhập sai khóa quá nhiều lần, thử lại sau 10 phút.' }, 429);
  const key = (req.headers.get('Authorization') || '').replace(/^Bearer /, '');
  const a = await digest(key), b = await digest(env.ADMIN_KEY);
  if (a.reduce((d, v, i) => d | (v ^ b[i]), 0)) { f[0]++; fails.set(ip, f); return R({ err: 'Sai khóa quản trị.' }, 403); }
  if (req.method === 'DELETE') {
    const id = Math.floor(+new URL(req.url).searchParams.get('id')) || 0;
    sql.exec('DELETE FROM notices WHERE id = ?', id);
    bcast({ t: 'notice', del: id });
    return R({ ok: true });
  }
  let body; try { body = JSON.parse(await req.text()); } catch (e) { return R({ err: 'Dữ liệu không hợp lệ.' }, 400); }
  const n = body && noticePublish(sql, body);
  if (!n) return R({ err: 'Chưa nhập nội dung.' }, 400);
  bcast({ t: 'notice', n });
  return R({ ok: true, n });
}
