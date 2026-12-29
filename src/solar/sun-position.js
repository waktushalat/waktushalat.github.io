/*
 * Waktu Sholat — Solar Position adapter
 * Astronomy Engine (MIT), browser bundle served locally from /vendor.
 * The existing prayer-time engine in ../hisab.js is intentionally untouched.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.SolarPosition = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const DAY_MS = 86400000;
  const KAABA = Object.freeze({ latitude: 21.422487, longitude: 39.826206 });

  function astronomy() {
    const api = typeof globalThis !== 'undefined' ? globalThis.Astronomy : undefined;
    if (!api) throw new Error('Astronomy Engine belum dimuat. Jalankan npm run prepare:astronomy.');
    return api;
  }

  function validateLocation(location) {
    if (!location || !Number.isFinite(Number(location.latitude)) || !Number.isFinite(Number(location.longitude))) {
      throw new TypeError('Koordinat lokasi tidak valid.');
    }
    const latitude = Number(location.latitude);
    const longitude = Number(location.longitude);
    if (latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) {
      throw new RangeError('Koordinat berada di luar rentang Bumi.');
    }
    return {
      latitude,
      longitude,
      elevation: Number.isFinite(Number(location.elevation)) ? Number(location.elevation) : 0,
      timeZone: location.timeZone || 'Asia/Jakarta'
    };
  }

  function getObserver(location) {
    const loc = validateLocation(location);
    const Astronomy = astronomy();
    return new Astronomy.Observer(loc.latitude, loc.longitude, loc.elevation);
  }

  function getSunPosition(date, location) {
    if (!(date instanceof Date) || Number.isNaN(date.getTime())) throw new TypeError('Waktu observasi tidak valid.');
    const Astronomy = astronomy();
    const observer = getObserver(location);
    const equatorial = Astronomy.Equator(Astronomy.Body.Sun, date, observer, true, true);
    const horizontal = Astronomy.Horizon(date, observer, equatorial.ra, equatorial.dec, 'normal');
    return Object.freeze({
      azimuth: normalizeDegrees(horizontal.azimuth),
      altitude: horizontal.altitude,
      rightAscension: equatorial.ra,
      declination: equatorial.dec,
      distanceAU: equatorial.dist,
      date: new Date(date.getTime())
    });
  }

  function getDailyEvents(dateString, location) {
    const Astronomy = astronomy();
    const loc = validateLocation(location);
    const observer = getObserver(loc);
    const start = localDateTimeToUtc(dateString, '00:00', loc.timeZone);
    const sunrise = Astronomy.SearchRiseSet(Astronomy.Body.Sun, observer, +1, start, 1.2);
    const sunset = Astronomy.SearchRiseSet(Astronomy.Body.Sun, observer, -1, start, 1.2);
    const transit = Astronomy.SearchHourAngle(Astronomy.Body.Sun, observer, 0, new Date(start.getTime() - 1000), +1);
    const sunriseDate = sunrise?.date ? new Date(sunrise.date.getTime()) : null;
    const sunsetDate = sunset?.date ? new Date(sunset.date.getTime()) : null;
    const transitDate = transit?.time?.date ? new Date(transit.time.date.getTime()) : null;
    const sunrisePosition = sunriseDate ? getSunPosition(sunriseDate, loc) : null;
    const sunsetPosition = sunsetDate ? getSunPosition(sunsetDate, loc) : null;
    const dayLengthMinutes = sunriseDate && sunsetDate && sunsetDate > sunriseDate
      ? Math.round((sunsetDate - sunriseDate) / 60000) : null;

    return Object.freeze({
      sunrise: sunriseDate,
      transit: transitDate,
      sunset: sunsetDate,
      sunriseAzimuth: sunrisePosition?.azimuth ?? null,
      sunsetAzimuth: sunsetPosition?.azimuth ?? null,
      solarNoonAltitude: transit?.hor?.altitude ?? null,
      dayLengthMinutes
    });
  }

  function getSunPath(dateString, location, events, stepMinutes = 5) {
    const loc = validateLocation(location);
    const step = Number.isFinite(stepMinutes) && stepMinutes >= 1 ? stepMinutes : 5;
    let start = events?.sunrise;
    let end = events?.sunset;
    if (!(start instanceof Date) || !(end instanceof Date) || end <= start) {
      start = localDateTimeToUtc(dateString, '00:00', loc.timeZone);
      end = localDateTimeToUtc(addDays(dateString, 1), '00:00', loc.timeZone);
    }
    const points = [];
    const stepMs = step * 60000;
    for (let time = start.getTime(); time <= end.getTime(); time += stepMs) {
      const instant = new Date(time);
      const position = getSunPosition(instant, loc);
      if (position.altitude >= -1.5) points.push({ time: instant, azimuth: position.azimuth, altitude: position.altitude });
    }
    if (!points.length || points[points.length - 1].time.getTime() !== end.getTime()) {
      const position = getSunPosition(end, loc);
      if (position.altitude >= -1.5) points.push({ time: new Date(end), azimuth: position.azimuth, altitude: position.altitude });
    }
    return points;
  }

  function qiblaBearing(location) {
    const loc = validateLocation(location);
    const toRad = Math.PI / 180;
    const lat1 = loc.latitude * toRad;
    const lat2 = KAABA.latitude * toRad;
    const deltaLon = (KAABA.longitude - loc.longitude) * toRad;
    const y = Math.sin(deltaLon) * Math.cos(lat2);
    const x = Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(deltaLon);
    return normalizeDegrees(Math.atan2(y, x) / toRad);
  }

  function getQiblaShadow(dateString, location, events) {
    const loc = validateLocation(location);
    const day = events || getDailyEvents(dateString, loc);
    if (!(day.sunrise instanceof Date) || !(day.sunset instanceof Date) || day.sunset <= day.sunrise) return null;
    const qibla = qiblaBearing(loc);
    // For a shadow that points toward the Kaaba, sunlight must arrive from the opposite azimuth.
    const targetSunAzimuth = normalizeDegrees(qibla + 180);
    const start = day.sunrise.getTime();
    const finish = day.sunset.getTime();
    const step = 4 * 60000;
    const deltaAt = time => signedAngle(getSunPosition(new Date(time), loc).azimuth, targetSunAzimuth);
    let previousTime = start;
    let previousDelta = deltaAt(previousTime);

    for (let time = Math.min(start + step, finish); time <= finish; time += step) {
      const currentDelta = deltaAt(time);
      if (previousDelta === 0 || previousDelta * currentDelta <= 0) {
        const span = Math.abs(previousDelta - currentDelta);
        if (span < 90) {
          let lo = previousTime;
          let hi = time;
          let loDelta = previousDelta;
          for (let i = 0; i < 24; i += 1) {
            const mid = Math.floor((lo + hi) / 2);
            const midDelta = deltaAt(mid);
            if (Math.abs(midDelta) < 0.00001) { lo = hi = mid; break; }
            if (loDelta * midDelta <= 0) hi = mid;
            else { lo = mid; loDelta = midDelta; }
          }
          const instant = new Date(Math.round((lo + hi) / 2 / 60000) * 60000);
          const position = getSunPosition(instant, loc);
          if (position.altitude > 0) {
            return Object.freeze({
              time: instant,
              qiblaAzimuth: qibla,
              sunAzimuth: position.azimuth,
              shadowAzimuth: normalizeDegrees(position.azimuth + 180),
              altitude: position.altitude
            });
          }
        }
      }
      previousTime = time;
      previousDelta = currentDelta;
      if (time === finish) break;
    }
    return null;
  }

  function getUpcomingSpecialDays(startDate, location, limit = 8) {
    const Astronomy = astronomy();
    const loc = validateLocation(location);
    const now = startDate instanceof Date ? startDate : new Date();
    const localYear = Number(getDateTimeParts(now, loc.timeZone).year);
    const events = [];
    const seasons = [
      ['mar_equinox', 'Ekuinoks Maret', 'Matahari melintasi ekuator langit dari selatan ke utara.'],
      ['jun_solstice', 'Solstis Juni', 'Matahari mencapai deklinasi paling utara.'],
      ['sep_equinox', 'Ekuinoks September', 'Matahari melintasi ekuator langit dari utara ke selatan.'],
      ['dec_solstice', 'Solstis Desember', 'Matahari mencapai deklinasi paling selatan.']
    ];
    for (const year of [localYear, localYear + 1]) {
      const result = Astronomy.Seasons(year);
      for (const [key, title, description] of seasons) {
        const instant = result[key]?.date ? new Date(result[key].date.getTime()) : null;
        if (instant && instant > now) events.push({ type: 'season', title, description, time: instant });
      }
    }

    if (Math.abs(loc.latitude) <= 23.45) {
      for (const instant of findZenithPassages(now, loc)) {
        if (instant > now) events.push({
          type: 'zenith', title: 'Hari Tanpa Bayangan',
          description: 'Saat Matahari melintas dekat zenit; benda tegak memiliki bayangan sangat pendek.',
          time: instant
        });
      }
    }

    // Global Rashdul Qibla: the Sun transits the Kaaba's zenith twice each year.
    for (const year of [localYear, localYear + 1]) {
      for (const instant of getRashdulQiblaEvents(year)) {
        if (instant > now) events.push({
          type: 'rashdul', title: 'Rashdul Kiblat',
          description: 'Matahari berada di atas Kaaba; bayangan benda tegak dapat digunakan untuk memeriksa arah kiblat.',
          time: instant
        });
      }
    }

    return events.sort((a, b) => a.time - b.time).slice(0, Math.max(1, limit));
  }

  const rashdulCache = new Map();

  function getRashdulQiblaEvents(year) {
    if (rashdulCache.has(year)) return rashdulCache.get(year).map(date => new Date(date));
    const Astronomy = astronomy();
    const observer = new Astronomy.Observer(KAABA.latitude, KAABA.longitude, 0);
    const targetDeclination = KAABA.latitude;
    const yearStart = Date.UTC(year, 0, 1, 0, 0, 0);
    const daysInYear = (Date.UTC(year + 1, 0, 1) - yearStart) / DAY_MS;

    function sampleDay(day) {
      const midnight = new Date(yearStart + day * DAY_MS - 1000);
      const transit = Astronomy.SearchHourAngle(Astronomy.Body.Sun, observer, 0, midnight, +1);
      const instant = transit?.time?.date ? new Date(transit.time.date.getTime()) : null;
      if (!instant) return null;
      const eq = Astronomy.Equator(Astronomy.Body.Sun, instant, observer, true, true);
      return { day, time: instant, diff: eq.dec - targetDeclination };
    }

    const samples = [];
    for (let day = 0; day <= daysInYear; day += 5) {
      const sample = sampleDay(Math.min(day, daysInYear));
      if (sample) samples.push(sample);
    }
    if (samples.length && samples[samples.length - 1].day !== daysInYear) {
      const last = sampleDay(daysInYear);
      if (last) samples.push(last);
    }

    const events = [];
    for (let index = 1; index < samples.length; index += 1) {
      let a = samples[index - 1];
      let b = samples[index];
      if (a.diff === 0) {
        events.push(new Date(a.time));
        continue;
      }
      if (a.diff * b.diff > 0) continue;
      while (b.day - a.day > 1) {
        const midDay = Math.floor((a.day + b.day) / 2);
        const mid = sampleDay(midDay);
        if (!mid) break;
        if (a.diff * mid.diff <= 0) b = mid;
        else a = mid;
      }
      const fraction = a.diff / (a.diff - b.diff);
      const instant = new Date(a.time.getTime() + fraction * (b.time.getTime() - a.time.getTime()));
      if (!events.some(item => Math.abs(item - instant) < 12 * 3600000)) events.push(instant);
    }
    const result = events.sort((a, b) => a - b).slice(0, 2);
    rashdulCache.set(year, result.map(date => new Date(date)));
    return result;
  }

  function findZenithPassages(startDate, location) {
    const loc = validateLocation(location);
    const latitude = loc.latitude;
    if (Math.abs(latitude) > 23.45) return [];
    const startString = getLocalDateString(startDate, loc.timeZone);
    const samples = [];
    for (let offset = 0; offset <= 400; offset += 4) {
      const dateString = addDays(startString, offset);
      const noon = localDateTimeToUtc(dateString, '12:00', loc.timeZone);
      const dec = getSunPosition(noon, loc).declination;
      samples.push({ dateString, offset, difference: dec - latitude });
    }
    const results = [];
    for (let index = 1; index < samples.length; index += 1) {
      const a = samples[index - 1];
      const b = samples[index];
      if (a.difference === 0 || a.difference * b.difference < 0) {
        let lo = a.offset;
        let hi = b.offset;
        let loDifference = a.difference;
        for (let i = 0; i < 12; i += 1) {
          const mid = Math.floor((lo + hi) / 2);
          const dateString = addDays(startString, mid);
          const noon = localDateTimeToUtc(dateString, '12:00', loc.timeZone);
          const difference = getSunPosition(noon, loc).declination - latitude;
          if (loDifference * difference <= 0) hi = mid;
          else { lo = mid; loDifference = difference; }
          if (hi - lo <= 1) break;
        }
        const dateString = addDays(startString, Math.round((lo + hi) / 2));
        const day = getDailyEvents(dateString, loc);
        if (day.transit) results.push(day.transit);
      }
    }
    return results;
  }

  function localDateTimeToUtc(dateString, timeString, timeZone) {
    const dateMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dateString || ''));
    const timeMatch = /^(\d{2}):(\d{2})$/.exec(String(timeString || ''));
    if (!dateMatch || !timeMatch) throw new TypeError('Tanggal atau jam tidak valid.');
    const [, year, month, day] = dateMatch.map(Number);
    const [, hour, minute] = timeMatch.map(Number);
    const check = new Date(Date.UTC(year, month - 1, day));
    if (month < 1 || month > 12 || day < 1 || day > 31 || check.getUTCMonth() !== month - 1 ||
        check.getUTCDate() !== day || hour > 23 || minute > 59) {
      throw new RangeError('Tanggal atau jam berada di luar rentang.');
    }
    const zone = timeZone || 'Asia/Jakarta';
    const desiredUtc = Date.UTC(year, month - 1, day, hour, minute, 0);
    let guess = desiredUtc;
    for (let i = 0; i < 5; i += 1) {
      const parts = getDateTimeParts(new Date(guess), zone);
      const representedUtc = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second);
      const correction = desiredUtc - representedUtc;
      guess += correction;
      if (correction === 0) break;
    }
    return new Date(guess);
  }

  function getDateTimeParts(date, timeZone) {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: timeZone || 'Asia/Jakarta', year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23'
    }).formatToParts(date);
    const values = Object.create(null);
    for (const part of parts) if (part.type !== 'literal') values[part.type] = Number(part.value);
    return values;
  }

  function getLocalDateString(date, timeZone) {
    const parts = getDateTimeParts(date, timeZone || 'Asia/Jakarta');
    return [parts.year, String(parts.month).padStart(2, '0'), String(parts.day).padStart(2, '0')].join('-');
  }

  function getLocalTimeString(date, timeZone) {
    const parts = getDateTimeParts(date, timeZone || 'Asia/Jakarta');
    return `${String(parts.hour).padStart(2, '0')}:${String(parts.minute).padStart(2, '0')}`;
  }

  function formatTime(date, timeZone) {
    if (!date) return '—';
    return new Intl.DateTimeFormat('id-ID', { timeZone: timeZone || 'Asia/Jakarta', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(date);
  }

  function formatDate(date, timeZone) {
    if (!date) return '—';
    return new Intl.DateTimeFormat('id-ID', { timeZone: timeZone || 'Asia/Jakarta', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(date);
  }

  function addDays(dateString, amount) {
    const [year, month, day] = dateString.split('-').map(Number);
    const next = new Date(Date.UTC(year, month - 1, day + amount));
    return [next.getUTCFullYear(), String(next.getUTCMonth() + 1).padStart(2, '0'), String(next.getUTCDate()).padStart(2, '0')].join('-');
  }

  function normalizeDegrees(value) { return ((value % 360) + 360) % 360; }
  function signedAngle(value, target) { return ((value - target + 540) % 360) - 180; }

  return Object.freeze({
    getSunPosition, getDailyEvents, getSunPath, qiblaBearing, getQiblaShadow,
    getUpcomingSpecialDays, getRashdulQiblaEvents, localDateTimeToUtc, getLocalDateString,
    getLocalTimeString, formatTime, formatDate, normalizeDegrees, addDays
  });
});
