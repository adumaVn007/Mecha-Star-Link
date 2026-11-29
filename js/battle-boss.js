/* battle-boss.js — Boss HP bar (module độc lập, cần js/battle-bars.js đã nạp trước).
   BossUI.show({ name, tag, hp, hpMax, phases:[.75,.5,.25], chips:[{t:'🛡 Giáp cứng ×2', cls:''}] })
   BossUI.set(hp, hpMax, instant)   // cập nhật máu + tự đổi PHASE n/N
   BossUI.chips([{t, cls:'bad|good|'}])
   BossUI.hide()                    // trả lại #enemy-panel thường */
(function (g) {
  'use strict';
  var el = null, bar = null, cfg = null;
  function root() { return document.getElementById('game') || document.body; }
  function show(o) {
    hide();
    cfg = Object.assign({ name: 'Boss', tag: '', hp: 1, hpMax: 1, phases: [0.75, 0.5, 0.25], chips: [] }, o || {});
    el = document.createElement('section');
    el.id = 'boss-panel'; el.className = 'px';
    el.innerHTML = '<div class="bn"><span></span><em class="tag"></em></div>' +
      '<div class="bwrap"><span class="slot"></span></div>' +
      '<div class="bs"><span class="chip bad" data-ph></span><span data-chips style="display:contents"></span><span class="num"></span></div>';
    el.querySelector('.bn span').textContent = cfg.name;
    var tg = el.querySelector('.tag'); tg.textContent = cfg.tag; tg.style.setProperty('--team', 'var(--foe)');
    var wrap = el.querySelector('.bwrap');
    cfg.phases.forEach(function (p) { var i = document.createElement('i'); i.className = 'ph'; i.style.left = (p * 100) + '%'; wrap.appendChild(i); });
    bar = new g.Bar({ kind: 'slant', color: 'red', width: 252 });
    wrap.querySelector('.slot').appendChild(bar.el);
    root().appendChild(el);
    document.body.classList.add('has-boss');
    chips(cfg.chips);
    set(cfg.hp, cfg.hpMax, true);
  }
  function chips(list) {
    if (!el) return;
    el.querySelector('[data-chips]').innerHTML = (list || []).map(function (c) {
      var s = document.createElement('span'); s.className = 'chip ' + (c.cls || ''); s.textContent = c.t; return s.outerHTML;
    }).join('');
  }
  function set(hp, hpMax, instant) {
    if (!el) return;
    bar.set(hp, hpMax, instant);
    el.querySelector('.num').textContent = Math.round(hp) + '/' + hpMax;
    var pc = hpMax ? hp / hpMax : 0, n = cfg.phases.length + 1, ph = 1;
    cfg.phases.forEach(function (p) { if (pc <= p) ph++; });
    el.querySelector('[data-ph]').textContent = 'PHASE ' + Math.min(ph, n) + '/' + n;
  }
  function hide() {
    if (el) el.remove();
    el = bar = null;
    document.body.classList.remove('has-boss');
  }
  g.BossUI = { show: show, set: set, chips: chips, hide: hide };
})(window);
