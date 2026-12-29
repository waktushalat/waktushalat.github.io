'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const SolarPosition = require('../src/solar/sun-position');
const SolarEventsUI = require('../src/solar/sun-events');

const jakarta = { latitude: -6.1753, longitude: 106.8271, elevation: 0, timeZone: 'Asia/Jakarta' };

test('computes the Qibla bearing for Jakarta', () => {
  const bearing = SolarPosition.qiblaBearing(jakarta);
  assert.ok(Math.abs(bearing - 295.15) < 0.15, `bearing ${bearing}`);
});

test('finds the local time when the shadow points toward the Qibla', () => {
  const start = SolarPosition.localDateTimeToUtc('2026-12-29', '00:00', 'Asia/Jakarta');
  const sunrise = new Date(start.getTime() + 6 * 3600000);
  const sunset = new Date(start.getTime() + 18 * 3600000);
  globalThis.Astronomy = {
    Body: { Sun: 'Sun' },
    Observer: class Observer {},
    SearchRiseSet(body, observer, direction) {
      return { date: direction > 0 ? sunrise : sunset };
    },
    SearchHourAngle() {
      return { time: { date: new Date(start.getTime() + 12 * 3600000) }, hor: { altitude: 80 } };
    },
    Equator() { return { ra: 0, dec: -6, dist: 1 }; },
    Horizon(date) {
      const fraction = (date.getTime() - sunrise.getTime()) / (sunset.getTime() - sunrise.getTime());
      return { azimuth: 90 + fraction * 60, altitude: 35 };
    }
  };
  try {
    const events = SolarPosition.getDailyEvents('2026-12-29', jakarta);
    const result = SolarPosition.getQiblaShadow('2026-12-29', jakarta, events);
    assert.ok(result);
    assert.ok(Math.abs(result.shadowAzimuth - result.qiblaAzimuth) < 0.1);
    assert.ok(result.time > sunrise && result.time < sunset);
  } finally {
    delete globalThis.Astronomy;
  }
});

test('finds the two annual global Rashdul Qibla passages', () => {
  globalThis.Astronomy = {
    Body: { Sun: 'Sun' },
    Observer: class Observer {},
    Equator(body, date) {
      const yearStart = Date.UTC(date.getUTCFullYear(), 0, 1);
      const day = (date.getTime() - yearStart) / 86400000;
      const declination = 23.44 * Math.sin(2 * Math.PI * (day - 80) / 365.2422);
      return { dec: declination };
    },
    SearchHourAngle(body, observer, angle, start) {
      const date = new Date(start.getTime());
      date.setUTCHours(9, 20, 0, 0);
      if (date <= start) date.setUTCDate(date.getUTCDate() + 1);
      return { time: { date } };
    }
  };
  try {
    const events = SolarPosition.getRashdulQiblaEvents(2027);
    assert.equal(events.length, 2);
    assert.ok(events[0] < events[1]);
    assert.ok(events.every(date => date instanceof Date));
  } finally {
    delete globalThis.Astronomy;
  }
});

test('formats days-away values using the observer time zone', () => {
  const event = new Date('2027-01-01T17:30:00.000Z'); // 00:30 local in Jakarta on 2 Jan.
  assert.equal(SolarEventsUI.daysAwayInZone(event, '2027-01-01', 'Asia/Jakarta'), 1);
});

test('validates an impossible calendar date', () => {
  assert.throws(() => SolarPosition.localDateTimeToUtc('2027-02-30', '12:00', 'Asia/Jakarta'), /rentang/);
});

test('formats horizon directions and Indonesian time zone abbreviations', () => {
  assert.equal(SolarEventsUI.horizonDirection(111, 'rise'), 'Timur, 21° ke selatan');
  assert.equal(SolarEventsUI.horizonDirection(75, 'rise'), 'Timur, 15° ke utara');
  assert.equal(SolarEventsUI.horizonDirection(90, 'rise'), 'Timur tepat');
  assert.equal(SolarEventsUI.horizonDirection(249, 'set'), 'Barat, 21° ke selatan');
  assert.equal(SolarEventsUI.horizonDirection(285, 'set'), 'Barat, 15° ke utara');
  assert.equal(SolarEventsUI.horizonDirection(270, 'set'), 'Barat tepat');
  assert.equal(SolarEventsUI.zoneAbbr('Asia/Jakarta'), 'WIB');
  assert.equal(SolarEventsUI.zoneAbbr('Asia/Makassar'), 'WITA');
  assert.equal(SolarEventsUI.zoneAbbr('Asia/Jayapura'), 'WIT');
});

test('countdown rounds partial seconds consistently and clamps negative values', () => {
  assert.equal(SolarEventsUI.countdownSeconds(29_001), 30);
  assert.equal(SolarEventsUI.countdownSeconds(29_000), 29);
  assert.equal(SolarEventsUI.countdownSeconds(-500), 0);
});
