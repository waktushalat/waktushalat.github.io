(function () {
  const KOTA = window.KOTA;
  const $ = id => document.getElementById(id);
  const select = $('kota');
  const native = !!window.Capacitor?.isNativePlatform?.();
  const prayerNames = ['Subuh', 'Dzuhur', 'Ashar', 'Maghrib', 'Isya'];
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
    } catch {}
  }

  function currentCity() {
    const [lat, lon, , offset] = KOTA[select.value];
    return { name: select.value, lat, lon, offset };
  }

  function setCity() {
    cityName = select.value;
    try {
      localStorage.kota = cityName;
    } catch {}
    syncWidget();
  }

  function useLocation() {
    const status = $('lokasi-status');
    if (!navigator.geolocation) {
      status.textContent = 'Geolocation tidak didukung browser ini.';
      return;
    }
    status.textContent = 'Mencari lokasi...';
    navigator.geolocation.getCurrentPosition(position => {
      const closest = Object.keys(KOTA).reduce((best, city) => {
        const [lat, lon] = KOTA[city];
        const [bestLat, bestLon] = KOTA[best];
        const distance = (position.coords.latitude - lat) ** 2 +
          (position.coords.longitude - lon) ** 2;
        const bestDistance = (position.coords.latitude - bestLat) ** 2 +
          (position.coords.longitude - bestLon) ** 2;
        return distance < bestDistance ? city : best;
      }, Object.keys(KOTA)[0]);
      select.value = closest;
      setCity();
      status.textContent = `Kota terdekat: ${closest}`;
    }, () => {
      status.textContent = 'Lokasi tidak dapat diakses. Pilih kota secara manual.';
    }, { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 });
  }

  async function refreshStatus() {
    if (!native) return;
    try {
      const status = await window.waktuSholatNotifications.getStatus();
      const permission = status.display === 'granted' ? 'aktif' : 'belum aktif';
      const exact = status.exact === 'granted' ? 'tepat' : 'belum tepat';
      $('notif-detail').textContent =
        `Izin: ${permission} · Alarm: ${exact} · Jadwal pending: ${status.pending}`;
    } catch (error) {
      $('notif-detail').textContent = error.message;
    }
  }

  select.addEventListener('change', setCity);
  $('tema').addEventListener('change', syncWidget);
  window.addEventListener('themechange', syncWidget);
  $('lokasi').addEventListener('click', useLocation);

  $('notifikasi').addEventListener('click', async () => {
    const status = $('notif-status');
    status.textContent = 'Menjadwalkan notifikasi...';
    saveOptions();
    try {
      localStorage.notif = '1';
      const result = await window.waktuSholatNotifications.activate(
        hitung,
        currentCity(),
        false,
        options()
      );
      status.textContent =
        `${result.count} notifikasi dijadwalkan untuk 30 hari.${result.warning ? ' Alarm dapat terlambat.' : ''}`;
      await refreshStatus();
    } catch (error) {
      status.textContent = error.message;
    }
  });

  $('buka-alarm').addEventListener('click', async () => {
    try {
      await window.waktuSholatNotifications.openExactSettings();
      await refreshStatus();
    } catch (error) {
      $('notif-detail').textContent = error.message;
    }
  });

  $('buka-battery').addEventListener('click', async () => {
    try {
      await window.waktuSholatNotifications.openBatterySettings();
    } catch (error) {
      $('notif-detail').textContent = error.message;
    }
  });

  $('matikan-notifikasi').addEventListener('click', async () => {
    try {
      await window.waktuSholatNotifications.disable();
      localStorage.removeItem('notif');
      $('notif-status').textContent = 'Notifikasi dimatikan.';
      await refreshStatus();
    } catch (error) {
      $('notif-detail').textContent = error.message;
    }
  });

  prayerNames.forEach(name => {
    $(`notif-${name.toLowerCase()}`).addEventListener('change', saveOptions);
  });
  $('notif-before').addEventListener('change', saveOptions);

  if (!native) {
    document.querySelectorAll('.android-settings').forEach(element => {
      element.hidden = true;
    });
  }

  loadOptions();
  syncWidget();
  refreshStatus();
})();
