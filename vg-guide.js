/* vg-guide.js — NPC hướng dẫn xuyên suốt game. Nội dung: database/guide.json.
   Chỉ đọc giao diện đang mở; trạng thái "đã xem" lưu riêng ở vg_guide_v1, KHÔNG đụng save game. */
(function () {
  var KEY = 'vg_guide_v1', D, S = {}, fab, tip, box, last = '';
  try { S = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) {}
  S.seen = S.seen || {};
  function keep() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }
  var $ = function (s) { return document.querySelector(s); };
  var battle = /battle/.test(location.pathname);
  function ready() {
    if (battle) return true;
    var v = window.__vg; return !!(v && v.ST && v.ST.char) && !$('#cc');
  }
  function context() {
    if (battle) return 'chien_dau';
    if ($('.cu-ov')) return 'mua_ban';
    if ($('#vgb')) return 'tui_do';
    if ($('#ov.show')) {
      var t = ($('#oT') || {}).textContent || '';
      if (/Linh điền/.test(t)) return 'linh_dien';
      if (/Nghề/.test(t)) return 'che_tao';
      if (/Nhiệm vụ/.test(t)) return 'nhiem_vu';
    }
    return 'di_chuyen';
  }
  function topic(id) { return D.topics.filter(function (t) { return t.id === id; })[0]; }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; }
  function btn(text, fn, cls) { var b = el('button', cls, text); b.type = 'button'; b.onclick = fn; return b; }
  function close() { if (box) { box.remove(); box = null; } }
  function hideTip() { if (tip) { tip.remove(); tip = null; } }
  function open(id) {
    hideTip(); close();
    var t = topic(id) || D.topics[0], i = 0;
    S.seen[t.id] = 1; keep();
    box = el('div'); box.id = 'vgg'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', D.name);
    var card = el('div', 'gc'), art = el('img', 'ga'), main = el('div', 'gm'), head = el('div', 'gh'), nav = el('div', 'gt'), text = el('p'), foot = el('div', 'gf');
    art.src = D.full; art.alt = D.name;
    head.appendChild(el('b', '', D.name + ' · ' + t.name)); head.appendChild(btn('✕', close, 'gx'));
    D.topics.forEach(function (x) { nav.appendChild(btn(x.name, function () { open(x.id); }, x.id === t.id ? 'on' : '')); });
    var prev = btn('Lùi', function () { i--; show(); }), next = btn('', function () { if (i < t.steps.length - 1) { i++; show(); } else close(); }, 'gp');
    var mute = btn('', function () { S.off = !S.off; keep(); show(); }, 'gq'), count = el('small');
    function show() {
      text.textContent = t.steps[i]; count.textContent = (i + 1) + '/' + t.steps.length;
      prev.disabled = !i; next.textContent = i < t.steps.length - 1 ? 'Tiếp' : 'Đã hiểu';
      mute.textContent = S.off ? 'Bật tự nhắc' : 'Tắt tự nhắc';
    }
    [mute, count, prev, next].forEach(function (x) { foot.appendChild(x); });
    [head, nav, text, foot].forEach(function (x) { main.appendChild(x); });
    card.appendChild(art); card.appendChild(main); box.appendChild(card);
    box.onclick = function (e) { if (e.target === box) close(); };
    document.body.appendChild(box); show();
  }
  function bubble(id, msg) {
    hideTip();
    tip = btn(msg, function () { open(id); }); tip.id = 'vggt'; document.body.appendChild(tip);
    var mine = tip; setTimeout(function () { if (tip === mine) hideTip(); }, 7000);
  }
  function tick() {
    var ok = ready(); fab.style.display = ok ? '' : 'none';
    if (!ok) { hideTip(); return; }
    var c = context(); if (c === last) return; last = c;
    if (S.off || box) return;
    if (!S.hello) { S.hello = 1; keep(); bubble(c, D.welcome); }
    else if (!S.seen[c]) { S.seen[c] = 1; keep(); bubble(c, 'Lần đầu làm việc này? Chạm để ta chỉ về ' + topic(c).name.toLowerCase() + '.'); }
  }
  var CSS = '#vggf{position:fixed;z-index:65;left:calc(8px + env(safe-area-inset-left,0px));top:42%;width:52px;height:52px;padding:0;border-radius:50%;border:2px solid #e4c27b;background:#fff;overflow:hidden;box-shadow:0 0 10px #000b;cursor:pointer}' +
    '#vggf img{width:100%;height:100%;display:block}#vggt{position:fixed;z-index:65;left:calc(68px + env(safe-area-inset-left,0px));top:42%;max-width:min(260px,70vw);text-align:left;padding:10px 12px;border-radius:12px 12px 12px 2px;border:1px solid #e4c27b;background:#101d22f5;color:#f3e7c9;font:13px/1.4 system-ui,sans-serif;cursor:pointer}' +
    '#vgg{position:fixed;inset:0;z-index:70;display:flex;align-items:flex-end;justify-content:center;background:#0008;padding:8px 8px calc(8px + env(safe-area-inset-bottom,0px));font:14px/1.5 system-ui,sans-serif;color:#f3e7c9}' +
    '#vgg .gc{display:flex;width:100%;max-width:560px;max-height:min(360px,92vh);border:1px solid #e4c27b;border-radius:12px;overflow:hidden;background:#14242d}#vgg .ga{width:34%;max-width:190px;object-fit:cover;object-position:top;background:#fff}' +
    '#vgg .gm{flex:1;min-width:0;display:flex;flex-direction:column;gap:8px;padding:10px;overflow-y:auto}#vgg .gh{display:flex;justify-content:space-between;align-items:center;gap:6px;color:#e4c27b}' +
    '#vgg button{min-height:40px;padding:4px 10px;border-radius:8px;border:1px solid #8d754b;background:#1a2d36;color:#f3e7c9;font:13px system-ui,sans-serif;cursor:pointer}#vgg button.on,#vgg button.gp{background:#75542c}#vgg button:disabled{opacity:.4}' +
    '#vgg .gt{display:flex;gap:4px;flex-wrap:wrap;flex:none}#vgg .gt button{min-height:34px;font-size:12px}#vgg p{margin:0;flex:1}#vgg .gf{display:flex;gap:6px;align-items:center;flex-wrap:wrap}#vgg .gf small{flex:1;text-align:right}#vgg .gq{font-size:11px;border:0;background:none}';
  fetch('database/guide.json?t=' + Date.now()).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).then(function (j) {
    if (!j || !j.topics || !j.topics.length) return;
    D = j;
    document.head.appendChild(el('style', '', CSS));
    fab = btn('', function () { open(context()); }); fab.id = 'vggf'; fab.setAttribute('aria-label', 'Hỏi ' + D.name);
    var im = el('img'); im.src = D.face; im.alt = ''; fab.appendChild(im); document.body.appendChild(fab);
    window.VG = window.VG || {}; window.VG.guide = { open: open };
    tick(); setInterval(tick, 800);
  }).catch(function (e) { console.warn('vg-guide: không đọc được database/guide.json', e); });
})();
