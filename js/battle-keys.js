/* battle-keys.js — điều khiển trận đấu bằng bàn phím. Chỉ "bấm hộ" các nút sẵn có, không chứa logic trận.
   W A S D (hoặc mũi tên): di chuyển · Space (hoặc Enter): chọn · Esc: đóng/thoát con trỏ */
(function () {
  'use strict';
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const game = $('#game'); if (!game || !window.BattleUI) return;
  const UI = window.BattleUI;
  const DIR = { KeyW: 'u', ArrowUp: 'u', KeyS: 'd', ArrowDown: 'd', KeyA: 'l', ArrowLeft: 'l', KeyD: 'r', ArrowRight: 'r' };
  const OK = { Space: 1, Enter: 1, NumpadEnter: 1 };
  let on = false, zone = 'hand', idx = 0, cur = null, mIdx = 0;

  const css = document.createElement('style');
  css.textContent = '.kb-focus{outline:2px solid #ffe08b!important;outline-offset:1px;filter:drop-shadow(0 0 4px #ffd34d)}' +
    '.sk.off.kb-focus{filter:grayscale(.75) brightness(.75) drop-shadow(0 0 4px #ffd34d)}' +
    '.unit.kb-focus{outline:0!important}.unit.kb-focus .u-ring{opacity:1;border:2px solid #ffe08b}' +
    '#kb-hint{position:absolute;left:50%;top:6px;transform:translateX(-50%);z-index:45;pointer-events:none;font:700 6.5px/9px system-ui;color:#f3e7c9;background:#101d22d9;border:1px solid #98794b;border-radius:3px;padding:1px 5px;white-space:nowrap;display:none}' +
    '#game.kb #kb-hint{display:block}';
  document.head.appendChild(css);
  const hint = document.createElement('div'); hint.id = 'kb-hint'; hint.textContent = 'WASD: di chuyển · Space: chọn · Esc: thoát';
  game.appendChild(hint);

  const shown = e => e && e.getClientRects().length > 0;
  const ZONES = {
    top: () => [].map($).filter(shown),
    foe: () => [...UI.units.values()].filter(u => u.team === 'enemy' && !u.dead).map(u => u.el),
    hand: () => $$('#skills .sk'),
    cmd: () => ['#bBag', '#bSum', '#bRun', '#bLog', '#bGear', '#bSpd', '#bAuto', '#bFs', '#bSet', '#bPas', '#bEnd'].map($).filter(shown)
  };
  const modalBtns = () => $$('#modal button').filter(b => !b.disabled && shown(b));
  const inModal = () => shown($('#modal')) && modalBtns().length > 0;

  function unmark() {
    if (!cur) return;
    cur.classList.remove('kb-focus');
    if (cur.classList.contains('sk')) { cur.classList.remove('sel'); cur.dispatchEvent(new Event('mouseleave')); }
    cur = null;
  }
  function mark(el) {
    unmark(); if (!el) return;
    cur = el; el.classList.add('kb-focus');
    if (el.classList.contains('sk')) { el.classList.add('sel'); el.dispatchEvent(new Event('mouseenter')); }   // nâng lá bài + hiện mô tả
  }
  function paint() {
    if (!on) return;
    if (inModal()) { const L = modalBtns(); mIdx = Math.min(mIdx, L.length - 1); return mark(L[mIdx]); }
    let L = ZONES[zone]();
    if (!L.length) { zone = 'cmd'; L = ZONES.cmd(); }
    idx = Math.max(0, Math.min(idx, L.length - 1)); mark(L[idx]);
  }
  /* Lần bấm đầu: đặt con trỏ vào skill TẤN CÔNG dùng được đầu tiên */
  function start() {
    on = true; game.classList.add('kb');
    const L = ZONES.hand();
    let i = L.findIndex(b => b.classList.contains('t-attack') && !b.classList.contains('off'));
    if (i < 0) i = L.findIndex(b => b.classList.contains('t-attack'));
    zone = L.length ? 'hand' : 'cmd'; idx = Math.max(0, i); mIdx = 0;
    if (inModal()) {                                                   // hộp cảnh báo đã focus sẵn "Hủy" thì giữ nguyên
      mIdx = Math.max(0, modalBtns().indexOf(document.activeElement));
    }
    paint();
  }
  function stop() { unmark(); on = false; game.classList.remove('kb'); }

  function go(z, i) { if (ZONES[z]().length) { zone = z; idx = i; return true; } return false; }
  function move(d) {
    if (inModal()) return moveModal(d);
    const n = ZONES[zone]().length, foes = ZONES.foe().length > 1;
    if (zone === 'hand') {
      if (d === 'l') idx = Math.max(0, idx - 1);
      else if (d === 'r') { if (idx < n - 1) idx++; else go('cmd', 0); }
      else if (d === 'u') { if (!(foes && go('foe', 0))) go('top', 0); }
    } else if (zone === 'cmd') {                                       // cột lệnh bên phải
      if (d === 'u') { if (idx > 0) idx--; else go('top', ZONES.top().length - 1); }
      else if (d === 'd') idx = Math.min(n - 1, idx + 1);
      else if (d === 'l') go('hand', ZONES.hand().length - 1);
    } else if (zone === 'foe') {
      if (d === 'l') idx = Math.max(0, idx - 1); else if (d === 'r') idx = Math.min(n - 1, idx + 1);
      else if (d === 'u') go('top', 0); else go('hand', 0);
    } else {                                                           // thanh trên cùng
      if (d === 'l') idx = Math.max(0, idx - 1); else if (d === 'r') idx = Math.min(n - 1, idx + 1);
      else if (d === 'd') { if (!(foes && go('foe', 0)) && !go('hand', 0)) go('cmd', 0); }
    }
    paint();
  }
  /* Popup (Bag, Summon, cảnh báo…): chọn nút gần nhất theo hướng bấm */
  function moveModal(d) {
    const L = modalBtns(), from = (L[mIdx] || L[0]).getBoundingClientRect();
    const c = r => [r.left + r.width / 2, r.top + r.height / 2], [x, y] = c(from);
    let best = -1, score = Infinity;
    L.forEach((b, i) => {
      if (i === mIdx) return;
      const [bx, by] = c(b.getBoundingClientRect()), dx = bx - x, dy = by - y;
      const main = d === 'l' ? -dx : d === 'r' ? dx : d === 'u' ? -dy : dy, side = d === 'l' || d === 'r' ? Math.abs(dy) : Math.abs(dx);
      if (main > 1 && main + side * 2 < score) { score = main + side * 2; best = i; }
    });
    if (best >= 0) mIdx = best;
    paint();
  }
  function press() {
    const el = cur; if (!el || el.disabled) return;
    const wasModal = inModal();
    if (el.classList.contains('sk')) el.classList.add('sel');          // máy cảm ứng có bàn phím: không phải bấm 2 lần
    el.click();
    if (!wasModal) mIdx = 0;
    setTimeout(() => {
      if (!on) return;
      if (!wasModal && inModal()) mIdx = Math.max(0, modalBtns().indexOf(document.activeElement));
      paint();
    }, 0);
  }
  function escape() {
    if (inModal()) {
      const x = modalBtns().find(b => b.id === 'boomNo' || b.classList.contains('bg-x') || b.getAttribute('onclick') === 'closeM()');
      if (x) { x.click(); mIdx = 0; setTimeout(paint, 0); }           // màn kết thúc trận không có nút đóng -> giữ nguyên
      return;
    }
    $('#log').classList.remove('open'); $('#pasv').classList.add('hidden'); stop();
  }

  document.addEventListener('keydown', e => {
    if (game.inert || game.getAttribute('aria-busy') === 'true' || e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented) return;
    if (e.target.closest && e.target.closest('input,textarea,select,[contenteditable]')) return;
    if ($('#vgg') || shown($('#vgnBox'))) return;                      // đang mở hướng dẫn / thông báo
    const d = DIR[e.code], ok = OK[e.code];
    if (e.code === 'Escape') { if (on || inModal()) { e.preventDefault(); escape(); } return; }
    if (!d && !ok) return;
    e.preventDefault();
    if (ok && e.repeat) return;                                        // giữ phím không xả liên tục skill
    if (!on) return start();                                           // lần đầu chỉ hiện con trỏ, tránh đánh nhầm
    d ? move(d) : press();
  });
  document.addEventListener('keyup', e => { if (on && OK[e.code]) e.preventDefault(); });
  document.addEventListener('pointerdown', stop, true);                // chuột / chạm: trả lại điều khiển cũ
  const mo = new MutationObserver(() => { if (on) setTimeout(paint, 0); });
  ['#skills', '#modal'].forEach(s => mo.observe($(s), { childList: true }));
})();
