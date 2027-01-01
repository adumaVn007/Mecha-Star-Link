/* battle-layout.js — chỉ dời/đổi nhãn nút sẵn có, không chứa logic trận.
   Phím PC: L log · C cài đặt · X tốc độ · T auto · F toàn màn hình · O tuỳ chọn · I nội tại */
(function () {
  'use strict';
  const $ = s => document.querySelector(s), game = $('#game'), cmd = $('#cmd'), pp = $('#player-panel');
  if (!game || !cmd || !pp) return;
  document.querySelectorAll('#res-panel .row').forEach(r => pp.appendChild(r));   // NL / OH / AP lên bảng phe ta

  const log = $('#bLog'), gear = document.createElement('button'), box = document.createElement('div');
  log.className = gear.className = 'cmd-btn';
  log.innerHTML = '<span class="ic">📜</span>Log<kbd>L</kbd>';
  gear.id = 'bGear'; gear.innerHTML = '<span class="ic">⚙</span>Cài đặt<kbd>C</kbd>';
  cmd.insertBefore(log, $('#bEnd')); cmd.insertBefore(gear, $('#bEnd'));
  box.id = 'gear'; box.className = 'px hidden'; game.appendChild(box);
  // nhãn nằm ngoài nút vì game ghi đè textContent của x1/Auto
  [['#bSpd', 'Tốc độ', 'X'], ['#bAuto', 'Tự đánh', 'T'], ['#bFs', 'Toàn màn hình', 'F'], ['#bSet', 'Tuỳ chọn', 'O'], ['#bPas', 'Nội tại', 'I']].forEach(([s, name, k]) => {
    const row = document.createElement('div'); row.style.cssText = 'display:flex;align-items:center;gap:4px';
    row.innerHTML = '<span style="flex:1;font-size:8px">' + name + '<kbd>' + k + '</kbd></span>';
    const b = $(s); b.style.width = '46px'; if (s === '#bPas') b.textContent = 'ⓘ';
    row.appendChild(b); box.appendChild(row);
  });
  gear.onclick = () => { $('#log').classList.remove('open'); box.classList.toggle('hidden'); };
  log.addEventListener('click', () => box.classList.add('hidden'));
  document.addEventListener('click', e => { if (!e.target.closest('#gear, #bGear')) box.classList.add('hidden'); });

  /* Bỏ tu vi / phẩm chất khỏi tên quái */
  const en = $('#epName'), RANK = /\s*·\s*(Hoàng|Huyền|Địa|Thiên|Thánh|Thần)\s.*$/;
  const clean = () => { if (RANK.test(en.textContent)) en.textContent = en.textContent.replace(RANK, ''); };
  new MutationObserver(clean).observe(en, { childList: true, characterData: true, subtree: true }); clean();

  const KEY = { KeyL: '#bLog', KeyC: '#bGear', KeyX: '#bSpd', KeyT: '#bAuto', KeyF: '#bFs', KeyO: '#bSet', KeyI: '#bPas' };
  document.addEventListener('keydown', e => {
    if (e.code === 'Escape') box.classList.add('hidden');
    const s = KEY[e.code];
    if (!s || e.repeat || e.ctrlKey || e.metaKey || e.altKey || game.inert || $('#vgg')) return;
    if (e.target.closest && e.target.closest('input,textarea,select,[contenteditable]')) return;
    e.preventDefault(); $(s).click();
  });
})();

