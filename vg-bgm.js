/* Vân Giáp · Các bản nhạc CC BY 4.0 được ghi nguồn trong Cấu hình và MSL-BGM.txt. */
(function (VG) {
  'use strict';
  VG.startBgm = function (volume, mapScene) {
    const audio = new Audio();
    audio.loop = true;
    audio.preload = 'none';
    const overlay = document.getElementById('ov');
    let track = '', blocked = false, away = false;

    const songs = {
      login: 'Taohua', map: 'Shenxian',
      city: 'Chinatown_Healing', market: 'Chinatown_Healing',
      sect: 'Wuxia3_Healing', realm: 'Wuxia3_Healing',
      cultivation: 'Ripples', farm: 'Ripples', alchemy: 'Ripples'
    };
    const positions = new Map();
    const byId = id => document.getElementById(id);
    function scene() {
      const modal = overlay.classList.contains('show');
      if (byId('vgl') || (modal && byId('acU'))) return 'login';
      const base = mapScene();
      if (!base) return '';
      if (byId('pmk')) return 'market';
      if (city) return city.dataset.music || 'city';
      if (bag) {
        const item = bag.querySelector('.on[data-b="sel"]');
        const pill = item && VG.pill && VG.pill.by[item.dataset.id];
        if (pill && (pill.type === 'exp' || pill.type === 'brk')) return 'cultivation';
      }
      if (modal) {
        const name = overlay.dataset.music;
        if (name === 'craft' && overlay.querySelector('details[data-job="luyendan"][open]')) return 'alchemy';
        if (Object.prototype.hasOwnProperty.call(songs, name)) return name;
      }
      return base;
    }

    // Dùng chung một trình phát để tránh chồng nhạc khi đổi màn hình.
    function sync() {
      const next = songs[scene()] || '';
      const level = Math.min(1, Math.max(0, volume.master * volume.music / 10000 || 0));
      if (track !== next) {
        if (track && audio.currentTime > 0) positions.set(track, audio.currentTime);
        audio.pause();
        track = next;
        blocked = false;
        audio.onloadedmetadata = null;
        if (track) {
          const time = positions.get(track);
          if (time) audio.onloadedmetadata = () => {
            if (track === next && time < audio.duration) audio.currentTime = time;
          };
          audio.src = 'assets/audio/bgm/' + track + '.mp3';
        }
      }
      if (away || document.hidden || !track || !level) {
        if (!audio.paused) audio.pause();
        return;
      }
      if (audio.volume !== level) audio.volume = level;
      if (!audio.paused || blocked || audio.error) return;
      const request = audio.play();
      if (request) request.catch(error => {
        if (next === track && error.name === 'NotAllowedError' && audio.paused) blocked = true;
      });
    }

    // Trình duyệt di động có thể yêu cầu thao tác trước khi phát nhạc.
    function unlock() {
      if (blocked) { blocked = false; sync(); }
    }
    for (const event of ['pointerup', 'keydown', 'click']) {
      document.addEventListener(event, unlock, true);
    }
    document.addEventListener('visibilitychange', sync);
    window.addEventListener('pagehide', () => { away = true; audio.pause(); });
    window.addEventListener('pageshow', () => { away = false; sync(); });

    // Chỉ theo dõi các cửa sổ đang mở, không quét bản đồ mỗi khung hình.
    let city = null, bag = null;
    const cityWatch = new MutationObserver(sync);
    const bagWatch = new MutationObserver(sync);
    function windowsChanged() {
      const town = document.querySelector('.cu-ov:not(#pmk)');
      const inventory = byId('vgb');
      if (town !== city) {
        cityWatch.disconnect();
        city = town;
        if (city) cityWatch.observe(city, {attributes:true, attributeFilter:['data-music']});
      }
      if (inventory !== bag) {
        bagWatch.disconnect();
        bag = inventory;
        if (bag) bagWatch.observe(bag, {childList:true});
      }
      sync();
    }
    new MutationObserver(windowsChanged).observe(document.body, {childList:true});
    const panels = new MutationObserver(sync);
    panels.observe(overlay, {attributes:true, attributeFilter:['class', 'data-music']});
    panels.observe(byId('oB'), {childList:true});
    overlay.addEventListener('toggle', sync, true);
    windowsChanged();
    return sync;
  };
})(window.VG);
