(function () {
  let pluginPromise;
  const plugin = () => {
    const loaded = window.Capacitor?.Plugins?.LocalNotifications;
    if (loaded) return Promise.resolve(loaded);
    if (!window.Capacitor?.isNativePlatform()) {
      return Promise.reject(new Error('Plugin notifikasi hanya tersedia pada build Android.'));
    }
    if (!pluginPromise) {
      pluginPromise = new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = './local-notifications.js';
        script.onload = () => {
          const notifications = window.Capacitor?.Plugins?.LocalNotifications;
          if (notifications) resolve(notifications);
          else reject(new Error('Plugin notifikasi gagal dimuat.'));
        };
        script.onerror = () => reject(new Error('Plugin notifikasi gagal dimuat.'));
        document.head.appendChild(script);
      });
    }
    return pluginPromise;
  };
  const prayerNames = ['Subuh', 'Dzuhur', 'Ashar', 'Maghrib', 'Isya'];

  function localDate(y, m, d, time, offset) {
    const [hour, minute] = time.split(':').map(Number);
    return new Date(Date.UTC(y, m - 1, d, hour, minute) - offset * 3600000);
  }

  async function activate(hitung, city) {
    const notifications = await plugin();

    const permission = await notifications.requestPermissions();
    if (permission.display !== 'granted') {
      throw new Error('Izin notifikasi belum diberikan.');
    }

    await notifications.createChannel({
      id: 'prayer-times',
      name: 'Waktu Sholat',
      description: 'Pengingat waktu sholat',
      importance: 5,
      visibility: 1
    });

    const pending = await notifications.getPending();
    if (pending.notifications.length) {
      await notifications.cancel({ notifications: pending.notifications });
    }

    const now = new Date();
    const localNow = new Date(now.getTime() + city.offset * 3600000);
    const y = localNow.getUTCFullYear();
    const m = localNow.getUTCMonth() + 1;
    const d = localNow.getUTCDate();
    const scheduled = [];

    for (let day = 0; day < 7; day++) {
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
          channelId: 'prayer-times'
        });
      });
    }

    if (!scheduled.length) {
      throw new Error('Tidak ada waktu sholat mendatang untuk dijadwalkan.');
    }

    await notifications.schedule({ notifications: scheduled });
    return scheduled.length;
  }

  window.waktuSholatNotifications = { activate };
})();
