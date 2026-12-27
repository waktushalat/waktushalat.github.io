const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

test('menggunakan Capacitor registerPlugin pada Android', async () => {
  let registeredName;
  const notificationProxy = {
    requestPermissions: async () => ({ display: 'granted' }),
    createChannel: async () => {},
    getPending: async () => ({ notifications: [] }),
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
  assert.ok(count > 0);
});
