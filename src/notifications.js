(function () {
  const localPlugin = () => {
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
  const nativePlugin = () => {
    const loaded = window.Capacitor?.Plugins?.PrayerNotifications;
    if (loaded) return Promise.resolve(loaded);
    if (!window.Capacitor?.isNativePlatform()) {
      return Promise.reject(new Error('Jadwal native hanya tersedia pada build Android.'));
    }
    const plugin = window.Capacitor.registerPlugin('PrayerNotifications');
    window.Capacitor.Plugins = window.Capacitor.Plugins || {};
    window.Capacitor.Plugins.PrayerNotifications = plugin;
    return Promise.resolve(plugin);
  };
  const prayerNames = ['Subuh', 'Dzuhur', 'Ashar', 'Maghrib', 'Isya'];

  function localDate(y, m, d, time, offset) {
    const [hour, minute] = time.split(':').map(Number);
    return new Date(Date.UTC(y, m - 1, d, hour, minute) - offset * 3600000);
  }

  async function activate(hitung, city, auto = false, options = {}) {
    const notifications = await localPlugin();

    // Saat jadwal ulang otomatis, jangan memunculkan dialog atau layar pengaturan
    const permission = await (auto ? notifications.checkPermissions() : notifications.requestPermissions());
    if (permission.display !== 'granted') {
      throw new Error('Izin notifikasi belum diberikan.');
    }

    const native = await nativePlugin();
    const enabled = options.enabled || prayerNames;
    const beforeMinutes = Number(options.beforeMinutes || 0);
    const result = await native.schedule({
      city: city.name,
      latitude: city.lat,
      longitude: city.lon,
      offset: city.offset,
      enabled,
      beforeMinutes
    });
    return {
      count: result.count,
      exact: result.exact,
      warning: result.exact ? null : 'Alarm dapat terlambat.'
    };
  }

  async function getStatus() {
    const local = await localPlugin();
    const native = await nativePlugin();
    const display = await local.checkPermissions();
    const status = await native.status();
    return {
      display: display.display,
      exact: status.exact,
      pending: status.pending,
      sticky: !!status.sticky
    };
  }

  async function setSticky(enabled, city) {
    if (enabled) {
      const notifications = await localPlugin();
      const permission = await notifications.requestPermissions();
      if (permission.display !== 'granted') {
        throw new Error('Izin notifikasi belum diberikan.');
      }
    }
    const native = await nativePlugin();
    return native.setSticky({
      enabled: !!enabled,
      city: city?.name,
      latitude: city?.lat,
      longitude: city?.lon,
      offset: city?.offset
    });
  }

  async function openExactSettings() {
    const notifications = await localPlugin();
    if (!notifications.changeExactNotificationSetting) {
      throw new Error('Pengaturan alarm tepat tidak tersedia pada Android ini.');
    }
    await notifications.changeExactNotificationSetting();
  }

  async function disable() {
    const native = await nativePlugin();
    await native.disable();
  }

  async function openBatterySettings() {
    const native = await nativePlugin();
    await native.openBatterySettings();
  }

  async function test() {
    const notifications = await localPlugin();
    const permission = await notifications.requestPermissions();
    if (permission.display !== 'granted') throw new Error('Izin notifikasi belum diberikan.');
    await (await nativePlugin()).test();
  }

  async function openSoundSettings() {
    await (await nativePlugin()).openSoundSettings();
  }

  window.waktuSholatNotifications = {
    test,
    openSoundSettings,
    activate,
    getStatus,
    setSticky,
    openExactSettings,
    openBatterySettings,
    disable
  };
})();