/* đợt 2: nút chỉ ghi chữ, thẻ skill thấp, bấm xem chi tiết (bấm lần 2 hoặc nút Dùng mới ra chiêu) */
(function () {
  'use strict';
  const $ = s => document.querySelector(s), UI = window.BattleUI, hand = $('#skills');
  if (!UI || !hand) return;
  Object.entries({ bBag: 'Bag', bSum: 'Summon', bRun: 'Run', bLog: 'Log', bGear: 'Setting', bEnd: 'End Turn' })
    .forEach(([id, t]) => { const b = $('#' + id); if (b) b.textContent = t; });
  UI.cfg.fan.h = 54; window.dispatchEvent(new Event('resize'));

  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const box = document.createElement('div'); box.id = 'skx'; box.hidden = true; document.body.appendChild(box);
  let open = null;
  const close = () => { box.hidden = true; open = null; };

  function show(card) {
    const s = card._s, SKI = window.VG && VG.skillitem, def = s.sid && SKI && SKI.def(s.sid);
    box.innerHTML = def ? SKI.tipHtml(def, s.ilv || 1) : '<div class="plain"><b>' + esc(s.n) + '</b><br>' + esc(s.d) +
      '<br>Tiêu hao: NL ' + (s.nl || 0) + ' · Nhiệt +' + (s.hl || 0) + '</div>';
    const use = document.createElement('button'), off = card.classList.contains('off') || card.classList.contains('locked');
    use.type = 'button'; use.textContent = off ? 'Chưa dùng được' : 'Dùng skill'; use.disabled = off;
    use.onclick = e => { e.stopPropagation(); card.classList.add('sel'); card.click(); };
    box.appendChild(use); box.hidden = false; open = card;
    const r = card.getBoundingClientRect();
    box.style.left = Math.max(8, Math.min(innerWidth - box.offsetWidth - 8, r.left + r.width / 2 - box.offsetWidth / 2)) + 'px';
    box.style.bottom = Math.max(8, innerHeight - r.top + 56) + 'px';
    box.style.maxHeight = Math.max(160, r.top - 66) + 'px';
  }
  hand.addEventListener('click', e => {
    const card = e.target.closest('.sk'); if (!card) return;
    if (open === card) { close(); card.classList.add('sel'); return; }   // lần 2: để game xử lý ra chiêu
    e.stopPropagation(); $('#log').classList.remove('open'); $('#gear').classList.add('hidden'); show(card);
  }, true);
  document.addEventListener('click', e => { if (!e.target.closest('#skx, #skills')) close(); });
  document.addEventListener('keydown', e => { if (e.code === 'Escape') close(); });
  new MutationObserver(close).observe(hand, { childList: true });
})();


/* đợt 3: báo lượt — chỉ ĐỌC trạng thái trận (G). Giữa hai lượt (ATB đang nạp) giữ nhãn gần nhất */
(function () {
  'use strict';
  const game = document.querySelector('#game');
  if (!game) return;
  const tag = document.createElement('div'); tag.id = 'turn-tag'; tag.hidden = true;
  tag.setAttribute('aria-live', 'polite'); game.appendChild(tag);
  function set(foe) {
    const t = foe ? 'Enemy Turn' : 'My Turn';
    if (tag.textContent !== t) { tag.textContent = t; tag.classList.toggle('foe', foe); }
    tag.hidden = false;
  }
  // đòn đơn của quái chạy tức thì (không bật G.eact) → bọc enemyAct để giữ nhãn đủ lâu cho người chơi thấy
  let foeUntil = 0;
  if (typeof window.enemyAct === 'function') {
    const act = window.enemyAct;
    window.enemyAct = function () { foeUntil = Date.now() + 800; set(true); return act.apply(this, arguments); };
  }
  setInterval(() => {
    if (typeof G === 'undefined' || !G) return;
    if (G.over) tag.hidden = true;
    else if (G.eact || Date.now() < foeUntil) set(true);
    else if (G.turn) set(false);
  }, 60);
})();

/* điện thoại: dời dãy thẻ sang trái vừa đủ để không đè cụm lệnh (góc trái dưới đang trống) */
(function () {
  'use strict';
  const hand = document.querySelector('#skills'), cmd = document.querySelector('#cmd');
  if (!hand || !cmd) return;
  let dx = 0;
  function fit() {
    const cards = hand.querySelectorAll('.sk');
    let next = 0;
    if (cards.length && matchMedia('(pointer: coarse) and (max-height: 500px)').matches) {
      const c = cmd.getBoundingClientRect(), k = c.width / cmd.offsetWidth || 1;
      const base = hand.getBoundingClientRect().left / k - dx;            // mép trái của lớp thẻ khi chưa dời
      const x = b => base + parseFloat(b.style.getPropertyValue('--x') || 0);
      const over = x(cards[cards.length - 1]) + cards[0].offsetWidth + 5 - c.left / k;
      next = -Math.round(Math.max(0, Math.min(over, x(cards[0]) - 4)));
    }
    if (next !== dx) { dx = next; hand.style.translate = dx + 'px 0'; }
  }
  setInterval(fit, 250);
})();
