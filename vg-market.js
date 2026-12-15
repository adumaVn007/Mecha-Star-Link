/* vg-market.js — Marketplace NPC: pure quotes and atomic, in-memory trades.
 * Call setCatalog(CityUI.items) after VG.bag.setLib; the caller owns UI and saving.
 */
(function (g) {
  'use strict';
  var VG = g.VG = g.VG || {};
  var MAX = Number.MAX_SAFE_INTEGER;
  var TYPES = ['thao', 'dan', 'khi', 'phu', 'khoang'];
  // Siêu là tiền nạp: không tự trừ và không tự đổi lẻ khi giao dịch (chỉ Hạ/Trung/Cao quy đổi với nhau).
  var MONEY = [['thuong', 1], ['trung', 100], ['cao', 10000]];
  var MAPS = ['inv', 'petBag', 'items', 'stones'];
  var MAXTIER = 5; // Thần giai (tier 6, màu đỏ) không được niêm yết ở chợ
  /* Kho giới hạn theo phẩm cấp: [ít nhất, nhiều nhất, xác suất có hàng trong đợt]. Làm mới mỗi resetHours giờ THẬT (mặc định 3). */
  var STOCK = { 1: [15, 40, 1], 2: [8, 20, 1], 3: [4, 10, .85], 4: [2, 4, .65], 5: [1, 2, .4] };
  var catalog = Object.create(null);
  var own = function (o, k) { return Object.prototype.hasOwnProperty.call(o, k); };
  var record = function (o) { return o !== null && typeof o === 'object' && !Array.isArray(o); };
  var count = function (o, k) { return own(o, k) ? o[k] : 0; };
  var MSG = {
    OK: 'Giao dịch thành công.',
    INVALID_REQUEST: 'Giao dịch không hợp lệ.',
    INVALID_QTY: 'Số lượng phải là số nguyên dương an toàn.',
    INVALID_ITEM: 'Vật phẩm không được giao dịch tại phường thị.',
    INVALID_STATE: 'Dữ liệu túi hoặc linh thạch không hợp lệ.',
    OVERFLOW: 'Giao dịch vượt giới hạn số nguyên an toàn.',
    PRICE_CHANGED: 'Giá đã thay đổi. Hãy kiểm tra báo giá mới.',
    INSUFFICIENT_FUNDS: 'Không đủ linh thạch.',
    INSUFFICIENT_ITEMS: 'Không đủ vật phẩm trong túi chính và túi Pet.',
    BAG_FULL: 'Túi chính và chỗ chứa khả dụng của Pet đã đầy.',
    ADD_FAILED: 'Không thể thêm vật phẩm. Giao dịch chưa được thực hiện.',
    SOLD_OUT: 'Vật phẩm này đã HẾT HÀNG trong đợt bán hiện tại. Hàng sẽ được nhập lại khi chợ làm mới.',
    NOT_LISTED: 'Đợt bán này chợ không nhập vật phẩm này. Hãy quay lại khi chợ làm mới.',
    STOCK_LIMIT: 'Chợ không còn đủ hàng cho số lượng này.'
  };

  /* ===== Kho theo mốc giờ thật (thuần, có seed): cùng thành + cùng mốc => mọi người chơi thấy cùng kho ===== */
  function hash(str) {
    var h = 2166136261;
    for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    h ^= h >>> 16; h = Math.imul(h, 2246822507); h ^= h >>> 13; h = Math.imul(h, 3266489909); h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  }
  function resetHours() {
    var s = VG.skillmarket && VG.skillmarket.CFG && Number(VG.skillmarket.CFG.resetHours);
    return s > 0 ? s : 3;
  }
  function slotLen() { return Math.max(1, Math.round(resetHours() * 3600000)); }
  function slotOf(now) { return Math.floor((now == null ? Date.now() : now) / slotLen()); }
  function nextReset(now) { return (slotOf(now) + 1) * slotLen(); }
  function capOf(item, city, slot) {
    if (item.fixed) return 1; // bản vẽ Tiên Đan: đợt nào cũng có 1 bản
    var c = STOCK[item.tier];
    if (!c) return 0;
    var k = city + '|' + slot + '|' + item.id;
    if (hash(k + '|l') >= c[2]) return 0;
    return c[0] + Math.floor(hash(k + '|q') * (c[1] - c[0] + 1));
  }
  function boughtMap(state, key) {
    var m = state && state.mkStock;
    return record(m) && m.k === key && record(m.b) ? m.b : {};
  }
  function stockOf(state, city, id) {
    city = typeof city === 'string' ? city : '';
    var item = own(catalog, id) ? catalog[id] : null;
    var slot = slotOf(), key = city + '|' + slot;
    if (!item) return { cap: 0, left: 0, key: key, resetAt: nextReset() };
    var cap = capOf(item, city, slot), used = Math.max(0, Math.floor(Number(count(boughtMap(state, key), id)) || 0));
    return { cap: cap, left: Math.max(0, cap - used), key: key, resetAt: nextReset() };
  }

  function resolve(id) {
    var bag = VG.bag, item;
    if (!bag || typeof bag.findItem !== 'function') return null;
    try { item = bag.findItem(id); } catch (e) { return null; }
    // BG.findItem accepts aliases; marketplace deliberately accepts only exact IDs.
    return item && item.id === id && (item.k === 'i' || item.k === 'm') ? item : null;
  }

  function setCatalog(items) {
    var next = Object.create(null), list = [];
    (Array.isArray(items) ? items : []).forEach(function (item) {
      if (!record(item) || typeof item.id !== 'string' || !item.id || own(next, item.id)) return;
      if (TYPES.indexOf(item.type) < 0 || !Number.isInteger(item.tier) || item.tier < 1 || item.tier > (item.fixed ? 6 : MAXTIER)) return;
      if (typeof item.price !== 'number' || !Number.isFinite(item.price) || item.price <= 0 || !resolve(item.id)) return;
      var clean = { id: item.id, name: typeof item.name === 'string' ? item.name : item.id,
        type: item.type, tier: item.tier, price: item.price,
        he: typeof item.he === 'string' ? item.he : '', desc: typeof item.desc === 'string' ? item.desc : '' };
      if (typeof item.img === 'string') clean.img = item.img;
      if (item.fixed) clean.fixed = true;
      Object.freeze(clean);
      next[clean.id] = clean;
      list.push(clean);
    });
    catalog = next;
    return list;
  }

  function cloneMap(source) {
    var copy = {};
    Object.keys(source || {}).forEach(function (key) {
      Object.defineProperty(copy, key, { value: source[key], writable: true, enumerable: true, configurable: true });
    });
    return copy;
  }

  function valueError(value) {
    if (typeof value !== 'number' || !Number.isFinite(value) || !Number.isInteger(value) || value < 0) return 'INVALID_STATE';
    return Number.isSafeInteger(value) ? null : 'OVERFLOW';
  }

  function mapsError(state) {
    for (var i = 0; i < MAPS.length; i++) {
      var map = state[MAPS[i]];
      if (!record(map)) return 'INVALID_STATE';
      var keys = Object.keys(map);
      for (var j = 0; j < keys.length; j++) {
        var error = valueError(map[keys[j]]);
        if (error) return error;
      }
    }
    return null;
  }

  function stageState(state) {
    if (!record(state)) return { error: 'INVALID_STATE' };
    var stage = {};
    for (var i = 0; i < MAPS.length; i++) {
      var key = MAPS[i];
      if (state[key] !== undefined && !record(state[key])) return { error: 'INVALID_STATE' };
      stage[key] = cloneMap(state[key]);
    }
    if (state.eq !== undefined && !record(state.eq)) return { error: 'INVALID_STATE' };
    // No live state references reach BG.add, including its read-only equipment input.
    stage.eq = Object.freeze(cloneMap(state.eq));
    stage.eqB = Object.freeze({});
    return { stage: stage, error: mapsError(stage) };
  }

  function wealth(stones) {
    var balance = 0;
    for (var i = 0; i < MONEY.length; i++) {
      var n = count(stones, MONEY[i][0]), v = MONEY[i][1];
      if (n > Math.floor(MAX / v)) return null;
      var subtotal = n * v;
      if (balance > MAX - subtotal) return null;
      balance += subtotal;
    }
    return balance;
  }

  function fail(result, code, msg) {
    result.ok = false;
    result.code = code;
    result.msg = msg || MSG[code];
    result.balanceAfter = result.balance;
    return { result: result };
  }

  function slots(map) {
    return Object.keys(map).filter(function (id) { return map[id] > 0; }).length;
  }

  function prepare(state, request) {
    request = record(request) ? request : {};
    var result = { ok: false, code: '', msg: '', id: typeof request.id === 'string' ? request.id : null,
      side: request.side, qty: request.qty, unitPrice: 0, total: 0, owned: 0, maxQty: 0,
      where: null, balance: 0, balanceAfter: 0, city: typeof request.city === 'string' ? request.city : '', left: null, cap: null, resetAt: nextReset() };
    if (request.side !== 'buy' && request.side !== 'sell') return fail(result, 'INVALID_REQUEST');
    if (!Number.isSafeInteger(request.qty) || request.qty <= 0) return fail(result, 'INVALID_QTY');
    var item = typeof request.id === 'string' && own(catalog, request.id) ? catalog[request.id] : null;
    var found = item && resolve(item.id);
    if (!found) return fail(result, 'INVALID_ITEM');
    var staged = stageState(state);
    if (staged.error) return fail(result, staged.error);
    var stage = staged.stage, id = item.id, qty = request.qty, stk = null;
    if (request.side === 'buy') { stk = stockOf(state, result.city, id); result.left = stk.left; result.cap = stk.cap; }
    var invCount = count(stage.inv, id), petCount = count(stage.petBag, id);
    if (invCount > MAX - petCount) return fail(result, 'OVERFLOW');
    result.owned = invCount + petCount;
    var balance = wealth(stage.stones);
    if (balance === null) return fail(result, 'OVERFLOW');
    result.balance = result.balanceAfter = balance;
    var unit = Math.round(item.price * (request.side === 'buy' ? 1.2 : 0.5));
    if (!Number.isSafeInteger(unit) || unit < 0) return fail(result, 'OVERFLOW');
    result.unitPrice = unit;
    if (unit === 0) return fail(result, 'INVALID_ITEM');
    var safeTotalQty = Math.floor(MAX / unit);
    var total = unit * qty;
    var totalSafe = qty <= safeTotalQty && Number.isSafeInteger(total);
    if (totalSafe) result.total = total;

    if (request.side === 'buy') {
      var bag = VG.bag, used;
      if (!bag || typeof bag.used !== 'function' || typeof bag.add !== 'function') return fail(result, 'ADD_FAILED');
      try { used = bag.used(stage); } catch (e) { return fail(result, 'ADD_FAILED'); }
      if (!Number.isSafeInteger(used) || used < 0) return fail(result, 'INVALID_STATE');
      var mainCount = invCount;
      if (mainCount > 0 || used < bag.CAP) result.where = 'bag';
      else if (stage.eq.backpack && stage.eq.pet && (petCount > 0 || slots(stage.petBag) < bag.PETCAP)) result.where = 'pet';
      var destinationCount = result.where === 'pet' ? petCount : mainCount;
      var stackLimit = Math.min(MAX - destinationCount, MAX - result.owned);
      var affordable = Math.floor(balance / unit);
      result.maxQty = result.where ? Math.min(affordable, stackLimit, safeTotalQty, stk.left) : 0;
      if (own(request, 'expectedUnitPrice') && request.expectedUnitPrice !== unit) return fail(result, 'PRICE_CHANGED');
      if (stk.cap <= 0) return fail(result, 'NOT_LISTED');
      if (stk.left <= 0) return fail(result, 'SOLD_OUT');
      if (qty > stk.left) return fail(result, 'STOCK_LIMIT', 'Chợ chỉ còn ' + stk.left + ' món này trong đợt bán hiện tại.');
      if (!totalSafe) return fail(result, 'OVERFLOW');
      if (!result.where) return fail(result, 'BAG_FULL');
      if (qty > stackLimit) return fail(result, 'OVERFLOW');
      if (qty > affordable || result.total > balance) return fail(result, 'INSUFFICIENT_FUNDS');
      var added;
      try { added = bag.add(stage, id, qty); } catch (e) { return fail(result, 'ADD_FAILED'); }
      if (!added || added.ok !== true || added.where !== result.where) return fail(result, 'ADD_FAILED');
      var error = mapsError(stage);
      if (error) return fail(result, error);
      if (count(stage.inv, id) > MAX - count(stage.petBag, id)) return fail(result, 'OVERFLOW');
      var left = balance - result.total;
      for (var i = MONEY.length - 1; i >= 0; i--) {
        stage.stones[MONEY[i][0]] = Math.floor(left / MONEY[i][1]);
        left -= stage.stones[MONEY[i][0]] * MONEY[i][1];
      }
      result.balanceAfter = balance - result.total;
    } else {
      result.where = invCount > 0 ? 'bag' : petCount > 0 ? 'pet' : null;
      var earnLimit = Math.floor((MAX - balance) / unit);
      result.maxQty = Math.min(result.owned, earnLimit, safeTotalQty);
      if (own(request, 'expectedUnitPrice') && request.expectedUnitPrice !== unit) return fail(result, 'PRICE_CHANGED');
      if (!totalSafe) return fail(result, 'OVERFLOW');
      if (qty > result.owned) return fail(result, 'INSUFFICIENT_ITEMS');
      if (qty > earnLimit || result.total > MAX - balance) return fail(result, 'OVERFLOW');
      var fromInv = Math.min(invCount, qty), fromPet = qty - fromInv;
      if (invCount - fromInv) stage.inv[id] = invCount - fromInv; else delete stage.inv[id];
      if (petCount - fromPet) stage.petBag[id] = petCount - fromPet; else delete stage.petBag[id];
      stage.stones.thuong = count(stage.stones, 'thuong') + result.total;
      result.balanceAfter = balance + result.total;
    }
    result.ok = true;
    result.code = 'OK';
    result.msg = MSG.OK;
    var bought = null;
    if (stk) {
      bought = Object.assign({}, boughtMap(state, stk.key));
      bought[id] = count(bought, id) + qty;
      result.left = stk.left - qty;
    }
    return { result: result, stage: stage, bought: bought, slotKey: stk && stk.key };
  }

  function quote(state, request) {
    return prepare(state, request).result;
  }

  function transact(state, request) {
    // Re-evaluate every input against the latest state; a quote grants no authority.
    var prepared = prepare(state, request), result = prepared.result;
    if (!result.ok) return result;
    // Reject non-writable save objects before assigning any of the four maps.
    var WR = MAPS.concat('mkStock');
    for (var i = 0; i < WR.length; i++) {
      var descriptor = Object.getOwnPropertyDescriptor(state, WR[i]);
      if (descriptor ? !own(descriptor, 'value') || !descriptor.writable : !Object.isExtensible(state)) return fail(result, 'INVALID_STATE').result;
    }
    MAPS.forEach(function (key) { state[key] = prepared.stage[key]; });
    if (prepared.bought) state.mkStock = { k: prepared.slotKey, b: prepared.bought };
    return result;
  }

  VG.market = { setCatalog: setCatalog, quote: quote, transact: transact, stock: stockOf, nextReset: nextReset, resetHours: resetHours };
})(typeof window !== 'undefined' ? window : globalThis);
