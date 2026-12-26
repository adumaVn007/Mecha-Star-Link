/* vg-fast.js — tải dữ liệu nhanh hơn. Phải nạp ĐẦU TIÊN trong <head> của index.html và battle.html.

   Vì sao cần: các module tải dữ liệu bằng fetch('database/x.json?t=' + Date.now()) để luôn lấy bản mới nhất. Nhưng đuôi ?t= đổi mỗi lần nên
   trình duyệt không bao giờ dùng lại bản đã tải: cứ vào trận rồi về bản đồ là tải lại ~570 KB y hệt.

   File này chỉ bắt đúng kiểu gọi đó (đường dẫn tương đối, đuôi .json?t=số) và:
     1. Bỏ ?t=, hỏi máy chủ "file có đổi không?" (cache: 'no-cache' + ETag). Không đổi → 304, gần như 0 KB. Có đổi → tải bản mới ngay như trước.
     2. Nhiều module cùng gọi một file trong vòng 1 phút → chỉ hỏi máy chủ một lần.
     3. File tùy chọn không có trong repo (404) → nhớ 10 phút, khỏi hỏi lại rồi lại hỏi tiếp raw.githubusercontent.com.
     4. Tải sẵn song song những file trang này chắc chắn cần (trước đây tải nối đuôi nhau, file này xong mới tới file kia).
   Mọi fetch khác (máy chủ Worker, GitHub API, POST…) giữ nguyên. Gỡ thẻ <script> này ra thì game chạy y như cũ. */
(function (g) {
  'use strict';
  var VG = g.VG = g.VG || {};
  if (VG.fast || !g.fetch || !g.Response || !g.location || !/^https?:$/.test(g.location.protocol)) return;
  var real = g.fetch, live = {}, KEEP = 60000, MISS = 600000, MK = 'vg_miss_v1',
    LOCAL = /^(\w[\w.\/-]*\.json)\?t=\d+$/, RAW = /^(https:\/\/raw\.githubusercontent\.com\/[^?#]+\.json)\?t=\d+$/;

  /* Tải sẵn theo trang. Thừa/thiếu một file ở đây không làm hỏng gì: thiếu thì module tự tải như thường. */
  var MAP = ['database/world-events.json', 'database/worldmap.json', 'database/worldmap-assets.json', 'database/monsters.json', 'database/realm-themes.json',
      'database/quests.json', 'database/npc.json', 'database/linh-duoc.json', 'database/secret-realms.json', 'database/realm-timed.json', 'database/stat-formula.json'],
    BATTLE = ['database/world-events.json', 'database/monsters.json', 'database/mecha-studio.json', 'mecha-studio.json', 'database/skills.json', 'database/skill-items.json',
      'database/elements.json', 'assets/skills/manifest.json', 'database/solomon-mecha.json', 'database/solomon-images.json', 'database/drops.json',
      'database/linh-duoc.json', 'database/city-items.json', 'database/pills.json', 'database/combat-ui.json'];

  function misses() { try { return JSON.parse(g.sessionStorage.getItem(MK)) || {}; } catch (e) { return {}; } }
  function isMiss(k) { var t = +misses()[k] || 0; return Date.now() - t < MISS; }
  function addMiss(k) { var m = misses(); m[k] = Date.now(); try { g.sessionStorage.setItem(MK, JSON.stringify(m)); } catch (e) {} }
  function reply(status, text) { return new g.Response(text, { status: status, headers: { 'Content-Type': 'application/json' } }); }

  /* → Promise<{s: mã trả về, t: nội dung}>. Mỗi nơi gọi tự parse lại, nên sửa dữ liệu ở module này không ảnh hưởng module kia. */
  function load(k) {
    if (live[k]) return live[k];
    var p = live[k] = real.call(g, k, { cache: 'no-cache' }).then(function (r) {
      if (r.status === 404) addMiss(k);
      return r.text().then(function (t) { return { s: r.status, t: t }; });
    });
    function drop() { if (live[k] === p) delete live[k]; }
    p.then(function (x) { if (x.s === 200) setTimeout(drop, KEEP); else drop(); }, drop);   /* lỗi mạng: quên ngay để lần gọi sau thử lại */
    return p;
  }

  g.fetch = function (u, o) {
    var m;
    if (typeof u === 'string') {
      if (!o && (m = LOCAL.exec(u))) return isMiss(m[1]) ? Promise.resolve(reply(404, '')) : load(m[1]).then(function (x) { return reply(x.s, x.t); });
      if ((!o || !o.method) && (m = RAW.exec(u))) {
        if (isMiss(m[1])) return Promise.resolve(reply(404, ''));
        return real.apply(g, arguments).then(function (r) { if (r.status === 404) addMiss(m[1]); return r; });
      }
    }
    return real.apply(g, arguments);
  };

  VG.fast = { preload: function (list) { list.forEach(function (k) { if (!isMiss(k)) load(k).catch(function () {}); }); } };
  var page = g.location.pathname.split('/').pop();
  VG.fast.preload(page === 'battle.html' ? BATTLE : page === '' || page === 'index.html' ? MAP : []);
})(window);
