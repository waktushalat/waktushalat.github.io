(function () {
  const KOTA = window.KOTA;
  const $ = id => document.getElementById(id);
  const select = $('kota');
  const adzanToggle = $('notif-adzan');
  const stickyToggle = $('notif-sticky');
  const native = !!window.Capacitor?.isNativePlatform?.();
  const prayerNames = ['Imsak', 'Subuh', 'Dzuhur', 'Ashar', 'Maghrib', 'Isya'];
  const GPS_STORAGE_KEY = 'gpsLocation';
  let widgetPlugin;

  for (const city of Object.keys(KOTA)) select.add(new Option(city));

  let cityName = 'Jakarta';
  try {
    const saved = localStorage.kota;
    if (KOTA[saved]) cityName = saved;
  } catch {}
  select.value = cityName;

  function syncWidget() {
    if (!native) return;
    try {
      widgetPlugin ||= window.Capacitor.registerPlugin('Widget');
      widgetPlugin.setCity({ city: select.value }).catch(() => {});
      widgetPlugin.setTheme({ theme: $('tema').value }).catch(() => {});
    } catch {}
  }

  function options() {
    const enabled = prayerNames.filter(name => $(`notif-${name.toLowerCase()}`).checked);
    return {
      enabled,
      beforeMinutes: Number($('notif-before').value)
    };
  }

  function saveOptions() {
    try {
      localStorage.notifOptions = JSON.stringify(options());
    } catch {}
  }

  function loadOptions() {
    try {
      const saved = JSON.parse(localStorage.notifOptions || 'null');
      if (saved?.enabled) {
        prayerNames.forEach(name => {
          $(`notif-${name.toLowerCase()}`).checked = saved.enabled.includes(name);
        });
      }
      if (saved?.beforeMinutes !== undefined) {
        $('notif-before').value = String(saved.beforeMinutes);
      }
      if (adzanToggle) adzanToggle.checked = localStorage.notif === '1';
      if (stickyToggle) stickyToggle.checked = localStorage.sticky === '1';
    } catch {}
  }

  function currentCity() {
    try {
      const gps = JSON.parse(localStorage.getItem(GPS_STORAGE_KEY) || 'null');
      if (gps && Number.isFinite(gps.latitude) && Number.isFinite(gps.longitude)) {
        return {
          name: 'Lokasi perangkat',
          lat: gps.latitude,
          lon: gps.longitude,
          offset: Math.round(-new Date().getTimezoneOffset() / 60)
        };
      }
    } catch {}
    const [lat, lon, , offset] = KOTA[select.value];
    return { name: select.value, lat, lon, offset };
  }

  async function scheduleAdzan(auto = false) {
    const status = $('notif-status');
    status.textContent = 'Mengaktifkan pengingat...';
    saveOptions();
    try {
      localStorage.notif = '1';
      const result = await window.waktuSholatNotifications.activate(
        hitung,
        currentCity(),
        auto,
        options()
      );
      status.textContent = '';
      await refreshStatus();
    } catch (error) {
      if (adzanToggle) adzanToggle.checked = false;
      localStorage.removeItem('notif');
      status.textContent = error.message;
    }
  }

  async function setCity() {
    cityName = select.value;
    try {
      localStorage.kota = cityName;
      localStorage.removeItem(GPS_STORAGE_KEY);
    } catch {}
    syncWidget();
    if (native && stickyToggle?.checked) {
      try {
        await window.waktuSholatNotifications.setSticky(true, currentCity());
      } catch {}
    }
    if (native && adzanToggle?.checked) {
      await scheduleAdzan(true);
    }
  }

  function useLocation() {
    const status = $('lokasi-status');
    if (!navigator.geolocation) {
      status.textContent = 'Geolocation tidak didukung browser ini.';
      return;
    }
    status.textContent = 'Mencari lokasi...';
    navigator.geolocation.getCurrentPosition(position => {
      const gps = {
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
        elevation: Number.isFinite(position.coords.altitude) ? position.coords.altitude : 0,
        timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Jakarta'
      };
      try {
        localStorage.setItem(GPS_STORAGE_KEY, JSON.stringify(gps));
      } catch {}
      status.textContent = `GPS aktif: ${gps.latitude.toFixed(4)}, ${gps.longitude.toFixed(4)}`;
    }, () => {
      status.textContent = 'Lokasi tidak dapat diakses. Pilih kota secara manual.';
    }, { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 });
  }

  // Pengingat berikutnya menurut pilihan saat ini
  function showNext() {
    const { enabled, beforeMinutes } = options();
    const city = currentCity();
    const base = new Date(Date.now() + city.offset * 3600000);
    let text = 'Belum ada waktu yang dipilih.';
    for (let i = 0; i < 2 && enabled.length; i++) {
      const date = new Date(base.getTime() + i * 86400000);
      const times = hitung(date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate(), city.lat, city.lon, city.offset);
      const found = enabled.map(name => {
        const [h, m] = times[name].split(':').map(Number);
        return { name, at: Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), h, m - beforeMinutes) };
      }).find(item => item.at > base.getTime());
      if (found) {
        text = `Berikutnya: ${found.name}, ${i ? 'besok' : 'hari ini'} ${new Date(found.at).toISOString().slice(11, 16)}`;
        break;
      }
    }
    $('notif-next').textContent = adzanToggle?.checked ? text : 'Pengingat sholat belum aktif.';
  }
  for (const id of ['kota', 'notif-before', 'notif-adzan', ...prayerNames.map(n => `notif-${n.toLowerCase()}`)]) {
    $(id).addEventListener('change', showNext);
  }
  for (const [id, action] of [['buka-suara', 'openSoundSettings'], ['tes-notif', 'test']]) {
    $(id).addEventListener('click', async () => {
      try {
        await window.waktuSholatNotifications[action]();
      } catch (error) {
        $('notif-status').textContent = error.message;
      }
    });
  }

  let exactBefore;
  async function refreshStatus() {
    if (!native) return;
    $('adzan-options').hidden = !adzanToggle.checked;
    showNext();
    try {
      const status = await window.waktuSholatNotifications.getStatus();
      stickyToggle.checked = !!status.sticky;
      const blocked = status.display !== 'granted' && (adzanToggle.checked || status.sticky);
      $('alarm-warning').hidden = !adzanToggle.checked || status.exact === 'granted';
      if (blocked) $('notif-status').textContent = 'Notifikasi diblokir. Aktifkan lewat pengaturan HP.';
      // Izin alarm baru diberikan: jadwalkan ulang sebagai alarm tepat
      const granted = exactBefore === 'denied' && status.exact === 'granted';
      exactBefore = status.exact;
      if (granted && adzanToggle.checked) await scheduleAdzan(true);
    } catch (error) {
      $('notif-status').textContent = error.message;
    }
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) refreshStatus(); });

  select.addEventListener('change', setCity);
  $('tema').addEventListener('change', syncWidget);
  window.addEventListener('themechange', syncWidget);
  $('lokasi').addEventListener('click', useLocation);

  stickyToggle?.addEventListener('change', async () => {
    const status = $('notif-status');
    const enabled = stickyToggle.checked;
    try {
      await window.waktuSholatNotifications.setSticky(enabled, currentCity());
      if (enabled) localStorage.sticky = '1';
      else localStorage.removeItem('sticky');
      status.textContent = '';
      await refreshStatus();
    } catch (error) {
      stickyToggle.checked = !enabled;
      status.textContent = error.message;
    }
  });

  adzanToggle?.addEventListener('change', async () => {
    if (adzanToggle.checked) {
      await scheduleAdzan(false);
    } else {
      try {
        await window.waktuSholatNotifications.disable();
        localStorage.removeItem('notif');
        $('notif-status').textContent = '';
        await refreshStatus();
      } catch (error) {
        adzanToggle.checked = true;
        $('notif-status').textContent = error.message;
      }
    }
  });

  $('buka-alarm').addEventListener('click', async () => {
    try {
      await window.waktuSholatNotifications.openExactSettings();
      await refreshStatus();
    } catch (error) {
      $('notif-status').textContent = error.message;
    }
  });

  $('buka-battery').addEventListener('click', async () => {
    try {
      await window.waktuSholatNotifications.openBatterySettings();
    } catch (error) {
      $('notif-status').textContent = error.message;
    }
  });

  prayerNames.forEach(name => {
    $(`notif-${name.toLowerCase()}`).addEventListener('change', () => {
      saveOptions();
      if (native && adzanToggle?.checked) scheduleAdzan(true);
    });
  });
  $('notif-before').addEventListener('change', () => {
    saveOptions();
    if (native && adzanToggle?.checked) scheduleAdzan(true);
  });

  if (!native) {
    document.querySelectorAll('.android-settings').forEach(element => {
      element.hidden = true;
    });
  }

  loadOptions();
  syncWidget();
  refreshStatus();
})();
