/* Small presentation helpers for solar events. */
(function (root) {
  'use strict';
  const api = {
    compassName(azimuth) {
      const names = ['Utara', 'Timur Laut', 'Timur', 'Tenggara', 'Selatan', 'Barat Daya', 'Barat', 'Barat Laut'];
      return names[Math.round((((azimuth % 360) + 360) % 360) / 45) % 8];
    },
    horizonDirection(azimuth, kind) {
      if (!Number.isFinite(azimuth)) return '—';
      const az = ((azimuth % 360) + 360) % 360;
      if (kind === 'rise') {
        const diff = az - 90;
        const deg = Math.round(Math.abs(diff));
        if (deg === 0) return 'Timur tepat';
        return `Timur, ${deg}° ke ${diff > 0 ? 'selatan' : 'utara'}`;
      }
      const diff = az - 270;
      const deg = Math.round(Math.abs(diff));
      if (deg === 0) return 'Barat tepat';
      return `Barat, ${deg}° ke ${diff < 0 ? 'selatan' : 'utara'}`;
    },
    zoneAbbr(timeZone) {
      const map = {
        'Asia/Jakarta': 'WIB', 'Asia/Pontianak': 'WIB',
        'Asia/Makassar': 'WITA', 'Asia/Ujung_Pandang': 'WITA',
        'Asia/Jayapura': 'WIT'
      };
      return map[timeZone] || timeZone || 'WIB';
    },
    duration(minutes) {
      if (!Number.isFinite(minutes)) return '—';
      return `${Math.floor(minutes / 60)} jam ${minutes % 60} menit`;
    },
    countdownSeconds(remainingMillis) {
      if (!Number.isFinite(remainingMillis)) return 0;
      return Math.max(0, Math.ceil(remainingMillis / 1000));
    },
    degrees(value) {
      if (!Number.isFinite(value)) return '—';
      return `${value < 0 ? '−' : ''}${Math.abs(value).toFixed(1)}°`;
    },
    daysAway(date, from) {
      const a = Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
      const b = Date.UTC(from.getUTCFullYear(), from.getUTCMonth(), from.getUTCDate());
      return Math.round((a - b) / 86400000);
    },
    daysAwayInZone(date, fromDateString, zone) {
      const from = /^([0-9]{4})-([0-9]{2})-([0-9]{2})$/.exec(fromDateString || '');
      if (!from) return 0;
      const parts = new Intl.DateTimeFormat('en-GB', {
        timeZone: zone || 'Asia/Jakarta', year: 'numeric', month: '2-digit', day: '2-digit'
      }).formatToParts(date);
      const values = Object.create(null);
      for (const part of parts) if (part.type !== 'literal') values[part.type] = part.value;
      const to = [values.year, values.month, values.day];
      if (to.some(value => !value)) return 0;
      const a = Date.UTC(Number(to[0]), Number(to[1]) - 1, Number(to[2]));
      const b = Date.UTC(Number(from[1]), Number(from[2]) - 1, Number(from[3]));
      return Math.round((a - b) / 86400000);
    }
  };
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.SolarEventsUI = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
