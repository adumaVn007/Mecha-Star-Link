/* vg-market-ui.js — shared Marketplace view; adapters own game state and persistence. */
(function (g) {
  "use strict";
  var VG = (g.VG = g.VG || {}),
    active = null;
  var CAT = {
    all: ["✦", "Tất cả"],
    thao: ["🌿", "Linh Thảo"],
    dan: ["💊", "Đan Dược"],
    khi: ["⚔️", "Pháp Khí"],
    phu: ["📜", "Phù Chú"],
    khoang: ["💎", "Khoáng Liệu"],
    skill: ["✨", "Skill"],
    bp: ["📜", "Bản vẽ Skill"],
    craft: ["⚒", "Chế tạo"],
  };
  var CATS = {
    item: ["all", "thao", "dan", "khi", "phu", "khoang"],
    skill: ["all", "skill", "bp", "craft"],
  };
  var cd = function (ms) {
    var m = Math.max(0, Math.ceil(ms / 60000)), h = Math.floor(m / 60);
    return (h ? h + " giờ " : "") + (m % 60) + " phút";
  };
  var RAR = ["", "Hoàng Giai", "Huyền Giai", "Địa Giai", "Thiên Giai", "Thánh Giai", "Thần Giai"];
  var art = function (i) {
    return i.img && /^assets\/items\/\w+\.png$/.test(i.img) ? '<img class="px" alt="" src="' + i.img + '">' : i.ic || CAT[i.type][0];
  };
  var esc = function (v) {
    return String(v == null ? "" : v).replace(/[&<>"']/g, function (c) {
      return {
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      }[c];
    });
  };
  var fmt = function (n) {
    return Number.isFinite(Number(n)) ? Number(n).toLocaleString("vi-VN") : "—";
  };
  var fold = function (s) {
    return String(s || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/đ/g, "d")
      .toLowerCase();
  };
  function destroy() {
    if (!active) return;
    active.dead = true;
    clearInterval(active.timer);
    active.host.removeEventListener("click", active.click);
    active.host.removeEventListener("input", active.input);
    active.host.removeEventListener("change", active.change);
    active.host.removeEventListener("keydown", active.key);
    active.host.innerHTML = "";
    active = null;
  }
  function mount(host, ctx) {
    destroy();
    if (!host) return;
    host.classList.add("mk-root");
    var x = {
      host: host,
      ctx: ctx,
      dead: false,
      items: [],
      side: "buy",
      cat: "all",
      search: "",
      rarity: "0",
      sort: "name",
      afford: false,
      sel: null,
      qty: 1,
      confirm: null,
      busy: false,
      mobileDetail: false,
      listScroll: 0,
      timer: 0,
    };
    active = x;
    function snap() {
      return (
        ctx.getState() || {
          stones: {},
          inv: {},
          petBag: {},
          used: 0,
          cap: 200,
          petUsed: 0,
          petCap: 20,
        }
      );
    }
    var sk = function () { return x.side === "skill" && ctx.skill; };
    function skItems() {
      try { return (ctx.skill && ctx.skill.items()) || null; } catch (e) { return null; }
    }
    function stk(i) {
      if (sk() || x.side !== "buy" || !ctx.stock) return null;
      try { return ctx.stock(i.id) || null; } catch (e) { return null; }
    }
    function unitOf(i) {
      return i.kind ? i.price : Math.round(i.price * (x.side === "buy" ? 1.2 : 0.5));
    }
    function quote(id, q) {
      try {
        if (sk()) return ctx.skill.quote(id) || { ok: false, msg: "Chưa có báo giá.", maxQty: 0 };
        return (
          ctx.quote({ side: x.side, id: id, qty: q, city: ctx.cityName }) || {
            ok: false,
            msg: "Chưa có báo giá.",
            maxQty: 0,
          }
        );
      } catch (e) {
        return { ok: false, msg: e.message, maxQty: 0 };
      }
    }
    function own(st, id) {
      return (
        Number((st.inv && st.inv[id]) || 0) +
        Number((st.petBag && st.petBag[id]) || 0)
      );
    }
    function notice(msg, kind) {
      var n = host.querySelector(".mk-notice");
      if (n) {
        n.className = "mk-notice " + (kind || "");
        n.hidden = !msg;
        n.textContent = msg || "";
      }
    }
    function wallet() {
      var s = snap(),
        st = s.stones || {};
      return (
        '<div class="mk-wallet">' +
        [
          ["thuong", "Hạ"],
          ["trung", "Trung"],
          ["cao", "Cao"],
          ["sieu", "Siêu"],
        ]
          .map(function (a, i) {
            return (
              '<div class="mk-coin coin-' +
              i +
              '"><i>◆</i><span><b>' +
              fmt(st[a[0]] || 0) +
              "</b><small>LT " +
              a[1] +
              "</small></span></div>"
            );
          })
          .join("") +
        '</div><div class="mk-capacity">Túi đồ <b>' +
        fmt(s.used || 0) +
        "/" +
        (s.cap || 200) +
        "</b><span>·</span>Túi Pet <b>" +
        fmt(s.petUsed || 0) +
        "/" +
        (s.petCap || 20) +
        "</b></div>"
      );
    }
    function nav() {
      var src = sk() ? x.skItems || [] : x.items;
      return CATS[x.side === "skill" ? "skill" : "item"]
        .map(function (k) {
          return (
            '<button type="button" class="mk-cat ' +
            (x.cat === k ? "is-on" : "") +
            '" data-mk-action="category" data-mk-value="' +
            k +
            '"><span>' +
            CAT[k][0] +
            "</span>" +
            CAT[k][1] +
            "<small>" +
            src.filter(function (i) {
              return k === "all" || i.type === k;
            }).length +
            "</small></button>"
          );
        })
        .join("");
    }
    function visible() {
      var st = snap(),
        q = fold(x.search),
        src = sk() ? x.skItems || [] : x.items;
      var a = src.filter(function (i) {
        var k = stk(i);
        return (
          (x.cat === "all" || i.type === x.cat) &&
          (!q || fold(i.name).includes(q)) &&
          (x.rarity === "0" || i.tier === Number(x.rarity)) &&
          (x.side !== "sell" || own(st, i.id) > 0) &&
          (!k || k.cap > 0) &&
          (!x.afford || x.side === "sell" || i.kind === "c" || quote(i.id, 1).maxQty > 0)
        );
      });
      a.sort(function (a, b) {
        if (x.sort === "priceup") return unitOf(a) - unitOf(b);
        if (x.sort === "pricedown") return unitOf(b) - unitOf(a);
        if (x.sort === "rarity")
          return b.tier - a.tier || a.name.localeCompare(b.name, "vi");
        return a.name.localeCompare(b.name, "vi");
      });
      return a;
    }
    function resetAt() {
      var r = sk() && ctx.skill.nextReset ? ctx.skill.nextReset() : ctx.nextReset ? ctx.nextReset() : 0;
      return r;
    }
    function drawReset() {
      var el = host.querySelector(".mk-reset"), r = x.side === "sell" ? 0 : resetAt();
      if (el) el.textContent = r ? "Làm mới sau " + cd(r - Date.now()) + " (mỗi " + (ctx.resetHours ? ctx.resetHours() : 3) + " giờ)" : "";
    }
    function refreshNav() {
      var h = nav();
      host.querySelectorAll(".mk-nav .mk-cat, .mk-mobile-categories .mk-cat").forEach(function (n) { n.remove(); });
      var a = host.querySelector(".mk-mobile-categories"), b = host.querySelector(".mk-nav .mk-section-label");
      if (a) a.innerHTML = h;
      if (b) b.insertAdjacentHTML("afterend", h);
    }
    function drawList() {
      var list = visible(),
        st = snap();
      if (
        !list.some(function (i) {
          return i.id === x.sel;
        })
      ) {
        x.sel = list[0] ? list[0].id : null;
        x.qty = 1;
        x.confirm = null;
      }
      host.querySelector(".mk-count").textContent = list.length + (sk() ? " mặt hàng" : " vật phẩm");
      drawReset();
      host.querySelector(".mk-grid").innerHTML = list.length
        ? list
            .map(function (i) {
              var p = unitOf(i),
                k = stk(i),
                left = sk() ? i.left : k ? k.left : null,
                out = (k || (sk() && i.kind !== "c")) && left <= 0;
              return (
                '<button type="button" class="mk-product rarity-' +
                i.tier +
                " " +
                (out ? "is-soldout " : "") +
                (x.sel === i.id ? "is-selected" : "") +
                '" data-mk-action="select" data-mk-id="' +
                esc(i.id) +
                '" aria-pressed="' +
                (x.sel === i.id) +
                '"><span class="mk-product-top"><small>' +
                esc(CAT[i.type][1]) +
                "</small><i>" +
                (x.sel === i.id ? "✓" : "") +
                '</i></span><span class="mk-art">' +
                art(i) +
                "</span><b>" +
                esc(i.name) +
                '</b><span class="mk-rarity"><i></i>' +
                RAR[i.tier] +
                '</span><span class="mk-card-bottom"><strong>◆ ' +
                (i.kind === "c" ? "×" + fmt(i.left) : fmt(p)) +
                "</strong><small>" +
                (out
                  ? "HẾT HÀNG"
                  : left != null && i.kind !== "c"
                    ? "Còn " + fmt(left)
                    : "Đang có " + fmt(own(st, i.id))) +
                "</small></span></button>"
              );
            })
            .join("")
        : '<div class="mk-empty"><span>⌕</span><h3>Chưa tìm thấy vật phẩm</h3><p>' +
          (x.side === "sell"
            ? "Túi chưa có hàng phù hợp hoặc bộ lọc đang quá hẹp."
            : "Thử tên khác hoặc bỏ bớt bộ lọc.") +
          '</p><button class="mk-secondary" data-mk-action="clear">Xóa bộ lọc</button></div>';
    }
    function showList() {
      x.mobileDetail = false;
      drawDetail();
      g.requestAnimationFrame(function () {
        if (x.dead) return;
        var grid = host.querySelector(".mk-grid");
        grid.scrollTop = x.listScroll || 0;
        var selected = Array.from(grid.querySelectorAll("[data-mk-id]")).find(function (b) { return b.dataset.mkId === x.sel; });
        if (selected) selected.focus({preventScroll:true});
      });
    }
    function drawDetail() {
      var el = host.querySelector(".mk-inspector"),
        i = (sk() ? x.skItems || [] : x.items).find(function (t) {
          return t.id === x.sel;
        });
      host
        .querySelector(".mk-app")
        .classList.toggle("is-detail", x.mobileDetail);
      if (!i) {
        el.innerHTML =
          '<div class="mk-empty"><span>✦</span><h3>Chọn một vật phẩm</h3><p>Chi tiết và báo giá sẽ xuất hiện tại đây.</p></div>';
        return;
      }
      var st = snap(),
        q = quote(i.id, x.qty),
        one = quote(i.id, 1),
        isSk = !!i.kind,
        k = stk(i),
        left = isSk ? i.left : k ? k.left : null,
        unit = one.unitPrice || unitOf(i);
      var warn = ctx.questWarning
        ? ctx.questWarning({ side: x.side, id: i.id, qty: x.qty })
        : "";
      var summary =
        '<div class="mk-detail-kicker">' +
        esc(CAT[i.type][1]) +
        '<span class="mk-rarity rarity-' +
        i.tier +
        '">' +
        RAR[i.tier] +
        '</span></div><div class="mk-detail-art rarity-' +
        i.tier +
        '">' +
        art(i) +
        "</div><h2>" +
        esc(i.name) +
        "</h2>" +
        (isSk && ctx.skill.detail && i.kind === "s" ? "" : '<p class="mk-description">' + esc(i.desc || "Vật phẩm được niêm yết tại Phường thị.") + "</p>") +
        (isSk && ctx.skill.detail ? '<div class="mk-skdetail">' + ctx.skill.detail(i) + "</div>" : "") +
        '<dl class="mk-facts"><div><dt>' +
        (isSk ? "Loại" : "Thuộc tính") +
        "</dt><dd>" +
        esc(i.he || "—") +
        "</dd></div>" +
        (left != null && i.kind !== "c"
          ? '<div><dt>Hàng còn lại</dt><dd class="' + (left <= 0 ? "mk-out" : "") + '">' + (left <= 0 ? "HẾT HÀNG" : fmt(left) + " / " + fmt(isSk ? i.cap : k.cap)) + "</dd></div>"
          : "") +
        (isSk
          ? i.kind === "c"
            ? "<div><dt>Chi phí</dt><dd>" + esc(i.cost) + " · +" + fmt(i.exp) + " EXP nghề</dd></div><div><dt>Bản vẽ trong túi</dt><dd>" + fmt(i.left) + "</dd></div>"
            : ""
          : "<div><dt>Túi chính / Pet</dt><dd>" + fmt((st.inv && st.inv[i.id]) || 0) + " / " + fmt((st.petBag && st.petBag[i.id]) || 0) + "</dd></div>") +
        (i.kind === "c"
          ? ""
          : "<div><dt>Đơn giá " +
            (isSk || x.side === "buy" ? "mua" : "bán") +
        '</dt><dd class="mk-gold">◆ ' +
            '</dt><dd class="mk-gold">◆ ' +
            fmt(unit) +
            " <small>LT Hạ</small></dd></div>") +
        "</dl>";
      var form = "";
      if (x.confirm) {
        var c = x.confirm;
        form =
          '<div class="mk-confirm"><small>XÁC NHẬN GIAO DỊCH</small><h3>' +
          (c.side === "buy" ? "Mua " : "Bán ") +
          fmt(c.qty) +
          " × " +
          esc(i.name) +
          '</h3><div class="mk-total"><span>Tổng ' +
          (c.side === "buy" ? "thanh toán" : "nhận về") +
          "</span><strong>◆ " +
          fmt(c.total) +
          "</strong></div><p>Đơn giá " +
          fmt(c.unitPrice) +
          " LT Hạ / vật phẩm</p>" +
          (warn ? '<p class="mk-warning">' + esc(warn) + "</p>" : "") +
          '<button type="button" class="mk-primary" data-mk-action="confirm" ' +
          (x.busy ? "disabled" : "") +
          ">Xác nhận " +
          (c.side === "buy" ? "mua" : "bán") +
          '</button><button type="button" class="mk-secondary" data-mk-action="cancel">Quay lại</button></div>';
      } else if (isSk) {
        form =
          (i.kind === "c"
            ? '<p class="mk-secure">Cần đã học nghề, đủ cấp nghề và linh thạch. Thất bại không mất bản vẽ.</p><button type="button" class="mk-primary" data-mk-action="craft" ' + (x.busy ? "disabled" : "") + '>⚒ Chế tạo <span>→</span></button>'
            : '<div class="mk-total"><span>Tổng thanh toán</span><strong>◆ ' + fmt(q.total || 0) + '</strong><small>LT Hạ</small></div><div class="mk-after">Số dư sau giao dịch <b>' + fmt(q.balanceAfter || 0) + "</b></div>" +
              (!q.ok ? '<p class="mk-warning">' + esc(q.msg || "Chưa thể mua.") + "</p>" : "") +
              '<button type="button" class="mk-primary" data-mk-action="review" ' + (!q.ok || x.busy ? "disabled" : "") + ">" + (left <= 0 ? "Hết hàng" : "Mua " + (i.kind === "b" ? "bản vẽ" : "skill")) + " <span>→</span></button>");
      } else {
        form =
          '<label class="mk-qty-label" for="mk-qty">Số lượng <span>Tối đa ' +
          fmt(one.maxQty || 0) +
          '</span></label><div class="mk-qty"><button aria-label="Giảm số lượng" data-mk-action="minus">−</button><input id="mk-qty" data-mk-input="qty" type="number" inputmode="numeric" min="1" max="' +
          (one.maxQty || 1) +
          '" value="' +
          (Number.isFinite(x.qty) ? x.qty : "") +
          '" aria-label="Số lượng"><button aria-label="Tăng số lượng" data-mk-action="plus">+</button></div><div class="mk-presets"><button data-mk-action="qty" data-mk-value="1">×1</button><button data-mk-action="qty" data-mk-value="5">×5</button><button data-mk-action="max">Tối đa</button></div><div class="mk-total"><span>' +
          (x.side === "buy" ? "Tổng thanh toán" : "Tổng nhận về") +
          "</span><strong>◆ " +
          fmt(q.total || 0) +
          '</strong><small>LT Hạ</small></div><div class="mk-after">Số dư sau giao dịch <b>' +
          fmt(q.balanceAfter || 0) +
          "</b></div>" +
          (q.where === "pet" && x.side === "buy"
            ? '<p class="mk-jade">Vật phẩm sẽ được cất vào túi Pet.</p>'
            : "") +
          (warn ? '<p class="mk-warning">' + esc(warn) + "</p>" : "") +
          (!q.ok
            ? '<p class="mk-warning">' +
              esc(q.msg || "Chưa thể giao dịch.") +
              "</p>"
            : "") +
          '<button type="button" class="mk-primary" data-mk-action="review" ' +
          (!q.ok || x.busy ? "disabled" : "") +
          ">" +
          (x.side === "buy" ? (left === 0 ? "Hết hàng" : "Mua vật phẩm") : "Bán vật phẩm") +
          ' <span>→</span></button><p class="mk-secure">◇ Kiểm tra giá và số lượng trước khi xác nhận</p>';
      }
      el.innerHTML =
        '<button class="mk-detail-back" data-mk-action="back">← Danh sách vật phẩm</button><div class="mk-detail-content">' +
        summary +
        '<div class="mk-checkout">' +
        form +
        "</div></div>";
    }
    function loadSkill() {
      if (!ctx.skill) return;
      var ready = function () { x.skItems = skItems(); return x.skItems; };
      if (ready()) return;
      notice("Đang nạp dữ liệu Chợ Skill…", "");
      Promise.resolve(ctx.skill.load()).then(function () {
        if (x.dead || x.side !== "skill") return;
        if (!ready()) return notice("Chưa nạp được dữ liệu Skill (database/skill-items.json).", "is-error");
        notice("");
        refreshNav();
        draw();
      });
    }
    function draw() {
      if (x.dead) return;
      if (sk() && !x.skItems) x.skItems = skItems();
      host.querySelector(".mk-wallet-area").innerHTML = wallet();
      host.querySelectorAll(".mk-cat").forEach(function (b) {
        b.classList.toggle("is-on", b.dataset.mkValue === x.cat);
      });
      host.querySelectorAll('[data-mk-action="side"]').forEach(function (b) {
        b.classList.toggle("is-on", b.dataset.mkValue === x.side);
      });
      drawList();
      drawDetail();
    }
    function frame() {
      host.innerHTML =
        '<section class="mk-app"><header class="mk-masthead"><div class="mk-identity"><div class="mk-emblem">🏮</div><div><p class="mk-overline">PHƯỜNG THỊ · ' +
        esc(ctx.cityName || "Thành Vân Giáp") +
        '</p><h1>Marketplace</h1><p class="mk-subtitle">Hành trang cho chuyến viễn chinh tiếp theo.</p></div></div><div class="mk-wallet-area">' +
        wallet() +
        '</div></header><div class="mk-controls"><div class="mk-control-top"><div class="mk-side-tabs" role="group" aria-label="Mua hoặc bán"><button class="is-on" data-mk-action="side" data-mk-value="buy">Mua vật phẩm</button><button data-mk-action="side" data-mk-value="sell">Bán từ túi</button>' + (ctx.skill ? '<button data-mk-action="side" data-mk-value="skill">Chợ Skill</button>' : "") + '</div><label class="mk-search"><span>⌕</span><input type="search" data-mk-input="search" placeholder="Tìm vật phẩm…" aria-label="Tìm vật phẩm"><kbd>⌕</kbd></label></div><div class="mk-control-bottom"><label>Phẩm cấp <select data-mk-input="rarity" aria-label="Lọc phẩm cấp"><option value="0">Tất cả phẩm cấp</option><option value="1">Hoàng Giai</option><option value="2">Huyền Giai</option><option value="3">Địa Giai</option><option value="4">Thiên Giai</option><option value="5">Thánh Giai</option></select></label><label class="mk-afford"><input type="checkbox" data-mk-input="afford"> Chỉ hiện món đủ tiền</label><label class="mk-sort">Sắp xếp <select data-mk-input="sort" aria-label="Sắp xếp"><option value="name">Tên A–Z</option><option value="priceup">Giá tăng dần</option><option value="pricedown">Giá giảm dần</option><option value="rarity">Phẩm cấp cao trước</option></select></label></div></div><div class="mk-notice" role="status" aria-live="polite" hidden></div><div class="mk-mobile-categories">' +
        nav() +
        '</div><div class="mk-workspace"><aside class="mk-nav"><p class="mk-section-label">DANH MỤC</p>' +
        nav() +
        '<div class="mk-policy"><span>◇</span><b>Giá niêm yết</b><p>Mua 120% · Bán 50%<br>Thanh toán bằng Linh Thạch</p><small>Hàng có hạn, làm mới mỗi ' + (ctx.resetHours ? ctx.resetHours() : 3) + ' giờ · Không bán Thần Giai</small></div></aside><section class="mk-browse"><div class="mk-results-heading"><h2>Vật phẩm đang niêm yết</h2><span class="mk-count"></span><span class="mk-reset"></span></div><div class="mk-grid"></div></section><aside class="mk-inspector" aria-label="Chi tiết vật phẩm"></aside></div><footer class="mk-footer"><span><i>●</i> Giao dịch với thương nhân NPC</span><span>1 Trung = 100 Hạ</span></footer></section>';
      draw();
    }
    function changeFilters() {
      x.confirm = null;
      x.mobileDetail = false;
      x.qty = 1;
      draw();
    }
    x.click = function (e) {
      var b = e.target.closest("[data-mk-action]");
      if (!b || b.disabled || !host.contains(b)) return;
      var a = b.dataset.mkAction,
        v = b.dataset.mkValue;
      if (x.busy) return;
      if (a === "category") {
        x.cat = v;
        changeFilters();
      } else if (a === "select") {
        x.listScroll = host.querySelector(".mk-grid").scrollTop;
        x.sel = b.dataset.mkId;
        x.qty = 1;
        x.confirm = null;
        x.mobileDetail = true;
        draw();
      } else if (a === "side") {
        x.side = v;
        x.confirm = null;
        x.qty = 1;
        x.cat = "all";
        x.sel = null;
        x.mobileDetail = false;
        notice("");
        if (v === "skill") loadSkill();
        refreshNav();
        draw();
      } else if (a === "back") {
        showList();
      } else if (a === "clear") {
        x.cat = "all";
        x.search = "";
        x.rarity = "0";
        x.afford = false;
        host.querySelector('[data-mk-input="search"]').value = "";
        host.querySelector('[data-mk-input="rarity"]').value = "0";
        host.querySelector('[data-mk-input="afford"]').checked = false;
        changeFilters();
      } else if (["minus", "plus", "qty", "max"].includes(a)) {
        var one = quote(x.sel, 1),
          max = one.maxQty || 1;
        x.qty =
          a === "max"
            ? max
            : a === "qty"
              ? Math.min(Number(v), max)
              : Math.max(
                  1,
                  Math.min(max, (Number(x.qty) || 1) + (a === "plus" ? 1 : -1)),
                );
        x.confirm = null;
        drawDetail();
      } else if (a === "review") {
        var q = quote(x.sel, x.qty);
        if (!q.ok) {
          notice(q.msg, "is-error");
          return;
        }
        x.confirm = {
          id: x.sel,
          side: x.side,
          qty: x.qty,
          unitPrice: q.unitPrice,
          total: q.total,
        };
        drawDetail();
        host.querySelector('[data-mk-action="confirm"]').focus();
      } else if (a === "craft") {
        x.busy = true;
        b.disabled = true;
        Promise.resolve()
          .then(function () { return ctx.skill.craft(x.sel.replace(/^c:/, "")); })
          .then(function (r) { if (!x.dead) { notice((r && r.msg) || "Không chế tạo được.", r && r.ok ? "is-success" : "is-error"); x.skItems = skItems(); } })
          .catch(function (err) { if (!x.dead) notice(err.message || "Chưa chế tạo được.", "is-error"); })
          .finally(function () { x.busy = false; if (!x.dead) { refreshNav(); draw(); } });
      } else if (a === "cancel") {
        x.confirm = null;
        drawDetail();
      } else if (a === "confirm" && x.confirm) {
        var req = Object.assign({}, x.confirm, {
          expectedUnitPrice: x.confirm.unitPrice,
          city: ctx.cityName,
        });
        var skMode = !!sk();
        x.confirm = null;
        x.busy = true;
        b.disabled = true;
        Promise.resolve()
          .then(function () {
            return skMode ? ctx.skill.buy(req.id) : ctx.trade(req);
          })
          .then(function (r) {
            if (x.dead) return;
            if (r && r.ok && skMode) {
              notice(r.msg || "Đã mua.", "is-success");
              x.qty = 1;
            } else if (r && r.ok) {
              notice(
                r.persisted === false
                  ? "Giao dịch đã áp dụng trong phiên; chưa xác minh lưu. Xuất save để dự phòng."
                  : (req.side === "buy" ? "Đã mua " : "Đã bán ") +
                      fmt(req.qty) +
                      " × " +
                      (
                        x.items.find(function (i) {
                          return i.id === req.id;
                        }) || {}
                      ).name +
                      ". " +
                      (req.side === "buy" ? "Đã thanh toán " : "Đã nhận ") +
                      fmt(r.total) +
                      " LT Hạ.",
                r.persisted === false ? "is-warning" : "is-success",
              );
              x.qty = 1;
              if (r.left === 0)
                setTimeout(function () {
                  if (!x.dead) notice("Đã mua hết hàng này: HẾT HÀNG. Chợ sẽ nhập lại sau " + cd(resetAt() - Date.now()) + ".", "is-warning");
                }, 0);
            } else
              notice(
                (r && r.msg) || "Không thực hiện được giao dịch.",
                "is-error",
              );
          })
          .catch(function (err) {
            if (!x.dead)
              notice(
                err.message || "Giao dịch chưa được thực hiện.",
                "is-error",
              );
          })
          .finally(function () {
            x.busy = false;
            if (!x.dead) { if (sk()) x.skItems = skItems(); draw(); }
          });
      } else if (a === "retry") load();
    };
    x.input = function (e) {
      var k = e.target.dataset.mkInput;
      if (k === "search") {
        x.search = e.target.value;
        changeFilters();
      } else if (k === "qty") {
        x.qty = e.target.value === "" ? NaN : Number(e.target.value);
        x.confirm = null;
        drawDetail();
        var field = host.querySelector("#mk-qty");
        if (field) field.focus({ preventScroll: true });
      }
    };
    x.change = function (e) {
      var k = e.target.dataset.mkInput;
      if (k === "rarity") x.rarity = e.target.value;
      else if (k === "sort") x.sort = e.target.value;
      else if (k === "afford") x.afford = e.target.checked;
      else return;
      changeFilters();
    };
    x.key = function (e) {
      if (e.key !== "Escape") return;
      if (x.confirm) {
        x.confirm = null;
        drawDetail();
      } else if (x.mobileDetail && g.innerWidth < 640) {
        showList();
      } else return;
      e.preventDefault();
      e.stopPropagation();
    };
    host.addEventListener("click", x.click);
    host.addEventListener("input", x.input);
    host.addEventListener("change", x.change);
    host.addEventListener("keydown", x.key);
    function load() {
      host.innerHTML =
        '<div class="mk-loading" role="status"><span>✦</span><h2>Đang mở Phường thị</h2><p>Chuẩn bị danh mục và kiểm tra giá niêm yết…</p></div>';
      Promise.resolve()
        .then(function () {
          return ctx.load();
        })
        .then(function (r) {
          if (x.dead) return;
          if (!r || !r.ok)
            throw Error((r && r.msg) || "Chưa tải được danh mục.");
          x.items = r.items || [];
          frame();
          x.timer = setInterval(function () {
            if (x.dead) return;
            if (x.resetAt && Date.now() >= x.resetAt) { x.resetAt = resetAt(); if (sk()) x.skItems = skItems(); refreshNav(); draw(); }
            else drawReset();
          }, 30000);
          x.resetAt = resetAt();
        })
        .catch(function (e) {
          if (x.dead) return;
          host.innerHTML =
            '<div class="mk-loading"><span>◇</span><h2>Phường thị chưa sẵn sàng</h2><p>' +
            esc(e.message) +
            '</p><button class="mk-primary" data-mk-action="retry">Thử lại</button></div>';
        });
    }
    load();
    return {
      destroy: function () {
        if (active === x) destroy();
      },
    };
  }
  VG.marketUI = { mount: mount, destroy: destroy };
})(typeof window !== "undefined" ? window : globalThis);
