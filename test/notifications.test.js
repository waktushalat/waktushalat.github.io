const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

test('menggunakan Capacitor registerPlugin pada Android', async () => {
  let registeredName;
  const registeredNames = [];
  let exactSettingsOpened = false;
  let cancelled = false;
  const localProxy = {
    requestPermissions: async () => ({ display: 'granted' }),
    checkPermissions: async () => ({ display: 'granted' }),
    checkExactNotificationSetting: async () => ({ exact_alarm: 'granted' }),
    createChannel: async () => {},
    getPending: async () => ({ notifications: [] }),
    cancelAll: async () => { cancelled = true; },
    changeExactNotificationSetting: async () => {
      exactSettingsOpened = true;
      return { exact_alarm: 'granted' };
    },
    schedule: async () => {}
  };
  const nativeProxy = {
    schedule: async options => {
    assert.deepEqual(options.enabled, ['Subuh', 'Dzuhur']);
    assert.equal(options.beforeMinutes, 10);
    return { count: 60, exact: true };
    },
    status: async () => ({ exact: 'granted', pending: 60 }),
    disable: async () => { cancelled = true; },
    openBatterySettings: async () => {}
  };
  const context = {
    window: {
      Capacitor: {
        Plugins: {},
        isNativePlatform: () => true,
        registerPlugin: name => {
          registeredName = name;
          registeredNames.push(name);
          return name === 'LocalNotifications' ? localProxy : nativeProxy;
        }
      }
    },
    Date,
    console
  };

  vm.runInNewContext(fs.readFileSync('src/notifications.js', 'utf8'), context);
  const count = await context.window.waktuSholatNotifications.activate(
    () => ({
      Subuh: '04:16',
      Dzuhur: '11:57',
      Ashar: '15:23',
      Maghrib: '18:11',
      Isya: '19:27'
    }),
    { name: 'Jakarta', lat: -6.1753, lon: 106.8271, offset: 7 },
    false,
    { enabled: ['Subuh', 'Dzuhur'], beforeMinutes: 10 }
  );

  assert.equal(registeredName, 'PrayerNotifications');
  assert.ok(registeredNames.includes('LocalNotifications'));
  assert.ok(count.count > 0);
  assert.equal(count.exact, true);

  const status = await context.window.waktuSholatNotifications.getStatus();
  assert.equal(status.display, 'granted');
  assert.equal(status.exact, 'granted');
  assert.equal(status.pending, 60);

  await context.window.waktuSholatNotifications.openExactSettings();
  await context.window.waktuSholatNotifications.disable();
  assert.equal(exactSettingsOpened, true);
  assert.equal(cancelled, true);
});
