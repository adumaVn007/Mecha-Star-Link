/* Bắt buộc chơi ngang: màn hình dọc (điện thoại/tablet) hiện lớp phủ "Xoay ngang màn hình".
   Tự chứa CSS + HTML, không phụ thuộc file khác. Dùng được cho mọi trang: <script src="js/rotate-lock.js"></script>
   Chạm vào lớp phủ: thử vào toàn màn hình + khóa ngang (Android Chrome hỗ trợ; iPhone thì chỉ cần xoay máy). */
(function () {
  'use strict';
  if (window.__vgRot) return; window.__vgRot = 1;
  var css = '#vgRot{position:fixed;inset:0;z-index:99999;display:none;flex-direction:column;align-items:center;justify-content:center;gap:16px;padding:24px;text-align:center;' +
    'background:radial-gradient(ellipse at 50% 30%,#1b3039,#070e12 75%);color:#f3e7c9;font:16px/1.4 Georgia,"Noto Serif",serif;-webkit-user-select:none;user-select:none}' +
    '@media (orientation:portrait) and (max-width:900px){#vgRot{display:flex}}' +
    '#vgRot .ph{width:46px;height:82px;border:4px solid #e4c27b;border-radius:11px;position:relative;box-shadow:0 0 18px #e4c27b44;animation:vgRotSpin 2.6s ease-in-out infinite}' +
    '#vgRot .ph::after{content:"";position:absolute;left:50%;bottom:5px;width:14px;height:3px;margin-left:-7px;border-radius:2px;background:#e4c27b}' +
    '#vgRot b{display:block;font-size:19px;color:#e4c27b;letter-spacing:.03em}' +
    '#vgRot small{display:block;max-width:300px;color:#aab8b7;font-size:12.5px}' +
    '@keyframes vgRotSpin{0%,15%{transform:rotate(0)}55%,85%{transform:rotate(-90deg)}100%{transform:rotate(0)}}' +
    '@media (prefers-reduced-motion:reduce){#vgRot .ph{animation:none;transform:rotate(-90deg)}}';
  function build() {
    var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
    var d = document.createElement('div'); d.id = 'vgRot'; d.setAttribute('role', 'alert');
    d.innerHTML = '<div class="ph"></div><b>Xoay ngang màn hình để chơi</b><small>Mecha Star Link chỉ hỗ trợ chơi ngang. Nếu máy không tự xoay, hãy tắt "Khóa xoay màn hình" của thiết bị.</small><small>Chạm vào đây để thử bật toàn màn hình và khóa ngang.</small>';
    d.addEventListener('click', function () {
      var e = document.documentElement, f = e.requestFullscreen || e.webkitRequestFullscreen;
      try {
        var p = f && f.call(e);
        var lock = function () { try { screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape').catch(function () {}); } catch (x) {} };
        if (p && p.then) p.then(lock).catch(function () {}); else lock();
      } catch (x) {}
    });
    document.body.appendChild(d);
  }
  if (document.body) build(); else document.addEventListener('DOMContentLoaded', build);
})();
