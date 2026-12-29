'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const SolarPosition = require('../src/solar/sun-position');

const location = {
  latitude: -6.1753,
  longitude: 106.8271,
  timeZone: 'Asia/Jakarta',
  elevation: 0
};

test('converts Jakarta local time to UTC without changing the wall-clock hour', () => {
  const utc = SolarPosition.localDateTimeToUtc('2026-12-29', '12:30', 'Asia/Jakarta');
  assert.equal(utc.toISOString(), '2026-12-29T05:30:00.000Z');
});

test('converts local date and time for Makassar UTC+8', () => {
  const utc = SolarPosition.localDateTimeToUtc('2026-12-29', '12:30', 'Asia/Makassar');
  assert.equal(utc.toISOString(), '2026-12-29T04:30:00.000Z');
});

test('formats local date and time from UTC', () => {
  const utc = new Date('2026-12-29T05:30:00.000Z');
  assert.equal(SolarPosition.getLocalDateString(utc, 'Asia/Jakarta'), '2026-12-29');
  assert.equal(SolarPosition.getLocalTimeString(utc, 'Asia/Jakarta'), '12:30');
  assert.match(SolarPosition.formatTime(utc, 'Asia/Jakarta'), /12[.:]30/);
});

test('normalizes compass angles into 0..360 range', () => {
  assert.equal(SolarPosition.normalizeDegrees(-10), 350);
  assert.equal(SolarPosition.normalizeDegrees(370), 10);
});

test('rejects invalid coordinates', () => {
  globalThis.Astronomy = {
    Observer: class Observer {}
  };
  assert.throws(
    () => SolarPosition.getSunPosition(new Date('2026-12-29T05:30:00Z'), {
      latitude: 120,
      longitude: 106,
      timeZone: 'Asia/Jakarta'
    }),
    /rentang Bumi/
  );
  delete globalThis.Astronomy;
});

test('rejects invalid selected dates', () => {
  assert.throws(
    () => SolarPosition.localDateTimeToUtc('2027-13-01', '12:30', 'Asia/Jakarta'),
    /rentang/
  );
  assert.throws(
    () => SolarPosition.localDateTimeToUtc('2027-02-29', '12:30', 'Asia/Jakarta'),
    /rentang/
  );
});

test('calculates horizontal sun coordinates through Astronomy Engine API', () => {
  globalThis.Astronomy = {
    Body: { Sun: 'Sun' },
    Observer: class Observer {
      constructor(latitude, longitude, elevation) {
        this.latitude = latitude;
        this.longitude = longitude;
        this.elevation = elevation;
      }
    },
    Equator(body, date, observer, ofdate, aberration) {
      assert.equal(body, 'Sun');
      assert.equal(ofdate, true);
      assert.equal(aberration, true);
      return { ra: 18, dec: -23.4, dist: 0.983 };
    },
    Horizon(date, observer, ra, dec, refraction) {
      assert.equal(ra, 18);
      assert.equal(dec, -23.4);
      assert.equal(refraction, 'normal');
      return { azimuth: 275.25, altitude: 12.5 };
    }
  };

  const result = SolarPosition.getSunPosition(new Date('2026-12-29T05:30:00Z'), location);
  assert.equal(result.azimuth, 275.25);
  assert.equal(result.altitude, 12.5);
  assert.equal(result.declination, -23.4);
  delete globalThis.Astronomy;
});


test('computes rise, transit, set and daylight duration from the astronomy engine', () => {
  const sunrise = new Date('2026-12-29T23:00:00.000Z');
  const sunset = new Date('2026-12-30T11:00:00.000Z');
  const transit = new Date('2026-12-30T05:00:00.000Z');
  globalThis.Astronomy = {
    Body: { Sun: 'Sun' },
    Observer: class Observer {},
    SearchRiseSet(body, observer, direction) {
      assert.equal(body, 'Sun');
      return { date: direction > 0 ? sunrise : sunset };
    },
    SearchHourAngle() {
      return { time: { date: transit }, hor: { altitude: 82.4 } };
    },
    Equator() { return { ra: 18, dec: -23.4, dist: 0.983 }; },
    Horizon() { return { azimuth: 120, altitude: -0.8 }; }
  };

  const events = SolarPosition.getDailyEvents('2026-12-30', location);
  assert.equal(events.sunrise.toISOString(), sunrise.toISOString());
  assert.equal(events.transit.toISOString(), transit.toISOString());
  assert.equal(events.sunset.toISOString(), sunset.toISOString());
  assert.equal(events.solarNoonAltitude, 82.4);
  assert.equal(events.dayLengthMinutes, 720);
  delete globalThis.Astronomy;
});
