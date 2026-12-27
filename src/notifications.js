(function () {
  const plugin = () => {
    const loaded = window.Capacitor?.Plugins?.LocalNotifications;
    if (loaded) return Promise.resolve(loaded);
    if (!window.Capacitor?.isNativePlatform()) {
      return Promise.reject(new Error('Plugin notifikasi hanya tersedia pada build Android.'));
    }
    if (typeof window.Capacitor.registerPlugin === 'function') {
      const notifications = window.Capacitor.registerPlugin('LocalNotifications');
      window.Capacitor.Plugins = window.Capacitor.Plugins || {};
      window.Capacitor.Plugins.LocalNotifications = notifications;
      return Promise.resolve(notifications);
    }
    return Promise.reject(new Error('Capacitor bridge tidak tersedia.'));
  };
  const prayerNames = ['Subuh', 'Dzuhur', 'Ashar', 'Maghrib', 'Isya'];

  function localDate(y, m, d, time, offset) {
    const [hour, minute] = time.split(':').map(Number);
    return new Date(Date.UTC(y, m - 1, d, hour, minute) - offset * 3600000);
  }

  async function activate(hitung, city, auto = false) {
    const notifications = await plugin();

    // Saat jadwal ulang otomatis, jangan memunculkan dialog atau layar pengaturan
    const permission = await (auto ? notifications.checkPermissions() : notifications.requestPermissions());
    let exact = true;
    if (notifications.checkExactNotificationSetting) {
      exact = (await notifications.checkExactNotificationSetting()).exact_alarm === 'granted';
    }
    if (permission.display !== 'granted') {
      throw new Error('Izin notifikasi belum diberikan.');
    }

    await notifications.createChannel({
      id: 'prayer-times-v2',
      name: 'Waktu Sholat',
      description: 'Pengingat waktu sholat',
      importance: 5,
      visibility: 1,
      vibration: true,
      lights: true
    });

    await notifications.cancelAll();

    const now = new Date();
    const localNow = new Date(now.getTime() + city.offset * 3600000);
    const y = localNow.getUTCFullYear();
    const m = localNow.getUTCMonth() + 1;
    const d = localNow.getUTCDate();
    const scheduled = [];

    for (let day = 0; day < 30; day++) {
      const date = new Date(Date.UTC(y, m - 1, d + day));
      const year = date.getUTCFullYear();
      const month = date.getUTCMonth() + 1;
      const dayOfMonth = date.getUTCDate();
      const schedule = hitung(year, month, dayOfMonth, city.lat, city.lon, city.offset);

      prayerNames.forEach((name, index) => {
        const at = localDate(year, month, dayOfMonth, schedule[name], city.offset);
        if (at <= now) return;

        scheduled.push({
          id: day * 10 + index + 1,
          title: `Waktu ${name}`,
          body: `${name} di ${city.name} pukul ${schedule[name]}`,
          schedule: { at, allowWhileIdle: true },
          isExactNotification: exact,
          channelId: 'prayer-times-v2'
        });
      });
    }

    if (!scheduled.length) {
      throw new Error('Tidak ada waktu sholat mendatang untuk dijadwalkan.');
    }

    const result = await notifications.schedule({ notifications: scheduled });
    return {
      count: scheduled.length,
      exact,
      warning: result?.warning || null
    };
  }

  async function getStatus() {
    const notifications = await plugin();
    const display = await notifications.checkPermissions();
    const exact = notifications.checkExactNotificationSetting
      ? await notifications.checkExactNotificationSetting()
      : { exact_alarm: 'granted' };
    const pending = await notifications.getPending();
    return {
      display: display.display,
      exact: exact.exact_alarm,
      pending: pending.notifications.length
    };
  }

  async function openExactSettings() {
    const notifications = await plugin();
    if (!notifications.changeExactNotificationSetting) {
      throw new Error('Pengaturan alarm tepat tidak tersedia pada Android ini.');
    }
    await notifications.changeExactNotificationSetting();
  }

  async function disable() {
    const notifications = await plugin();
    await notifications.cancelAll();
  }

  window.waktuSholatNotifications = { activate, getStatus, openExactSettings, disable };
})();
