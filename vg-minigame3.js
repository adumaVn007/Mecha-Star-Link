/* vg-minigame3.js — Du Hí Quán v2: Cờ Tướng · Cờ Vây 9×9 · Mạt Chược (rút gọn). Đấu người qua VG.net, thiếu người thì bot. Không phát thưởng, không đụng save. */
(function (g) {
'use strict';
var VG = g.VG = g.VG || {}, M = VG.mini;
/* ===== Cờ Tướng: mảng 90 ô, chữ HOA = đỏ (bên dưới) ===== */
var XQ = { init: function () { var b = Array(90).fill(''), r = 'rneakaenr'; for (var i = 0; i < 9; i++) { b[i] = r[i]; b[81 + i] = r[i].toUpperCase(); } [19, 25].forEach(function (i) { b[i] = 'c'; b[i + 45] = 'C'; }); [27, 29, 31, 33, 35].forEach(function (i) { b[i] = 'p'; b[i + 27] = 'P'; }); return b; } };
function side(p) { return !p ? -1 : p === p.toUpperCase() ? 0 : 1; }
function pseudo(b, s) {
  var out = [];
  b.forEach(function (p, f) {
    if (side(p) !== s) return; var x = f % 9, y = f / 9 | 0, t = p.toLowerCase();
    function add(a, c) { if (a < 0 || a > 8 || c < 0 || c > 9) return; var to = c * 9 + a; if (side(b[to]) !== s) out.push([f, to]); }
    function at(a, c) { return b[c * 9 + a]; }
    function palace(a, c) { return a >= 3 && a <= 5 && (s ? c <= 2 : c >= 7); }
    var O = [[1, 0], [-1, 0], [0, 1], [0, -1]], D = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
    if (t === 'r' || t === 'c') O.forEach(function (d) { var a = x + d[0], c = y + d[1], jump = 0; for (; a >= 0 && a < 9 && c >= 0 && c < 10; a += d[0], c += d[1]) { var q = at(a, c); if (!jump) { if (!q) add(a, c); else { if (t === 'r') { add(a, c); break; } jump = 1; } } else if (q) { add(a, c); break; } } });
    else if (t === 'n') O.forEach(function (d) { var a = x + d[0], c = y + d[1]; if (a < 0 || a > 8 || c < 0 || c > 9 || at(a, c)) return; [-1, 1].forEach(function (k) { add(x + (d[0] ? 2 * d[0] : k), y + (d[1] ? 2 * d[1] : k)); }); });
    else if (t === 'e') D.forEach(function (d) { var a = x + 2 * d[0], c = y + 2 * d[1]; if (a >= 0 && a < 9 && (s ? c >= 0 && c <= 4 : c >= 5 && c <= 9) && !at(x + d[0], y + d[1])) add(a, c); });
    else if (t === 'a') D.forEach(function (d) { if (palace(x + d[0], y + d[1])) add(x + d[0], y + d[1]); });
    else if (t === 'k') { O.forEach(function (d) { if (palace(x + d[0], y + d[1])) add(x + d[0], y + d[1]); }); var v = s ? 1 : -1; for (var c = y + v; c >= 0 && c < 10; c += v) if (at(x, c)) { if (at(x, c).toLowerCase() === 'k') add(x, c); break; } }
    else { add(x, y + (s ? 1 : -1)); if (s ? y >= 5 : y <= 4) { add(x - 1, y); add(x + 1, y); } }
  });
  return out;
}
function mv(b, m) { var n = b.slice(); n[m[1]] = n[m[0]]; n[m[0]] = ''; return n; }
XQ.legal = function (b, s) { return pseudo(b, s).filter(function (m) { var n = mv(b, m), k = n.indexOf(s ? 'k' : 'K'); return !pseudo(n, 1 - s).some(function (o) { return o[1] === k; }); }); };
var VAL = { k: 10000, r: 90, c: 45, n: 40, e: 20, a: 20, p: 10 };
function ev(b, s) { var v = 0; b.forEach(function (p, i) { if (!p) return; var w = VAL[p.toLowerCase()]; if (p === 'P' && i < 45 || p === 'p' && i >= 45) w += 10; v += side(p) === s ? w : -w; }); return v; }
function search(b, s, d, a, z) {
  if (b.indexOf(s ? 'k' : 'K') < 0) return -10000 - d;
  if (!d) return ev(b, s);
  var L = pseudo(b, s).sort(function (p, q) { return (VAL[(b[q[1]] || '').toLowerCase()] || 0) - (VAL[(b[p[1]] || '').toLowerCase()] || 0); });
  for (var i = 0; i < L.length; i++) { var v = -search(mv(b, L[i]), 1 - s, d - 1, -z, -a); if (v > a) a = v; if (a >= z) break; }
  return a;
}
XQ.bot = function (b, s) { var best = null, a = -1e9; XQ.legal(b, s).forEach(function (m) { var v = -search(mv(b, m), 1 - s, 2, -1e9, -a + 1) + Math.random(); if (v > a) { a = v; best = m; } }); return best; };
/* ===== Cờ Vây 9×9: 1 đen, 2 trắng; -1 = bỏ lượt ===== */
var GO = {};
function nb(i) { var x = i % 9, o = []; if (x) o.push(i - 1); if (x < 8) o.push(i + 1); if (i > 8) o.push(i - 9); if (i < 72) o.push(i + 9); return o; }
function group(b, i) { var c = b[i], seen = {}, st = [i], cells = [], lib = {}; seen[i] = 1; while (st.length) { var p = st.pop(); cells.push(p); nb(p).forEach(function (q) { if (!b[q]) lib[q] = 1; else if (b[q] === c && !seen[q]) { seen[q] = 1; st.push(q); } }); } return { cells: cells, lib: Object.keys(lib).length }; }
GO.play = function (b, i, c, ko) {
  if (b[i]) return null; var n = b.slice(), cap = 0; n[i] = c;
  nb(i).forEach(function (q) { if (n[q] === 3 - c) { var G = group(n, q); if (!G.lib) { G.cells.forEach(function (p) { n[p] = 0; }); cap += G.cells.length; } } });
  if (!group(n, i).lib || n.join('') === ko) return null;
  return { b: n, cap: cap };
};
GO.score = function (b) {
  var s = [0, 0, 6.5], seen = {};
  b.forEach(function (c, i) {
    if (c) { s[c - 1 === 0 ? 1 : 2]++; return; } if (seen[i]) return;
    var st = [i], n = 0, owner = 0; seen[i] = 1;
    while (st.length) { var p = st.pop(); n++; nb(p).forEach(function (q) { if (b[q]) owner |= b[q]; else if (!seen[q]) { seen[q] = 1; st.push(q); } }); }
    if (owner === 1 || owner === 2) s[owner] += n;
  });
  return { black: s[1], white: s[2] };
};
GO.bot = function (b, c, ko, passed) {
  if (passed) { var sc = GO.score(b); if (c === 1 ? sc.black > sc.white : sc.white > sc.black) return -1; }
  var best = -1, bv = 0;
  for (var i = 0; i < 81; i++) {
    var N = nb(i); if (N.every(function (q) { return b[q] === c; })) continue;
    var r = GO.play(b, i, c, ko); if (!r) continue;
    var G = group(r.b, i), x = i % 9, y = i / 9 | 0, v = 3 + r.cap * 12 + Math.min(G.lib, 4) + Math.min(x, 8 - x, 2) + Math.min(y, 8 - y, 2) + Math.random() * 2;
    if (G.lib < 2 && !r.cap) v -= 20;
    N.forEach(function (q) { if (b[q] === c && group(b, q).lib === 1 && G.lib > 1) v += 9; if (b[q] === 3 - c) v += group(r.b, q) && r.b[q] && group(r.b, q).lib === 1 ? 6 : 2; });
    if (v > bv) { bv = v; best = i; }
  }
  return best;
};
/* ===== Mạt Chược rút gọn: 34 loại quân ×4; Ù tự bốc hoặc từ quân đánh ra ===== */
var MJ = {};
MJ.wall = function (seed) { var a = [], s = seed >>> 0 || 1; for (var i = 0; i < 136; i++) a.push(i >> 2); for (i = 135; i > 0; i--) { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; var j = s % (i + 1), t = a[i]; a[i] = a[j]; a[j] = t; } return a; };
function sets(c) { var i = 0; while (i < 34 && !c[i]) i++; if (i === 34) return true; var ok = false; if (c[i] >= 3) { c[i] -= 3; ok = sets(c); c[i] += 3; } if (!ok && i < 27 && i % 9 < 7 && c[i + 1] && c[i + 2]) { c[i]--; c[i + 1]--; c[i + 2]--; ok = sets(c); c[i]++; c[i + 1]++; c[i + 2]++; } return ok; }
MJ.win = function (h) { var c = Array(34).fill(0); h.forEach(function (t) { c[t]++; }); if (h.length === 14 && c.every(function (n) { return n % 2 === 0; })) return true; for (var i = 0; i < 34; i++) if (c[i] >= 2) { c[i] -= 2; var ok = sets(c); c[i] += 2; if (ok) return true; } return false; };
MJ.bot = function (h) { var c = Array(34).fill(0), best = 0, bv = 1e9; h.forEach(function (t) { c[t]++; }); h.forEach(function (t, i) { var v = (c[t] - 1) * 10; if (t < 27) [-2, -1, 1, 2].forEach(function (d) { var u = t + d; if (u >= 0 && u < 27 && (u / 9 | 0) === (t / 9 | 0) && c[u]) v += Math.abs(d) === 1 ? 4 : 2; }); if (v < bv) { bv = v; best = i; } }); return best; };
g.VG.mini3 = { XQ: XQ, GO: GO, MJ: MJ };
if (!M || !M.U) return;
/* ===== Phiên chơi ===== */
var U = M.U, S = null, NAMES = { xq: 'Cờ Tướng', cw: 'Cờ Vây', mj: 'Mạt Chược' }, CH = { k: '帥', a: '仕', e: '相', n: '傌', r: '俥', c: '炮', p: '兵' }, CHB = { k: '將', a: '士', e: '象', n: '馬', r: '車', c: '砲', p: '卒' };
var css = document.createElement('style');
css.textContent = '#vgmg .p3{display:grid;grid-template-columns:repeat(9,1fr);max-width:min(100%,56dvh);margin:6px auto;background:#c99f5f;border-radius:10px;padding:4px}#vgmg .p3 button{aspect-ratio:1;min-width:0;padding:0;border:0;background:linear-gradient(#5a3b1a,#5a3b1a) center/100% 1px no-repeat,linear-gradient(#5a3b1a,#5a3b1a) center/1px 100% no-repeat;font:bold clamp(14px,5.5vw,24px) serif;position:relative}#vgmg .p3 i{position:absolute;inset:6%;border-radius:50%;display:flex;align-items:center;justify-content:center;font-style:normal}#vgmg .p3 .r{background:#fbeecb;color:#b3231b;border:2px solid #b3231b}#vgmg .p3 .k{background:#fbeecb;color:#111;border:2px solid #111}#vgmg .p3 .b{background:#111}#vgmg .p3 .w{background:#fff}#vgmg .p3 .sel{box-shadow:inset 0 0 0 3px #137a4b}#vgmg .p3 .hint{background-color:#7fd68a88}#vgmg .p3 .riv{border-bottom:4px solid #3d7fa6}#vgmg .mjh{display:flex;flex-wrap:wrap;gap:4px;justify-content:center;margin:8px 0}#vgmg .mjh button,#vgmg .mjh span{width:38px;height:52px;border-radius:6px;border:1px solid #8a7a58;background:#fbf6e6;color:#14352a;font:bold 17px/1.1 serif;display:flex;align-items:center;justify-content:center;text-align:center;white-space:pre-line;padding:0}#vgmg .mjh span{width:30px;height:42px;font-size:13px}';
document.head.appendChild(css);
function tile(t) { return t < 27 ? (t % 9 + 1) + '\n' + '萬筒索'[t / 9 | 0] : '東南西北中發白'[t - 27]; }
function net() { return VG.net && VG.net.state === 'on' && VG.net.send ? VG.net : null; }
function alive() { return S && U.V() === S.v; }
function stop() { if (!S) return; clearInterval(S.iv); clearTimeout(S.bt); if (S.online && net()) net().send({ t: 'px' }); if (VG.net) VG.net.onPvp = null; S = null; }
function enter(k) {
  stop(); var v = { v: 'p3', g: k }; U.V(v);
  S = { k: k, v: v, ph: 'wait', t: 12, n: 1, online: false };
  S.iv = setInterval(function () {
    if (!alive()) return stop();
    if (S.ph !== 'wait') return;
    if (--S.t <= 0) { if (k === 'mj' && S.n > 1 && !S.asked) { S.asked = 1; S.t = 3; net() && net().send({ t: 'pgo' }); } else return start(Math.random() * 4e9, 0, []); }
    draw();
  }, 1000);
  if (!net()) return start(Math.random() * 4e9, 0, []);
  S.online = true; VG.net.onPvp = onNet; net().send({ t: 'pq', g: k }); draw();
}
function onNet(m) {
  if (!alive()) return;
  if (m.t === 'pwait' && S.ph === 'wait') { S.n = m.n; draw(); }
  else if (m.t === 'pm' && S.ph === 'wait') start(m.seed, m.seat, m.names);
  else if (S.ph === 'play' && (m.t === 'pmv' || m.t === 'pleft')) { (S.q[m.seat] = S.q[m.seat] || []).push(m.t === 'pmv' ? m.d : 'left'); pump(); }
}
function start(seed, me, names) {
  if (!names.length && S.online && net()) { net().send({ t: 'px' }); S.online = false; }
  S.ph = 'play'; S.me = me; S.q = {}; S.sel = -1; S.turn = 0; S.msg = ''; S.sent = false; S.count = 0;
  var n = S.k === 'mj' ? 4 : 2; S.who = []; for (var i = 0; i < n; i++) S.who.push(i === me ? 'Bạn' : names[i] || 'Bot ' + (i + 1));
  S.bots = S.who.map(function (w, i) { return i !== me && !names[i]; });
  if (S.k === 'xq') S.b = XQ.init();
  else if (S.k === 'cw') { S.b = Array(81).fill(0); S.ko = S.prev = ''; S.pass = 0; }
  else { S.wall = MJ.wall(seed); S.h = [0, 1, 2, 3].map(function () { return S.wall.splice(0, 13).sort(function (a, b) { return a - b; }); }); S.disc = []; deal(); }
  draw(); pump();
}
function end(msg) { S.ph = 'done'; S.msg = msg; if (S.online && net()) net().send({ t: 'px' }); S.online = false; draw(); }
function deal() { if (!S.wall.length) return end('Hết bài — hòa.'); S.h[S.turn].push(S.wall.pop()); if (MJ.win(S.h[S.turn])) end(S.who[S.turn] + ' Ù tự bốc!'); }
function apply(d) {
  var t = S.turn;
  if (S.k === 'xq') {
    if (!Array.isArray(d) || !XQ.legal(S.b, t).some(function (m) { return m[0] === d[0] && m[1] === d[1]; })) return;
    S.b = mv(S.b, d); S.turn = 1 - t; if (!XQ.legal(S.b, S.turn).length) return end(S.who[t] + ' thắng.'); if (++S.count >= 300) return end('Quá 300 nước — hòa.');
  } else if (S.k === 'cw') {
    if (d === -1) { S.pass++; S.ko = ''; S.msg = S.who[t] + ' bỏ lượt.'; }
    else { var r = GO.play(S.b, d, t + 1, S.ko); if (!r) return; S.ko = S.b.join(''); S.b = r.b; S.pass = 0; S.msg = ''; }
    S.turn = 1 - t;
    if (S.pass >= 2 || ++S.count >= 250) { var sc = GO.score(S.b); return end('Đen ' + sc.black + ' · Trắng ' + sc.white + ' — ' + S.who[sc.black > sc.white ? 0 : 1] + ' thắng.'); }
  } else {
    var h = S.h[t]; if (!(d >= 0 && d < h.length)) return;
    var x = h.splice(d, 1)[0]; h.sort(function (a, b) { return a - b; }); S.disc.push(x);
    for (var i = 1; i < 4; i++) { var p = (t + i) % 4; if (MJ.win(S.h[p].concat(x))) { S.h[p].push(x); return end(S.who[p] + ' Ù quân của ' + S.who[t] + '!'); } }
    S.turn = (t + 1) % 4; deal();
  }
  S.sel = -1; if (S.ph === 'play') draw();
}
function pump() {
  if (!alive() || S.ph !== 'play') return;
  var t = S.turn, q = S.q[t];
  if (q && q.length) { var d = q.shift(); if (d === 'left') { S.bots[t] = true; S.who[t] += ' (bot thay)'; draw(); } else { if (t === S.me) S.sent = false; apply(d); } return pump(); }
  if (S.bots[t]) { clearTimeout(S.bt); S.bt = setTimeout(function () {
    if (!alive() || S.ph !== 'play' || !S.bots[S.turn]) return;
    var s = S.turn; apply(S.k === 'xq' ? XQ.bot(S.b, s) : S.k === 'cw' ? GO.bot(S.b, s + 1, S.ko, S.pass) : MJ.bot(S.h[s])); pump();
  }, 450); }
}
/* nước đi của mình: online thì chờ server dội lại để mọi máy cùng thứ tự */
function play(d) { if (S.ph !== 'play' || S.turn !== S.me || S.sent) return; if (S.online && net() && S.bots.filter(Boolean).length < S.bots.length - 1) { S.sent = true; net().send({ t: 'pmv', d: d }); } else { apply(d); pump(); } }
function draw() {
  if (!alive()) return; U.head(NAMES[S.k], true); var h = '';
  if (S.ph === 'wait') h = '<p class="tx">Đang tìm người chơi (' + S.n + '/' + (S.k === 'mj' ? 4 : 2) + ')… còn ' + Math.max(0, S.t) + ' giây.</p><button class="big" data-m="p3bot">Chơi với bot ngay</button>';
  else {
    h = '<p class="tx">' + U.esc(S.msg) + (S.ph === 'play' ? ' ' + (S.turn === S.me ? '<b>Lượt của bạn</b>' : 'Lượt ' + U.esc(S.who[S.turn])) : '') + '</p>';
    if (S.k === 'mj') {
      h += '<p class="tx">' + S.who.map(U.esc).join(' · ') + ' — còn ' + S.wall.length + ' quân</p><div class="mjh">' + S.disc.slice(-24).map(function (t) { return '<span>' + tile(t) + '</span>'; }).join('') + '</div><p class="tx">Bài của bạn — chạm để đánh:</p><div class="mjh">' + S.h[S.me].map(function (t, i) { return '<button data-m="p3" data-v="' + i + '">' + tile(t) + '</button>'; }).join('') + '</div>';
    } else {
      var xq = S.k === 'xq', n = S.b.length, hints = xq && S.sel >= 0 ? XQ.legal(S.b, S.me).filter(function (m) { return m[0] === S.sel; }).map(function (m) { return m[1]; }) : [];
      h += '<div class="p3">';
      for (var j = 0; j < n; j++) { var i = xq && S.me === 1 ? n - 1 - j : j, p = S.b[i]; h += '<button data-m="p3" data-v="' + i + '" class="' + (S.sel === i ? 'sel ' : '') + (hints.indexOf(i) >= 0 ? 'hint ' : '') + (xq && (j / 9 | 0) === 4 ? 'riv' : '') + '">' + (p ? (xq ? '<i class="' + (side(p) ? 'k' : 'r') + '">' + (side(p) ? CHB : CH)[p.toLowerCase()] + '</i>' : '<i class="' + (p === 1 ? 'b' : 'w') + '"></i>') : '') + '</button>'; }
      h += '</div>' + (xq ? '' : '<p class="tx">Bạn cầm quân ' + (S.me ? 'Trắng' : 'Đen') + '</p><button class="big alt" data-m="p3" data-v="-1">Bỏ lượt</button>');
    }
    if (S.ph === 'done') h += '<button class="big" data-m="play" data-v="' + S.k + '">Ván mới</button>';
  }
  U.$('.bd').innerHTML = h;
}
function act(a, v) {
  if (!alive()) return false;
  if (a === 'p3bot') { start(Math.random() * 4e9, 0, []); return true; }
  if (a !== 'p3') return false;
  var i = +v;
  if (S.k !== 'xq') play(i);
  else if (S.ph === 'play' && S.turn === S.me) { if (side(S.b[i]) === S.me) { S.sel = i; draw(); } else if (S.sel >= 0 && XQ.legal(S.b, S.me).some(function (m) { return m[0] === S.sel && m[1] === i; })) play([S.sel, i]); }
  return true;
}
function svg(c) { return '<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="17" fill="#fbeecb" stroke="#8a622b" stroke-width="2"/><text x="20" y="28" font-size="22" text-anchor="middle" fill="#b3231b">' + c + '</text></svg>'; }
[['xq', '帥', '#e0605a', 'Đấu cờ tướng với người chơi khác hoặc bot.'], ['cw', '圍', '#8fe3cf', 'Cờ vây bàn 9×9, vây đất và bắt quân.'], ['mj', '中', '#4fa86a', 'Mạt chược 4 người, ghép bộ để Ù.']].forEach(function (d) {
  M.reg({ k: d[0], name: NAMES[d[0]], col: d[2], svg: svg(d[1]), desc: d[3], meta: function () { return 'Đấu người · thiếu người có bot · không thưởng'; }, enter: function () { enter(d[0]); }, act: act });
});
})(typeof window != 'undefined' ? window : globalThis);
