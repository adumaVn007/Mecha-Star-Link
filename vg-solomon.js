/* vg-solomon.js — nối Solomon Hangar (solomon-mecha.json) vào database trang bị của game.
   - Đọc: database/solomon-mecha.json (dự phòng: solomon-mecha.json ở thư mục gốc). KHÔNG ghi gì lên GitHub/save.
   - Mỗi mẫu Solomon × mỗi slot hangar → 1 trang bị id "sol_<model>_<slot game>" (torso của hangar = body của game),
     trộn vào lib.equips lúc chạy. mecha-studio.json không bị sửa. Id đã có trong database thì giữ nguyên bản database.
   - Icon: database/solomon-images.json (data-URI webp 144px của từng mẫu, dùng chung cho mọi bộ phận của mẫu đó; thiếu file thì để trống).
   - Chỉ số/kỹ năng: mượn từ bộ Utopia theo đúng slot (chỉ số TẠM, hangar ghi rõ "chưa cân bằng").
     Muốn chỉnh riêng: thêm models[i].stats = { "<slot hangar>": {hp,atk,spd,shield} } trong solomon-mecha.json.
   - Bản vẽ chế tạo tương ứng nằm trong database/blueprints.json (bp_sol_<model>_<slot>). */
(function (g) {
  var VG = g.VG = g.VG || {}, S = VG.solomon = {};
  S.SLOTMAP = { head: 'head', torso: 'body', shoulder: 'shoulder', arm: 'arm', glove: 'glove', leg: 'leg', boot: 'boot', backpack: 'backpack', wing: 'wing', weapon: 'weapon', drone: 'drone' };
  S.LABEL = { head: 'Đầu', body: 'Thân', shoulder: 'Vai', arm: 'Tay', glove: 'Găng', leg: 'Chân', boot: 'Giày', weapon: 'Vũ khí', backpack: 'Ba lô', wing: 'Cánh', drone: 'Drone' };
  var P = null;
  function get(p) {
    return fetch(p + '?t=' + Date.now()).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); });
  }
  function valid(j) { return j && Array.isArray(j.models) && j.models.length ? j : null; }
  S.load = function () {
    if (P) return P;
    P = get('database/solomon-mecha.json').catch(function () { return get('solomon-mecha.json'); })
      .catch(function () { return VG.fetchJSON ? VG.fetchJSON('database/solomon-mecha.json') : null; })
      .then(valid).catch(function () { return null; })
      .then(function (cat) {
        if (!cat) return null;
        /* icon data-URI (tùy chọn): lỗi/thiếu file thì trang bị dùng icon mặc định */
        return get('database/solomon-images.json').catch(function () { return get('solomon-images.json'); })
          .then(function (j) { if (j && j.icons && typeof j.icons === 'object') Object.defineProperty(cat, '_icons', { value: j.icons, enumerable: false }); return cat; })
          .catch(function () { return cat; });
      });
    return P;
  };
  S.equipId = function (modelId, gameSlot) { return 'sol_' + modelId + '_' + gameSlot; };
  var num = function (v) { v = +v; return isFinite(v) ? v : 0; };
  /* Trộn Solomon vào lib.equips (đồng bộ). Trả về số trang bị đã thêm. */
  S.augment = function (lib, cat) {
    if (!lib || !Array.isArray(lib.equips) || !valid(cat)) return 0;
    var have = {}, tpl = {}, n = 0;
    lib.equips.forEach(function (e) { if (e && e.id) { have[e.id] = 1; if (e.set === 'Utopia' && e.slot && !tpl[e.slot]) tpl[e.slot] = e; } });
    cat.models.forEach(function (m) {
      if (!m || !m.id) return;
      var slots = Array.isArray(m.slots) && m.slots.length ? m.slots : Object.keys(S.SLOTMAP);
      slots.forEach(function (hs) {
        var gs = S.SLOTMAP[hs], t = gs && tpl[gs], id = gs && S.equipId(m.id, gs); if (!t || have[id]) return;
        var e = JSON.parse(JSON.stringify(t)), ov = m.stats && m.stats[hs];
        var ic = cat._icons && cat._icons[m.id];
        e.id = id; e.name = (m.name || m.id) + ' – ' + (S.LABEL[gs] || gs); e.set = 'Solomon'; e.img = typeof ic === 'string' && ic.indexOf('data:image/') === 0 ? ic : '';
        if (ov && typeof ov === 'object') ['hp', 'atk', 'spd', 'shield'].forEach(function (k) { if (ov[k] != null) e[k] = num(ov[k]); });
        e.desc = 'Solomon #' + String(m.goetia_number || '?').padStart(2, '0') + ' ' + (m.name || m.id) + (m.title_vi ? ' – ' + m.title_vi : '') + '. Chỉ số tạm, chưa cân bằng.';
        e.solomon = { model: m.id, goetia: m.goetia_number || 0, type: m.type || '', slot: hs };
        lib.equips.push(e); have[id] = 1; n++;
      });
    });
    return n;
  };
  /* Dùng trong GM.loadLib: luôn trả về lib (lỗi → lib nguyên vẹn). */
  S.merge = function (lib) {
    return S.load().then(function (cat) { try { S.augment(lib, cat); } catch (e) {} return lib; }).catch(function () { return lib; });
  };
})(typeof window != 'undefined' ? window : globalThis);
