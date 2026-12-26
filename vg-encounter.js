/* vg-encounter.js — SỰ KIỆN CÓ HÌNH trên bản đồ.
   · Kỳ ngộ (type:'choice'): tranh + lời kể + 2–4 lựa chọn, thử Sức mạnh / Nhanh nhẹn / Trí tuệ, nối nhiều cảnh (next).
   · Gặp dị thú (battlevsmonster, bị tấn công): nền theo địa hình + hình dị thú + thông tin trận.
   Nội dung: database/world-events.json (sửa bằng EditEvent.html). Hình: database/event-scenes.json + assets/events/<id>.webp.
   index.html chỉ gọi vài chỗ, đều có chữ "VG.enc". Up lại index.html từ bản cũ sẽ làm mất chúng → kỳ ngộ lại thành trận đánh thường. */
window.VG = window.VG || {};
(function () {
  'use strict';
  const E = VG.enc = {}, TIER = { thuong: 'Hạ', trung: 'Trung', cao: 'Cao', sieu: 'Siêu' }, STAT = { str: 'Sức mạnh', agi: 'Nhanh nhẹn', int: 'Trí tuệ' };
  const DIFF = { easy: 85, medium: 65, hard: 45, extreme: 25 }, has = v => v != null && v !== '';
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  let C = null, SC = { terrain: {}, scenes: {} }, box = null, cur = null, raf = 0;

  E.init = function (o) {
    C = o;
    return fetch('database/event-scenes.json?t=' + Date.now()).then(r => r.ok ? r.json() : null).then(j => { if (j && j.scenes) SC = Object.assign({ terrain: {} }, j); }).catch(() => 0);
  };

  /* ===== Luật ===== */
  const defOf = id => C.world().events.find(v => v.id === id);
  const isD = d => !!(d && d.type === 'choice');
  E.isDef = isD;
  /* đang là kỳ ngộ (chưa hóa thành trận đánh) */
  E.is = e => !!(C && e && !e.kf && isD(defOf(e.id)));
  const weight = d => (+d.weight > 0 ? +d.weight : 1);
  function mine(d) {
    const S = C.ST(), lv = S.p.lv, dn = S.evDone && S.evDone[d.id];
    if (has(d.minRank) && lv < +d.minRank || has(d.maxRank) && lv > +d.maxRank) return false;
    return !(dn != null && (d.once || +d.cooldown > 0 && (S.day | 0) - dn < +d.cooldown));
  }
  /* sự kiện nào được sinh lúc này (hidden = chỉ mở qua "next") */
  E.can = function (d) {
    if (d.hidden) return false; if (!C || !C.ST()) return !isD(d);
    return mine(d) && !(isD(d) && C.ST().realm) && !(d.once && C.ST().events.some(x => x.id === d.id));
  };
  E.pick = function (L) {
    let r = Math.random() * L.reduce((a, d) => a + weight(d), 0);
    for (const d of L) if ((r -= weight(d)) <= 0) return d; return L[L.length - 1];
  };
  E.done = function (id) { const S = C.ST(); if (!id) return; (S.evDone = S.evDone || {})[id] = S.day | 0; };
  /* Việc dở của từng sự kiện (kf = đã nổi giận, sub = đang ở cảnh nào) lưu theo uid trong bản lưu,
     nên tải lại trang hay máy chủ gửi lại danh sách cũng không làm lại từ đầu được. */
  function note(ev, v) { const S = C.ST(), M = S.encSt = S.encSt || {}; if (v) M[ev.uid] = v; else delete M[ev.uid]; const L = Object.keys(M); if (L.length > 60) delete M[L[0]]; ev.kf = v && v.kf; ev.sub = v && v.sub; }
  E.keep = function (L) { const M = C && C.ST() && C.ST().encSt; if (M) L.forEach(e => { const v = M[e.uid]; if (v) { e.kf = v.kf; e.sub = v.sub; } }); return L; };
  /* tỉ lệ: so chỉ số với mức trung bình của cảnh giới (10 + 10/3 điểm mỗi cảnh giới), kẹp 5–95% */
  E.chance = function (c) {
    if (!c || !c.check) return 100; const p = C.ST().p, avg = 10 + 10 * Math.max(0, p.lv | 0) / 3, b = DIFF[c.check.diff] || 65;
    return Math.max(5, Math.min(95, Math.round(b + 40 * ((+p[c.check.stat] || 10) / avg - 1))));
  };

  /* Trao kết quả. Trả về danh sách [loại, chữ] để hiện */
  function give(o, cost) {
    const S = C.ST(), p = S.p, st = S.stones = S.stones || {}, out = [], add = {};
    for (const k in TIER) if (+cost[k] > 0) { st[k] -= +cost[k]; out.push(['bad', '−' + cost[k] + ' linh thạch ' + TIER[k]]); }
    const xp = +o.xp > 0 ? Math.max(1, Math.round(+o.xp * C.GM.xpScale(p.lv))) : 0;
    for (const k in TIER) { const r = o.stone && o.stone[k]; if (Array.isArray(r) && +r[1] > 0) add[k] = C.GM.ri(Math.max(0, +r[0] || 0), +r[1]); }
    if (xp || Object.keys(add).length) { const g = VG.quest.grant({ xp, stones: add }); if (g.ok && g.msg) out.push(['good', g.msg]); }
    (o.drops || []).forEach(it => {
      if (!it || !it.id || Math.random() * 100 >= (has(it.chance) ? +it.chance : 100)) return;
      const g = VG.quest.grant({ items: [{ id: String(it.id), q: Math.max(1, Math.round(+it.q) || 1) }] });
      out.push(g.ok ? ['good', g.msg] : ['bad', 'Không nhận được ' + ((VG.bag.nameOf && VG.bag.nameOf(it.id)) || it.id) + ' (' + g.msg + ')']);
    });
    const bar = (k, max, name, min) => { if (!+o[k]) return; const a = p[k] | 0; p[k] = Math.max(min, Math.min(max, a + Math.round(max * o[k] / 100))); const d = p[k] - a; if (d) out.push([d > 0 ? 'good' : 'bad', (d > 0 ? '+' : '−') + Math.abs(d) + ' ' + name]); };
    bar('hp', C.hpMax(), 'HP', 1); bar('en', p.enMax | 0, 'linh lực', 0);
    out.stones = Object.keys(add).length ? add : null;
    return out;
  }

  function choose(i) {
    if (!cur || cur.state !== 'ask') return; const { ev, d } = cur, c = (d.choices || [])[i], S = C.ST(), cost = c && c.cost || {};
    if (!c || !mine(d) || has(c.minRank) && S.p.lv < +c.minRank) return;
    for (const k in TIER) if (+cost[k] > 0 && ((S.stones || {})[k] | 0) < +cost[k]) return C.toast('Không đủ linh thạch.');
    const pc = E.chance(c), win = !c.check || Math.random() * 100 < pc, o = (win ? c.ok : c.fail) || {};
    const out = give(o, cost), next = o.next && isD(defOf(o.next)) ? o.next : null;
    /* Kết quả được tính và LƯU NGAY, phần sau chỉ là trình diễn: tắt game giữa chừng không chọn lại được */
    if (o.fight) note(ev, { kf: 1 });
    else if (next) note(ev, { sub: next });
    else if (!(o.keep && !c.check)) { note(ev); C.remove(ev); E.done(ev.id); }
    C.rebuild(); C.say(d.name + ': ' + (c.check ? (win ? 'thành công. ' : 'thất bại. ') : '') + (out.map(x => x[1]).join(', ') || 'không có gì thay đổi') + '.');
    C.persist(); C.renderHUD(); cur.state = 'roll';
    const show = () => result(o, out, c, win, next, i);
    if (c.check) roll(pc, win, STAT[c.check.stat] || c.check.stat, show); else show();
  }

  /* ===== Hình ===== */
  function scene(id, ev, mon) {
    const s = Object.assign({}, SC.scenes[id] || {}), t = C.terrain(ev.x, ev.y);
    let bg = s.bg || SC.terrain[t] || 4; if (!s.bg && t === 'rock') bg = mon && /hoa_|than_dieu/.test(mon.img || '') ? 3 : 2;
    s.url = s.img ? 'assets/events/' + (typeof s.img === 'string' ? s.img : id + '.webp') + '?v=' + (SC.v || 1) : null;
    s.back = 'assets/combat-bg/battle_0' + bg + '.webp';
    if (mon && mon.img) s.actors = [{ src: mon.img, x: 30, y: 94, h: 70, mon: 1 }];
    return s;
  }
  const actor = a => `<img class="ve-ac${a.mon ? ' mon' : ''}" src="${esc(a.src)}" alt="" style="left:${+a.x}%;bottom:${100 - a.y}%;height:${+a.h}%;--t:translateX(-50%) rotate(${+a.rot || 0}deg)${a.flip ? ' scaleX(-1)' : ''};${a.dim ? `--f:brightness(${+a.dim}) saturate(.6)` : ''}">` + (a.glow ? `<i class="ve-gl" style="left:${+a.x}%;bottom:${100 - a.y + 8}%;--c:${esc(a.glow)}"></i>` : '');

  /* hiệu ứng nhẹ phủ lên tranh; tắt khi đồ họa Thấp hoặc máy bật "giảm chuyển động" */
  const FX = {
    ember: ['#ffb35a', '#ff6a2a'], spark: ['#8fe6ff', '#d8f7ff'], leaf: ['#9be07a', '#d9f0a0'], dust: ['#e8d3a0', '#cbb27a'], glow: ['#7fe0ff', '#ffe08b'], mist: ['#ffffff', '#cfe6f2'], rift: ['#b98ce0', '#6fd8ff']
  };
  function fx(cv, kind) {
    cancelAnimationFrame(raf); const pal = FX[kind]; if (!pal || C.lowGfx() || matchMedia('(prefers-reduced-motion:reduce)').matches) return;
    const W = cv.width = 320, H = cv.height = 180, g = cv.getContext('2d'), N = kind === 'mist' ? 9 : 34, up = kind === 'ember' || kind === 'glow' || kind === 'rift' ? -1 : 1;
    const P = Array.from({ length: N }, (_, i) => ({ x: Math.random() * W, y: Math.random() * H, s: .3 + Math.random() * .7, k: i % 2, a: Math.random() * 6.3 })); let last = 0;
    const L = Array.from({ length: 5 }, (_, i) => { let y = 24, x = 96 + (i - 2) * 9; const q = [[x, y]]; while (y < 138) { y += 8 + Math.random() * 10; x += (Math.random() - .5) * 20; q.push([x, y]); } return q; });
    const R = []; for (let y = 18; y <= 146; y += 8) R.push([-(3 + 13 * Math.sin((y - 18) / 128 * Math.PI)) + (Math.random() - .5) * 7, y]); for (let y = 146; y >= 18; y -= 8) R.push([(3 + 13 * Math.sin((y - 18) / 128 * Math.PI)) + (Math.random() - .5) * 7, y]);
    (function f(t) {
      if (!cur || !cv.isConnected) return; raf = requestAnimationFrame(f); if (t - last < 40) return; last = t; g.clearRect(0, 0, W, H);
      if (kind === 'rift') {
        const k = 1 + .12 * Math.sin(t / 420), G = g.createRadialGradient(96, 82, 4, 96, 82, 74); G.addColorStop(0, '#b98ce0aa'); G.addColorStop(1, '#b98ce000'); g.globalAlpha = .75 + .25 * Math.sin(t / 300); g.fillStyle = G; g.fillRect(16, 4, 160, 156);
        g.globalAlpha = 1; g.beginPath(); R.forEach((q, i) => { const X = 96 + q[0] * k, Y = q[1]; i ? g.lineTo(X, Y) : g.moveTo(X, Y); }); g.closePath(); g.fillStyle = '#0a0618'; g.fill(); g.lineWidth = 2; g.strokeStyle = '#cfe9ff'; g.stroke();
        for (let i = 0; i < 16; i++) { g.globalAlpha = .4 + .6 * Math.abs(Math.sin(t / 500 + i)); g.fillStyle = pal[i % 2]; g.fillRect(96 + (i * 37 % 15 - 7) | 0, 34 + (i * 53 % 96), 1, 1); }
      }
      if (kind === 'rift') L.forEach((q, i) => { g.globalAlpha = .45 + .45 * Math.sin(t / 260 + i * 1.7); g.strokeStyle = i % 2 ? pal[0] : pal[1]; g.lineWidth = i === 2 ? 3 : 1.4; g.beginPath(); q.forEach((p, j) => j ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.stroke(); });
      for (const p of P) {
        p.a += .05; p.y += up * p.s * (kind === 'mist' ? .06 : .7); p.x += Math.sin(p.a) * .5 + (kind === 'dust' || kind === 'mist' ? .5 : 0);
        if (p.y < -4) p.y = H + 3; if (p.y > H + 4) p.y = -3; if (p.x > W + 40) p.x = -40; g.fillStyle = pal[p.k];
        if (kind === 'mist') { const r = 34 + 22 * p.s, G = g.createRadialGradient(p.x, H * .72 + p.y * .2, 0, p.x, H * .72 + p.y * .2, r); G.addColorStop(0, pal[p.k] + '30'); G.addColorStop(1, pal[p.k] + '00'); g.globalAlpha = 1; g.fillStyle = G; g.fillRect(p.x - r, H * .72 + p.y * .2 - r, 2 * r, 2 * r); }
        else { g.globalAlpha = .35 + .5 * Math.abs(Math.sin(p.a)); g.fillRect(p.x | 0, p.y | 0, p.s > .7 ? 2 : 1, p.s > .7 ? 2 : 1); }
      }
    })(0);
  }

  /* ===== Màn hình ===== */
  function css() {
    if (document.getElementById('vencCss')) return; const s = document.createElement('style'); s.id = 'vencCss';
    s.textContent = `
body:has(#venc) #vggf,body:has(#venc) #vggt{display:none}
#venc{position:fixed;inset:0;z-index:58;background:#060a0d;color:#efe6d0;font-family:VGVi,Georgia,"Noto Serif","Times New Roman",serif;overflow:hidden;animation:veIn .28s ease-out}
#venc *{box-sizing:border-box}@keyframes veIn{from{opacity:0}}
.ve-pic{position:absolute;inset:0 0 21% 0;overflow:hidden;background:#0b1217}
.ve-pic>*{position:absolute}.ve-bg{inset:0;width:100%;height:100%;object-fit:cover;object-position:50% 62%;animation:veZoom 14s ease-out both}@keyframes veZoom{from{transform:scale(1.07)}}
.ve-ac{transform:var(--t);transform-origin:50% 60%;filter:var(--f,none) drop-shadow(0 6px 6px #000a);animation:veAc .5s .08s ease-out both}.ve-ac.mon{animation:veAc .5s .08s ease-out both,veBr 3.4s .6s ease-in-out infinite}
@keyframes veAc{from{opacity:0;margin-left:-26px}}@keyframes veBr{50%{margin-bottom:7px}}
.ve-gl{width:20%;aspect-ratio:1;transform:translateX(-50%);background:radial-gradient(circle,var(--c) 0,transparent 62%);opacity:.5;mix-blend-mode:screen;animation:veGl 2.6s ease-in-out infinite}@keyframes veGl{50%{opacity:.18}}
.ve-fx{inset:0;width:100%;height:100%;image-rendering:pixelated}
.ve-sh{inset:0;background:linear-gradient(90deg,transparent 42%,#060a0dcc 70%,#060a0df0),linear-gradient(0deg,#060a0d,transparent 24%);transition:opacity .5s}
#venc.end .ve-tx{height:27%}#venc.end .ve-pic{bottom:27%}
#venc.end .ve-sh{background:linear-gradient(0deg,#060a0d,transparent 26%)}
.ve-hd{position:absolute;left:calc(16px + var(--sal,0px));top:calc(14px + var(--sat,0px));display:flex;align-items:center;gap:10px;max-width:56%;padding:7px 16px 7px 9px;background:linear-gradient(90deg,#0c1519f2,#0c1519b0);border:1px solid #8d754b;border-radius:3px 14px 14px 3px}
.ve-hd i{flex:none;width:32px;height:32px;border-radius:50%;display:grid;place-items:center;font-style:normal;font-size:17px;background:#1d1812;border:2px solid var(--tc)}
.ve-hd b{display:block;font-size:clamp(19px,1.35vw,28px);line-height:1.2;color:#f0d9a0}.ve-hd small{font-size:12px;color:var(--tc)}
.ve-tx{position:absolute;left:0;right:0;bottom:0;height:21%;min-height:86px;padding:10px calc(22px + var(--sar,0px)) calc(8px + var(--sab,0px)) calc(22px + var(--sal,0px));display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;text-align:center;background:#060a0d;border-top:1px solid #8d754b66;overflow:auto}
.ve-tx p{margin:0;max-width:46em;font-size:clamp(19px,1.3vw,27px);line-height:1.5;text-wrap:balance}
.ve-ch{position:absolute;right:calc(20px + var(--sar,0px));top:calc(10px + var(--sat,0px));bottom:calc(21% + 8px);width:min(max(400px,27vw),41%);display:flex;flex-direction:column;justify-content:center;gap:9px;overflow:auto;scrollbar-width:none}
.ve-b{flex:none;width:100%;min-height:50px;padding:.45em 18px;font:inherit;font-size:clamp(16px,1.12vw,23px);line-height:1.25;text-align:center;color:#2a1d0d;cursor:pointer;background:linear-gradient(#f3e8cd,#d8c397);border:1px solid #6b5130;border-radius:4px;box-shadow:inset 0 0 0 2px #f9f1dc,inset 0 0 0 3px #b8975c,0 3px 8px #0009;animation:veB .3s ease-out both}
@keyframes veB{from{opacity:0;transform:translateX(24px)}}
.ve-b small{display:block;margin-top:2px;font-size:.78em;color:#6b4c22}.ve-b small em{font-style:normal;font-weight:bold}
.ve-b:hover:not(:disabled),.ve-b:focus-visible{background:linear-gradient(#fff6de,#ecd6a4);outline:2px solid #ffe08b;outline-offset:1px}.ve-b:active:not(:disabled){transform:translateY(1px)}
.ve-b:disabled{opacity:.55;cursor:default}.ve-b.go{background:linear-gradient(#c8543c,#8a2c1c);color:#fff3dc;border-color:#4d150c;box-shadow:inset 0 0 0 2px #e2825f,inset 0 0 0 3px #6d2114,0 3px 8px #0009;font-weight:bold}
.ve-b.lv{min-height:44px;background:#0f1a1fe6;color:#d9cdb0;border-color:#8d754b;box-shadow:none;font-size:clamp(14.5px,1vw,20px)}
.ve-b.lv:hover{background:#1b2b32}
.ve-in{padding:9px 14px;background:#0c1519e0;border:1px solid #8d754b88;border-radius:4px;font-size:clamp(14.5px,1vw,20px)}.ve-in div{display:flex;justify-content:space-between;gap:12px;padding:3px 0}.ve-in span:first-child{color:#a8b6b4}
.ve-rw{display:flex;flex-wrap:wrap;justify-content:center;gap:7px}.ve-rw span{padding:3px 12px;border-radius:12px;font-size:14px;background:#17322a;border:1px solid #4f9a78;color:#b9f0cf;animation:vePop .35s ease-out both}.ve-rw .bad{background:#3a1a17;border-color:#a4574b;color:#ffc4b8}
@keyframes vePop{from{opacity:0;transform:scale(.6)}60%{transform:scale(1.12)}}
.ve-ok{color:#8fe3a0}.ve-no{color:#ff9a8f}
.ve-ct{flex:none;width:min(260px,60%);min-height:44px}
.ve-ro{position:absolute;left:50%;top:36%;transform:translate(-50%,-50%);width:min(520px,78%);padding:16px 20px 18px;text-align:center;background:#0c1519f0;border:1px solid #c9a662;border-radius:6px;box-shadow:0 10px 40px #000}
.ve-ro b{font-size:18px;color:#f0d9a0}.ve-ba{position:relative;height:22px;margin-top:12px;border-radius:3px;background:linear-gradient(#6d2a22,#4a1812);border:1px solid #8d754b;overflow:hidden}
.ve-ba u{position:absolute;inset:0 auto 0 0;background:linear-gradient(#5fc08a,#2f7d55)}.ve-ba i{position:absolute;top:-2px;bottom:-2px;width:4px;margin-left:-2px;background:#fff6d8;box-shadow:0 0 8px #ffe08b}
.ve-ro small{display:flex;justify-content:space-between;margin-top:6px;font-size:13px;color:#a8b6b4}
@media(max-height:460px){.ve-hd{padding:4px 13px 4px 6px;top:calc(8px + var(--sat,0px))}.ve-hd i{width:26px;height:26px;font-size:14px}.ve-hd b{font-size:15px}.ve-hd small{font-size:11px}.ve-tx p{font-size:14px;line-height:1.4}.ve-tx{padding-top:6px;gap:5px}.ve-b{min-height:44px;font-size:14px;padding:4px 12px}.ve-b small{font-size:11.5px;margin-top:0}.ve-ch{gap:6px}.ve-rw span{font-size:12.5px;padding:2px 9px}.ve-in{font-size:13px;padding:6px 11px}#venc.end .ve-tx{height:38%}#venc.end .ve-pic{bottom:38%}}
@media(max-aspect-ratio:1/1){.ve-pic{bottom:58%}.ve-tx{bottom:40%;height:18%}.ve-ch{left:16px;right:16px;width:auto;top:60%;bottom:12px}.ve-sh{background:linear-gradient(0deg,#060a0d,transparent 24%)}#venc.end .ve-tx{height:40%;bottom:0}#venc.end .ve-pic{bottom:40%}}
@media(prefers-reduced-motion:reduce){#venc,#venc *{animation:none!important}}`;
    document.head.appendChild(s);
  }
  function mount(o) {
    css(); if (box) box.remove(); const s = o.scene; box = document.createElement('div'); box.id = 'venc'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', o.name); box.style.setProperty('--tc', o.color);
    box.innerHTML = `<div class="ve-pic"><img class="ve-bg" src="${esc(s.url || s.back)}" alt="">${s.url ? '' : (s.actors || []).map(actor).join('')}<canvas class="ve-fx"></canvas><div class="ve-sh"></div></div>
<div class="ve-hd"><i>${esc(o.icon)}</i><div><b>${esc(o.name)}</b><small>${esc(o.sub)}</small></div></div><div class="ve-tx" aria-live="polite">${o.text}</div><div class="ve-ch">${o.side}</div>`;
    /* tranh riêng tải lỗi → quay về cảnh ghép */
    const im = box.querySelector('.ve-bg'); im.onerror = () => { im.onerror = null; if (s.url) { im.src = s.back; im.insertAdjacentHTML('afterend', (s.actors || []).map(actor).join('')); } };
    box.addEventListener('click', e => { const b = e.target.closest('[data-e]'); if (b && !b.disabled) act(b.dataset.e); });
    document.body.appendChild(box); C.setModal(true); fx(box.querySelector('canvas'), s.fx);
    [...box.querySelectorAll('.ve-b')].forEach((b, i) => { b.style.animationDelay = .12 + i * .06 + 's'; });
    (box.querySelector('.ve-b:not(:disabled)') || box).focus({ preventScroll: true });
  }
  function act(a) {
    if (a === 'x') return E.close(); if (a === 'fight') { if (cur.going) return; cur.going = 1; return C.fight(cur.ev, cur.ambush); }
    if (a === 'next') { const ev = cur.ev; return open(ev); } if (a[0] === 'c') choose(+a.slice(1));
  }
  E.close = function () { if (!box) return; const am = cur && cur.ambush; box.remove(); box = cur = null; cancelAnimationFrame(raf); C.closed(am); };
  E.isOpen = () => !!box;
  addEventListener('keydown', e => {
    if (!box || !cur) return; const k = e.key;
    if (k === 'Escape') { const b = box.querySelector('[data-e="x"]'); if (b) { e.preventDefault(); e.stopImmediatePropagation(); b.click(); } }
    else if (k >= '1' && k <= '5') { const b = box.querySelectorAll('.ve-b')[k - 1]; if (b) b.click(); }
    else if (k === 'ArrowDown' || k === 'ArrowUp') { const L = [...box.querySelectorAll('.ve-b:not(:disabled)')], i = L.indexOf(document.activeElement); if (L.length) { e.preventDefault(); L[(i + (k === 'ArrowDown' ? 1 : L.length - 1)) % L.length].focus(); } }
  }, true);

  function open(ev) {
    const top = defOf(ev.id), d = ev.sub && defOf(ev.sub) || top, T = C.tier(ev), S = C.ST(), id = d.id;
    cur = { ev, d, state: 'ask' }; let side = '', text = d.desc || '';
    if (!mine(top)) { const dn = S.evDone && S.evDone[top.id] != null; text = dn ? 'Bạn đã trải qua kỳ ngộ này' + (top.once ? '.' : ', hãy quay lại sau.') : 'Cảnh giới của bạn chưa hợp với kỳ ngộ này.'; }
    else side = (d.choices || []).map((c, i) => {
      if (!c || has(c.minRank) && S.p.lv < +c.minRank) return ''; const cost = c.cost || {}, ks = Object.keys(TIER).filter(k => +cost[k] > 0), lack = ks.some(k => ((S.stones || {})[k] | 0) < +cost[k]);
      const sub = [c.check ? `${esc(STAT[c.check.stat] || c.check.stat)} <em>${E.chance(c)}%</em>` : '', ks.length ? 'Tốn ' + ks.map(k => cost[k] + ' linh thạch ' + TIER[k]).join(', ') : '', lack ? '<em>không đủ</em>' : ''].filter(Boolean).join(' · ');
      return `<button class="ve-b" data-e="c${i}"${lack ? ' disabled' : ''}>${esc(c.text || '…')}${sub ? `<small>${sub}</small>` : ''}</button>`;
    }).join('');
    /* đang giữa chuỗi cảnh vẫn rời đi được: quay lại sẽ tiếp đúng cảnh đó */
    side += `<button class="ve-b lv" data-e="x">${side ? 'Rời đi, quay lại sau' : 'Rời đi'}</button>`;
    mount({ name: d.name, sub: 'Kỳ ngộ · ' + T.name, icon: d.icon || T.icon || '✧', color: T.color, text: `<p>${esc(text)}</p>`, side, scene: scene(id, ev) });
  }
  E.open = open;

  /* thước thử vận: phần xanh rộng đúng bằng tỉ lệ thành công, kim dừng theo kết quả đã tính */
  function roll(pc, win, stat, done) {
    if (matchMedia('(prefers-reduced-motion:reduce)').matches) return done();
    box.querySelectorAll('.ve-b').forEach(b => { b.disabled = true; }); const w = document.createElement('div'); w.className = 've-ro';
    w.innerHTML = `<b>Thử ${esc(stat)}</b><div class="ve-ba"><u style="width:${pc}%"></u><i></i></div><small><span>Thành công ${pc}%</span><span>Thất bại ${100 - pc}%</span></small>`; box.appendChild(w);
    const m = Math.min(4, pc / 4), n = Math.min(4, (100 - pc) / 4), end = win ? m + Math.random() * (pc - 2 * m) : pc + n + Math.random() * (100 - pc - 2 * n), i = w.querySelector('i'), t0 = performance.now(), D = 1250; let fin = 0;
    const stop = () => { if (fin) return; fin = 1; i.style.left = end + '%'; w.querySelector('b').innerHTML = win ? '<span class="ve-ok">Thành công</span>' : '<span class="ve-no">Thất bại</span>'; setTimeout(() => { if (w.isConnected) { w.remove(); done(); } }, 520); };
    w.onclick = stop; (function f() { if (fin || !w.isConnected) return; const k = Math.min(1, (performance.now() - t0) / D), q = 1 - Math.pow(1 - k, 3), v = end + 400 * (1 - q), z = v % 200; i.style.left = (z > 100 ? 200 - z : z) + '%'; if (k < 1) requestAnimationFrame(f); else stop(); })();
    setTimeout(stop, D + 300);   /* tab bị trình duyệt cho ngủ vẫn chạy tiếp */
  }
  function result(o, out, c, win, next, i) {
    if (!box) return; cur.state = 'end'; if (out.stones && window.HUD && HUD.drop) HUD.drop(out.stones);   /* linh thạch bay ra sau khi đã biết kết quả */
    const mon = o.fight && C.mon(cur.ev);
    const sc = SC.scenes[cur.d.id] || {}, key = 'c' + i + (win ? '_ok' : '_fail'), pic = sc.end && sc.end[key];
    if (pic) { const im = box.querySelector('.ve-bg'), old = im.src; im.onerror = () => { im.onerror = null; im.src = old; }; im.src = 'assets/events/' + pic + '?v=' + (SC.v || 1); box.querySelectorAll('.ve-ac,.ve-gl').forEach(e => e.remove()); }
    if (mon && mon.img && !pic) { box.querySelectorAll('.ve-ac,.ve-gl').forEach(e => e.remove()); box.querySelector('.ve-bg').insertAdjacentHTML('afterend', actor({ src: mon.img, x: 50, y: 96, h: 74, mon: 1 })); }
    box.classList.add('end'); box.querySelector('.ve-ch').remove();
    box.querySelector('.ve-tx').innerHTML = `<p>${c.check ? `<b class="${win ? 've-ok' : 've-no'}">${win ? 'Thành công.' : 'Thất bại.'}</b> ` : ''}${esc(o.text || '')}</p>${out.length ? `<div class="ve-rw">${out.map((x, k) => `<span class="${x[0]}" style="animation-delay:${.15 + k * .1}s">${esc(x[1])}</span>`).join('')}</div>` : ''}
<div style="display:flex;gap:10px;justify-content:center;width:100%">${o.fight ? `<button class="ve-b ve-ct go" data-e="fight">Giao chiến với ${esc(mon ? mon.name.split(' · ')[0] : 'dị thú')}</button><button class="ve-b ve-ct lv" data-e="x">Rút lui, dị thú vẫn chờ</button>` : `<button class="ve-b ve-ct" data-e="${next ? 'next' : 'x'}">Tiếp tục</button>`}</div>`;
    box.querySelector('.ve-b').focus({ preventScroll: true });
  }

  /* gặp dị thú: ambush = bị tấn công */
  E.battle = function (ev, o) {
    const d = defOf(ev.id) || {}, T = C.tier(ev), m = C.mon(ev), am = !!(o && o.ambush), nm = m ? m.name : 'Dị thú'; cur = { ev, d, state: 'ask', ambush: am };
    const rows = [['Dị thú', nm], ['Cảnh giới', o.rank]].concat(am ? [['Phạm vi tấn công', o.range + ' ô']] : [['Kinh nghiệm', '+' + (d.xp || 0)]]);
    mount({ name: am ? 'Bị tấn công!' : ev.boss ? nm : isD(d) ? 'Dị thú nổi giận' : d.name, sub: (ev.boss ? 'Boss · ' : 'Giao chiến · ') + T.name, icon: am ? '⚠' : T.icon || '⚔', color: am || ev.boss ? '#ff7a62' : T.color,
      text: `<p>${am ? `<b class="ve-no">${esc(nm)}</b> phát hiện ra bạn và lao tới!` : esc(isD(d) ? nm + ' vẫn đang chờ bạn quay lại.' : d.desc || '')}</p>`, scene: Object.assign(scene(isD(d) ? '-' : d.id, ev, m), {}),
      side: `<div class="ve-in">${rows.map(r => `<div><span>${esc(r[0])}</span><span>${esc(r[1])}</span></div>`).join('')}</div><button class="ve-b go" data-e="fight">Giao chiến</button>${am ? (o.escape ? '<button class="ve-b lv" data-e="x">Bỏ chạy</button>' : '') : '<button class="ve-b lv" data-e="x">Rời đi, dị thú vẫn ở đó</button>'}` });
  };

  /* biểu tượng kỳ ngộ trên bản đồ (index.html gọi trong lúc vẽ) */
  E.mark = function (g, ev, cx, cy, z, now, dia) {
    const T = C.tier(ev), d = defOf(ev.id), col = T.color, bob = Math.sin(now / 300 + ev.x) * 2.5 * z, pulse = (Math.sin(now / 260) + 1) / 2, r = 8 * z, y = cy - 10 * z - r + bob;
    dia(); g.lineWidth = 2 * z; g.strokeStyle = col; g.globalAlpha = .55 + .45 * pulse; g.stroke(); g.globalAlpha = 1; g.fillStyle = col + '26'; g.fill();
    g.fillStyle = col + '44'; g.beginPath(); g.arc(cx, y, r + 3 * pulse * z, 0, 7); g.fill(); g.fillStyle = '#1d1812'; g.beginPath(); g.arc(cx, y, r, 0, 7); g.fill(); g.lineWidth = 2 * z; g.strokeStyle = col; g.stroke();
    g.fillStyle = col; g.font = 'bold ' + Math.max(10, r * 1.25) + 'px VGVi,Georgia'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(d.icon || '✧', cx, y + .5 * z);
    if (z >= .55) { const ty = y - r - 5 * z; g.font = 'bold ' + Math.max(10, 11 * Math.min(z, 1.2)) + 'px VGVi,Georgia'; g.textBaseline = 'alphabetic'; g.lineJoin = 'round'; g.lineWidth = 3; g.strokeStyle = '#0a1117'; g.strokeText('Kỳ ngộ', cx, ty); g.fillStyle = '#f2e2b0'; g.fillText('Kỳ ngộ', cx, ty); }
  };
})();
