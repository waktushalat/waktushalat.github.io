const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

test('menggunakan Capacitor registerPlugin pada Android', async () => {
  let registeredName;
  let exactSettingsOpened = false;
  let cancelled = false;
  const notificationProxy = {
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
  const context = {
    window: {
      Capacitor: {
        Plugins: {},
        isNativePlatform: () => true,
        registerPlugin: name => {
          registeredName = name;
          return notificationProxy;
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
    { name: 'Jakarta', lat: -6.1753, lon: 106.8271, offset: 7 }
  );

  assert.equal(registeredName, 'LocalNotifications');
  assert.ok(count.count > 0);
  assert.equal(count.exact, true);

  const status = await context.window.waktuSholatNotifications.getStatus();
  assert.equal(status.display, 'granted');
  assert.equal(status.exact, 'granted');
  assert.equal(status.pending, 0);

  await context.window.waktuSholatNotifications.openExactSettings();
  await context.window.waktuSholatNotifications.disable();
  assert.equal(exactSettingsOpened, true);
  assert.equal(cancelled, true);
});
