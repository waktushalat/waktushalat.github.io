(function () {
  'use strict';

  const $ = id => document.getElementById(id);
  const SVG_NS = 'http://www.w3.org/2000/svg';
  const citySelect = $('solar-city');
  const dateInput = $('solar-date');
  const timeSlider = $('solar-time');
  const dome = $('solar-dome');
  const marker = $('sun-marker');
  const sunDisc = $('sun-disc');
  const sunRay = $('sun-ray');
  const pathNode = $('sun-path');
  const pathFarNode = $('sun-path-far');
  const pathUnderGroup = $('sun-path-under');
  const hourMarksGroup = $('sun-hour-marks');
  const shadowGroup = $('person-shadow');
  const sunCard = $('sun-card');
  const liveButton = $('solar-live');
  const CITIES = window.KOTA || {};

  // 3D dome geometry matching gerhana.id/posisi-matahari (viewBox 340x311)
  const CX = 170;
  const CY = 188;
  const R = 148;
  const PITCH = 26 * Math.PI / 180;
  const SIN_P = Math.sin(PITCH);
  const COS_P = Math.cos(PITCH);
  const COMPASS = [
    { id: 'compass-n', azimuth: 0 },
    { id: 'compass-e', azimuth: 90 },
    { id: 'compass-s', azimuth: 180 },
    { id: 'compass-w', azimuth: 270 }
  ];

  let location = null;
  let locationLabel = 'Jakarta';
  let locationDescription = 'Koordinat pusat Jakarta digunakan sebagai titik pengamatan.';
  let live = true;
  let ticker = null;
  let cachedDayKey = '';
  let cachedEvents = null;
  let cachedPath = [];
  let cachedFullDay = [];
  let cachedQibla = null;
  let viewRotation = 0;
  let dragMode = null;
  let lastPointer = null;
  let lastPrayerKey = '';
  let widgetPlugin = null;
  const isNative = !!window.Capacitor?.isNativePlatform?.();
  const WAJIB = ['Subuh', 'Dzuhur', 'Ashar', 'Maghrib', 'Isya'];
  const GPS_STORAGE_KEY = 'gpsLocation';

  function saveGpsLocation(coords) {
    try {
      localStorage.setItem(GPS_STORAGE_KEY, JSON.stringify(coords));
    } catch (_) {}
  }

  function loadGpsLocation() {
    try {
      const saved = JSON.parse(localStorage.getItem(GPS_STORAGE_KEY) || 'null');
      if (saved && Number.isFinite(saved.latitude) && Number.isFinite(saved.longitude)) return saved;
    } catch (_) {}
    return null;
  }

  function clearGpsLocation() {
    try { localStorage.removeItem(GPS_STORAGE_KEY); } catch (_) {}
  }

  function tzOffsetHours() {
    if (CITIES[locationLabel] && Number.isFinite(CITIES[locationLabel][3])) return CITIES[locationLabel][3];
    if (!location?.timeZone) return Math.round(-new Date().getTimezoneOffset() / 60);
    const now = new Date();
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: location.timeZone,
      year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', second: '2-digit',
      hourCycle: 'h23'
    }).formatToParts(now);
    const values = Object.create(null);
    for (const part of parts) if (part.type !== 'literal') values[part.type] = Number(part.value);
    const representedUtc = Date.UTC(values.year, values.month - 1, values.day, values.hour, values.minute, values.second);
    return Math.round((representedUtc - Math.floor(now.getTime() / 1000) * 1000) / 36e5);
  }

  function renderPrayerSchedule() {
    const grid = $('prayer-grid');
    if (!grid || typeof window.hitung !== 'function' || !location || !dateInput.value) return;
    const [y, m, d] = dateInput.value.split('-').map(Number);
    const offset = tzOffsetHours();
    const schedule = window.hitung(y, m, d, location.latitude, location.longitude, offset);

    const todayStr = SolarPosition.getLocalDateString(new Date(), zone());
    const isToday = dateInput.value === todayStr;
    if (!isToday) {
      if ($('judul')) $('judul').textContent = `Jadwal sholat · ${locationLabel}`;
      if ($('sisa')) $('sisa').textContent = '--:--:--';
    }

    const nowUtc = new Date();
    const nowLocal = new Date(nowUtc.getTime() + offset * 36e5);
    const secNow = (
      nowLocal.getUTCHours() * 3600 +
      nowLocal.getUTCMinutes() * 60 +
      nowLocal.getUTCSeconds() +
      nowLocal.getUTCMilliseconds() / 1000
    );
    const toSec = t => Number(t.slice(0, 2)) * 3600 + Number(t.slice(3)) * 60;

    const [ty, tm, td] = todayStr.split('-').map(Number);
    const today = window.hitung(ty, tm, td, location.latitude, location.longitude, offset);
    let nextPrayer = null;
    if (isToday) {
      nextPrayer = WAJIB.find(w => toSec(today[w]) > secNow) || null;
      let rem = nextPrayer
        ? Math.ceil(toSec(today[nextPrayer]) - secNow)
        : Math.ceil(86400 - secNow);
      let nextTime = nextPrayer && today[nextPrayer];
      if (!nextPrayer) {
        const nextDay = new Date(Date.UTC(ty, tm - 1, td + 1));
        const nextSched = window.hitung(
          nextDay.getUTCFullYear(), nextDay.getUTCMonth() + 1, nextDay.getUTCDate(),
          location.latitude, location.longitude, offset
        );
        rem += toSec(nextSched.Subuh);
        nextPrayer = 'Subuh';
        nextTime = nextSched.Subuh;
      }
      if ($('judul')) $('judul').textContent = `Menuju ${nextPrayer} (${nextTime}) · ${locationLabel}`;
      if ($('sisa')) $('sisa').textContent = [rem / 3600, rem % 3600 / 60, rem % 60]
        .map(v => String(Math.floor(v)).padStart(2, '0')).join(':');
    }
    if ($('hero-city')) $('hero-city').textContent = locationLabel;

    const key = [dateInput.value, location.latitude, location.longitude, offset, nextPrayer || ''].join('|');
    if (key === lastPrayerKey) return;
    lastPrayerKey = key;

    if (typeof window.hijriah === 'function') {
      try {
        const hDate = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
        $('prayer-hijriah').textContent = window.hijriah(hDate).label;
      } catch (_) {
        $('prayer-hijriah').textContent = '';
      }
    }

    grid.innerHTML = Object.entries(schedule).map(([name, time]) => {
      const cls = isToday && name === nextPrayer ? 'prayer-item is-next' : 'prayer-item';
      return `<div class="${cls}"><span>${escapeHtml(name)}</span><b>${escapeHtml(time)}</b></div>`;
    }).join('');
  }

  function syncAndroidState() {
    if (!isNative || !location || !CITIES[locationLabel]) return;
    try {
      widgetPlugin ||= window.Capacitor.registerPlugin('Widget');
      if (CITIES[locationLabel]) widgetPlugin.setCity({ city: locationLabel }).catch(() => {});
    } catch (_) {}
    let aktif = false;
    try { aktif = localStorage.notif === '1'; } catch (_) {}
    if (aktif && window.waktuSholatNotifications && typeof window.hitung === 'function') {
      let options = { enabled: WAJIB, beforeMinutes: 0 };
      try {
        const saved = JSON.parse(localStorage.notifOptions || 'null');
        if (saved) options = saved;
      } catch (_) {}
      window.waktuSholatNotifications.activate(
        window.hitung,
        { name: locationLabel, lat: location.latitude, lon: location.longitude, offset: tzOffsetHours() },
        true,
        options
      ).catch(() => {});
    }
  }

  function zone() { return location?.timeZone || 'Asia/Jakarta'; }
  function zoneLabel() { return SolarEventsUI.zoneAbbr(zone()); }

  function svgEl(tag, attrs) {
    const el = document.createElementNS(SVG_NS, tag);
    if (attrs) for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
    return el;
  }

  function nowParts() {
    const now = new Date();
    return {
      date: SolarPosition.getLocalDateString(now, zone()),
      time: SolarPosition.getLocalTimeString(now, zone())
    };
  }

  function selectedTimeString() {
    const minutes = Number(timeSlider.value);
    return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
  }

  function syncTimeReadout() {
    const time = selectedTimeString();
    const minutes = Number(timeSlider.value);
    $('solar-time-readout').textContent = `${time} ${zoneLabel()}`;
    timeSlider.setAttribute('aria-valuetext', `${time} ${zoneLabel()}`);
    marker.setAttribute('aria-valuenow', String(minutes));
    $('solar-thumb').style.left = `${(minutes / 1439) * 100}%`;
  }

  function setTimeString(time) {
    const [hour, minute] = time.split(':').map(Number);
    timeSlider.value = String(hour * 60 + minute);
    syncTimeReadout();
  }

  function setTimeFromInstant(instant) {
    setTimeString(SolarPosition.getLocalTimeString(instant, zone()));
  }

  function populateCities() {
    for (const name of Object.keys(CITIES).sort((a, b) => a.localeCompare(b, 'id'))) {
      const option = document.createElement('option');
      option.value = name;
      option.textContent = name;
      citySelect.append(option);
    }
    const gpsOption = document.createElement('option');
    gpsOption.value = '__gps__';
    gpsOption.textContent = 'Lokasi GPS perangkat';
    citySelect.append(gpsOption);

    const savedGps = loadGpsLocation();
    if (savedGps) {
      location = {
        latitude: savedGps.latitude,
        longitude: savedGps.longitude,
        elevation: Number.isFinite(savedGps.elevation) ? savedGps.elevation : 0,
        timeZone: savedGps.timeZone || Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Jakarta'
      };
      locationLabel = 'Lokasi perangkat';
      locationDescription = 'Menggunakan koordinat GPS perangkat yang tersimpan; zona waktu mengikuti pengaturan perangkat.';
      citySelect.value = '__gps__';
      if (dateInput.value) setClockToNow();
      cachedDayKey = '';
      refreshDay();
      renderLocation();
      renderUpcomingEvents();
      renderPrayerSchedule();
      syncAndroidState();
      return;
    }

    let saved = 'Jakarta';
    try {
      const value = localStorage.getItem('kota');
      if (CITIES[value]) saved = value;
    } catch (_) { /* Storage can be unavailable in private mode. */ }
    if (!CITIES[saved]) saved = Object.keys(CITIES)[0] || 'Jakarta';
    citySelect.value = saved;
    chooseCity(saved, false);
  }

  function chooseCity(name, resetClock) {
    if (name === '__gps__') {
      const savedGps = loadGpsLocation();
      if (!savedGps) return;
      location = {
        latitude: savedGps.latitude,
        longitude: savedGps.longitude,
        elevation: Number.isFinite(savedGps.elevation) ? savedGps.elevation : 0,
        timeZone: savedGps.timeZone || Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Jakarta'
      };
      locationLabel = 'Lokasi perangkat';
      locationDescription = 'Menggunakan koordinat GPS perangkat yang tersimpan; zona waktu mengikuti pengaturan perangkat.';
      citySelect.value = '__gps__';
      if (resetClock) setClockToNow();
      cachedDayKey = '';
      refreshDay();
      renderLocation();
      renderUpcomingEvents();
      renderPrayerSchedule();
      syncAndroidState();
      return;
    }
    clearGpsLocation();
    const data = CITIES[name];
    if (!data) return;
    location = { latitude: data[0], longitude: data[1], timeZone: data[2] || 'Asia/Jakarta', elevation: 0 };
    locationLabel = name;
    locationDescription = `Koordinat pusat ${name} digunakan sebagai titik pengamatan.`;
    citySelect.value = name;
    try { localStorage.setItem('kota', name); } catch (_) { /* Ignore storage errors. */ }
    if (resetClock) setClockToNow();
    cachedDayKey = '';
    refreshDay();
    renderLocation();
    renderUpcomingEvents();
    renderPrayerSchedule();
    syncAndroidState();
  }

  function setClockToNow() {
    const now = nowParts();
    dateInput.value = now.date;
    setTimeString(now.time);
  }

  function selectedInstant() {
    return SolarPosition.localDateTimeToUtc(dateInput.value, selectedTimeString(), zone());
  }

  function dayKey() {
    if (!location || !dateInput.value) return '';
    return [dateInput.value, location.latitude, location.longitude, zone()].join('|');
  }

  function buildFullDaySamples(dateString, loc) {
    const start = SolarPosition.localDateTimeToUtc(dateString, '00:00', loc.timeZone).getTime();
    const samples = [];
    for (let m = 0; m <= 1440; m += 15) {
      const t = new Date(start + m * 60000);
      const pos = SolarPosition.getSunPosition(t, loc);
      samples.push({ minute: m, time: t, azimuth: pos.azimuth, altitude: pos.altitude });
    }
    return samples;
  }

  function refreshDay() {
    if (!location || !dateInput.value) return;
    const key = dayKey();
    if (key !== cachedDayKey) {
      cachedDayKey = key;
      try {
        cachedEvents = SolarPosition.getDailyEvents(dateInput.value, location);
        cachedPath = SolarPosition.getSunPath(dateInput.value, location, cachedEvents, 5);
        cachedFullDay = buildFullDaySamples(dateInput.value, location);
        cachedQibla = SolarPosition.getQiblaShadow(dateInput.value, location, cachedEvents);
        renderDailyEvents();
        renderTimeBandGradient();
        renderSunPath();
        renderQibla();
      } catch (error) {
        cachedEvents = null;
        cachedPath = [];
        cachedFullDay = [];
        cachedQibla = null;
        $('solar-status').textContent = `Perhitungan tanggal gagal: ${error.message}`;
        renderDailyEvents();
        renderSunPath();
        renderQibla();
      }
    }
    updatePosition();
    renderDomeOrientation();
    renderPrayerSchedule();
  }

  // Sky color palette interpolation by solar altitude (gerhana.id style)
  function lerp(a, b, t) { return a + (b - a) * t; }
  function lerpRgb(c1, c2, t) {
    return `rgb(${Math.round(lerp(c1[0], c2[0], t))} ${Math.round(lerp(c1[1], c2[1], t))} ${Math.round(lerp(c1[2], c2[2], t))})`;
  }

  function skyColors(altitude) {
    const stops = [
      { alt: -18, z: [11, 17, 40], h: [20, 28, 64], light: true },
      { alt: -6,  z: [18, 28, 66], h: [62, 54, 102], light: true },
      { alt: -1,  z: [36, 58, 114], h: [214, 126, 78], light: true },
      { alt: 5,   z: [72, 128, 198], h: [232, 178, 126], light: true },
      { alt: 16,  z: [108, 168, 232], h: [188, 218, 246], light: false },
      { alt: 45,  z: [134, 190, 244], h: [208, 230, 250], light: false },
      { alt: 90,  z: [122, 182, 242], h: [202, 226, 248], light: false }
    ];
    if (altitude <= stops[0].alt) return { z: `rgb(${stops[0].z.join(' ')})`, h: `rgb(${stops[0].h.join(' ')})`, light: true };
    for (let i = 1; i < stops.length; i += 1) {
      if (altitude <= stops[i].alt) {
        const prev = stops[i - 1];
        const curr = stops[i];
        const t = (altitude - prev.alt) / (curr.alt - prev.alt);
        return {
          z: lerpRgb(prev.z, curr.z, t),
          h: lerpRgb(prev.h, curr.h, t),
          light: altitude < 10
        };
      }
    }
    const last = stops[stops.length - 1];
    return { z: `rgb(${last.z.join(' ')})`, h: `rgb(${last.h.join(' ')})`, light: false };
  }

  function renderTimeBandGradient() {
    const track = $('solar-track');
    if (!cachedFullDay.length) return;
    const parts = cachedFullDay.map(s => {
      const pct = ((s.minute / 1440) * 100).toFixed(2);
      const col = skyColors(s.altitude).h;
      return `${col} ${pct}%`;
    });
    track.style.background = `linear-gradient(90deg, ${parts.join(', ')})`;
  }

  function updateSkyTheme(altitude) {
    const colors = skyColors(altitude);
    sunCard.style.setProperty('--sky-zenith', colors.z);
    sunCard.style.setProperty('--sky-horizon', colors.h);
    if (colors.light) {
      sunCard.setAttribute('data-ink', 'light');
      sunCard.style.setProperty('--sky-ink', '#ffffff');
    } else {
      sunCard.removeAttribute('data-ink');
      sunCard.style.setProperty('--sky-ink', '#0f172a');
    }
    const isDown = altitude < 0;
    $('solar-thumb').classList.toggle('down', isDown);
    sunDisc.classList.toggle('down', isDown);
  }

  function updatePosition() {
    if (!location || !dateInput.value) return;
    try {
      const instant = selectedInstant();
      const position = SolarPosition.getSunPosition(instant, location);
      $('solar-direction').textContent = SolarEventsUI.compassName(position.azimuth);
      $('solar-azimuth').textContent = `${Math.round(position.azimuth)}°`;
      $('solar-altitude').textContent = SolarEventsUI.degrees(position.altitude);
      updateSkyTheme(position.altitude);
      renderSunMarker(position);
      renderPersonShadow(position);
      $('solar-status').textContent = `Posisi Matahari dihitung untuk ${locationLabel}. Rotasi kubah hanya mengubah arah pandang, bukan koordinat astronomis.`;
    } catch (error) {
      $('solar-status').textContent = `Tidak dapat menghitung posisi: ${error.message}`;
    }
  }

  // 3D hemispherical projection
  function project3D(azimuth, altitude) {
    const azRad = (azimuth + viewRotation) * Math.PI / 180;
    const altRad = altitude * Math.PI / 180;
    const cosAlt = Math.cos(altRad);
    const sinAlt = Math.sin(altRad);
    const x3 = cosAlt * Math.sin(azRad);
    const y3 = cosAlt * Math.cos(azRad);
    const z3 = sinAlt;
    const x = CX + R * x3;
    const y = CY - R * (z3 * COS_P + y3 * SIN_P);
    const depth = y3 * COS_P - z3 * SIN_P;
    return { x, y, depth };
  }

  function buildStaticDomeStructure() {
    // Ground ellipse
    $('dome-ground').setAttribute('d',
      `M${CX - R},${CY} A${R},${(R * SIN_P).toFixed(2)} 0 1,0 ${CX + R},${CY} A${R},${(R * SIN_P).toFixed(2)} 0 1,0 ${CX - R},${CY} Z`
    );
    // Zenith dot
    const zPt = project3D(0, 90);
    $('dome-zenith').setAttribute('cx', zPt.x.toFixed(2));
    $('dome-zenith').setAttribute('cy', zPt.y.toFixed(2));
  }

  function renderDomeOrientation() {
    // Compass labels around ground ellipse
    for (const item of COMPASS) {
      const azRad = (item.azimuth + viewRotation) * Math.PI / 180;
      const lx = CX + (R + 14) * Math.sin(azRad);
      const ly = CY - (R + 14) * SIN_P * Math.cos(azRad);
      const node = $(item.id);
      node.setAttribute('x', lx.toFixed(2));
      node.setAttribute('y', ly.toFixed(2));
    }

    // Horizon ticks
    const ticks = $('dome-ticks');
    ticks.innerHTML = '';
    for (let deg = 0; deg < 360; deg += 15) {
      const azRad = (deg + viewRotation) * Math.PI / 180;
      const inner = deg % 45 === 0 ? R - 7 : R - 4;
      const x1 = CX + inner * Math.sin(azRad);
      const y1 = CY - inner * SIN_P * Math.cos(azRad);
      const x2 = CX + R * Math.sin(azRad);
      const y2 = CY - R * SIN_P * Math.cos(azRad);
      ticks.append(svgEl('line', { x1: x1.toFixed(1), y1: y1.toFixed(1), x2: x2.toFixed(1), y2: y2.toFixed(1), class: 'tick' }));
    }

    // N-S and E-W axes
    const axes = $('dome-axes');
    axes.innerHTML = '';
    for (const [a, b] of [[0, 180], [90, 270]]) {
      const p1 = project3D(a, 0);
      const p2 = project3D(b, 0);
      axes.append(svgEl('line', { x1: p1.x.toFixed(1), y1: p1.y.toFixed(1), x2: p2.x.toFixed(1), y2: p2.y.toFixed(1), class: 'axis' }));
    }

    // Wireframe altitude/meridian arcs split into back and front
    const wireBack = $('dome-wire-back');
    const wireFront = $('dome-wire-front');
    wireBack.innerHTML = '';
    wireFront.innerHTML = '';
    for (const az of [0, 90]) {
      let backD = '';
      let frontD = '';
      for (let alt = 0; alt <= 180; alt += 5) {
        const effAlt = alt <= 90 ? alt : 180 - alt;
        const effAz = alt <= 90 ? az : az + 180;
        const p = project3D(effAz, effAlt);
        const cmd = `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
        if (p.depth > 0) backD += (backD ? ' L' : 'M') + cmd;
        else frontD += (frontD ? ' L' : 'M') + cmd;
      }
      if (backD) wireBack.append(svgEl('path', { d: backD, class: 'wire back' }));
      if (frontD) wireFront.append(svgEl('path', { d: frontD, class: 'wire' }));
    }

    // Qibla line on ground
    if (location) {
      const qiblaAz = SolarPosition.qiblaBearing(location);
      const qEnd = project3D(qiblaAz, 0);
      const qLbl = project3D(qiblaAz, 0);
      const lx = CX + (qLbl.x - CX) * 0.72;
      const ly = CY + (qLbl.y - CY) * 0.72;
      $('qibla-line').setAttribute('x1', CX);
      $('qibla-line').setAttribute('y1', CY);
      $('qibla-line').setAttribute('x2', qEnd.x.toFixed(1));
      $('qibla-line').setAttribute('y2', qEnd.y.toFixed(1));
      $('qibla-label').setAttribute('x', lx.toFixed(1));
      $('qibla-label').setAttribute('y', (ly - 5).toFixed(1));
    }
  }

  function renderPersonShadow(position) {
    shadowGroup.innerHTML = '';
    if (position.altitude <= 0.5) return;
    const shadowAz = SolarPosition.normalizeDegrees(position.azimuth + 180);
    const azRad = (shadowAz + viewRotation) * Math.PI / 180;
    const len = Math.min(R * 0.72, Math.max(8, 28 / Math.tan(position.altitude * Math.PI / 180)));
    const sx = CX + len * Math.sin(azRad);
    const sy = CY - len * SIN_P * Math.cos(azRad);
    shadowGroup.append(svgEl('line', { x1: CX, y1: CY, x2: sx.toFixed(1), y2: sy.toFixed(1), 'stroke-width': '4' }));
    shadowGroup.append(svgEl('ellipse', { cx: sx.toFixed(1), cy: sy.toFixed(1), rx: '3.2', ry: '1.6' }));
  }

  function renderSunPath() {
    // Above horizon path (front & far)
    let frontD = '';
    let farD = '';
    for (const pt of cachedPath) {
      if (pt.altitude < 0) continue;
      const p = project3D(pt.azimuth, pt.altitude);
      const cmd = `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
      if (p.depth > 0.05) {
        farD += (farD ? ' L' : 'M') + cmd;
      } else {
        frontD += (frontD ? ' L' : 'M') + cmd;
      }
    }
    pathNode.setAttribute('d', frontD);
    pathFarNode.setAttribute('d', farD);

    // Below horizon dashed path
    pathUnderGroup.innerHTML = '';
    let underD = '';
    for (const pt of cachedFullDay) {
      if (pt.altitude < 0) {
        const p = project3D(pt.azimuth, pt.altitude);
        underD += (underD ? ' L' : 'M') + `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
      } else if (underD) {
        pathUnderGroup.append(svgEl('path', { d: underD, class: 'path under' }));
        underD = '';
      }
    }
    if (underD) pathUnderGroup.append(svgEl('path', { d: underD, class: 'path under' }));

    // Hour dots and labels on above-horizon path
    hourMarksGroup.innerHTML = '';
    if (!location || !dateInput.value) return;
    for (let h = 5; h <= 19; h += 1) {
      const timeStr = `${String(h).padStart(2, '0')}:00`;
      const inst = SolarPosition.localDateTimeToUtc(dateInput.value, timeStr, zone());
      const pos = SolarPosition.getSunPosition(inst, location);
      if (pos.altitude < 0) continue;
      const p = project3D(pos.azimuth, pos.altitude);
      const g = svgEl('g', { class: p.depth > 0.05 ? 'hour far' : 'hour' });
      g.append(svgEl('circle', { cx: p.x.toFixed(1), cy: p.y.toFixed(1), r: '2.5' }));
      if (h % 2 === 0) {
        const txt = svgEl('text', { x: p.x.toFixed(1), y: (p.y - 7).toFixed(1), 'text-anchor': 'middle' });
        txt.textContent = String(h).padStart(2, '0');
        g.append(txt);
      }
      hourMarksGroup.append(g);
    }
  }

  function renderSunMarker(position) {
    const p = project3D(position.azimuth, position.altitude);
    marker.setAttribute('transform', `translate(${p.x.toFixed(2)} ${p.y.toFixed(2)})`);
    marker.setAttribute('visibility', 'visible');
    if (position.altitude >= 0) {
      sunRay.setAttribute('x1', CX);
      sunRay.setAttribute('y1', CY - 14);
      sunRay.setAttribute('x2', p.x.toFixed(1));
      sunRay.setAttribute('y2', p.y.toFixed(1));
      sunRay.setAttribute('visibility', 'visible');
    } else {
      sunRay.setAttribute('visibility', 'hidden');
    }
  }

  function minutePercent(date) {
    if (!(date instanceof Date)) return null;
    const str = SolarPosition.getLocalTimeString(date, zone());
    const [h, m] = str.split(':').map(Number);
    return ((h * 60 + m) / 1439) * 100;
  }

  function positionPin(lineId, labelId, date) {
    const pct = minutePercent(date);
    const line = $(lineId);
    const label = $(labelId);
    if (pct === null) {
      line.hidden = true;
      label.hidden = true;
      return;
    }
    line.hidden = false;
    label.hidden = false;
    line.style.left = `${pct.toFixed(2)}%`;
    label.style.left = `clamp(2.5rem, ${pct.toFixed(2)}%, calc(100% - 2.5rem))`;
  }

  function renderDailyEvents() {
    const events = cachedEvents;
    const rise = events?.sunrise || null;
    const set = events?.sunset || null;
    const transit = events?.transit || null;
    const z = zoneLabel();

    $('solar-sunrise').textContent = rise ? `${SolarPosition.formatTime(rise, zone())} ${z}` : '—';
    $('solar-sunset').textContent = set ? `${SolarPosition.formatTime(set, zone())} ${z}` : '—';
    $('solar-sunrise-timeline').textContent = SolarPosition.formatTime(rise, zone());
    $('solar-noon-timeline').textContent = SolarPosition.formatTime(transit, zone());
    $('solar-sunset-timeline').textContent = SolarPosition.formatTime(set, zone());

    positionPin('pin-line-rise', 'pin-rise', rise);
    positionPin('pin-line-noon', 'pin-noon', transit);
    positionPin('pin-line-set', 'pin-set', set);

    $('solar-sunrise-direction').textContent = Number.isFinite(events?.sunriseAzimuth)
      ? SolarEventsUI.horizonDirection(events.sunriseAzimuth, 'rise') : '—';
    $('solar-sunset-direction').textContent = Number.isFinite(events?.sunsetAzimuth)
      ? SolarEventsUI.horizonDirection(events.sunsetAzimuth, 'set') : '—';
    $('solar-day-length').textContent = events && Number.isFinite(events.dayLengthMinutes)
      ? SolarEventsUI.duration(events.dayLengthMinutes) : '—';
    $('solar-noon-altitude').textContent = Number.isFinite(events?.solarNoonAltitude)
      ? `${Math.round(events.solarNoonAltitude)}°` : '—';

    const midday = SolarPosition.localDateTimeToUtc(dateInput.value, '12:00', zone());
    $('solar-date-label').textContent = SolarPosition.formatDate(midday, zone());
  }

  function renderQibla() {
    if (!cachedQibla) {
      $('solar-qibla-copy').textContent = 'Tidak ditemukan waktu pada tanggal ini ketika bayangan Matahari mengarah ke kiblat.';
      $('solar-qibla-jump').disabled = true;
      $('solar-qibla-bearing').textContent = `${SolarPosition.qiblaBearing(location).toFixed(1)}°`;
      $('solar-qibla-shadow').textContent = '—';
      return;
    }
    $('solar-qibla-copy').innerHTML = `Pada pukul <b>${escapeHtml(SolarPosition.formatTime(cachedQibla.time, zone()))} ${escapeHtml(zoneLabel())}</b>, arah bayangan <b>searah dengan</b> arah kiblat.`;
    $('solar-qibla-bearing').textContent = `${cachedQibla.qiblaAzimuth.toFixed(1)}°`;
    $('solar-qibla-shadow').textContent = `${cachedQibla.shadowAzimuth.toFixed(1)}°`;
    $('solar-qibla-jump').disabled = false;
  }

  function specialIconSvg(event) {
    if (event.type === 'season' && /Ekuinoks/i.test(event.title)) {
      return {
        cls: 'equinox',
        svg: '<svg viewBox="0 0 40 40"><line x1="20" y1="3" x2="20" y2="37" class="ground"/><path d="M20,13 A9,9 0 0,0 20,31 Z" class="lit"/><path d="M20,13 A9,9 0 0,1 20,31 Z" class="dark"/><circle cx="20" cy="22" r="9" class="ring"/></svg>'
      };
    }
    if (event.type === 'season') {
      const letter = /Juni/i.test(event.title) ? 'U' : 'S';
      const arrow = letter === 'U' ? 'M29,12 L29,25 M25,21 L29,25 L33,21' : 'M29,28 L29,15 M25,19 L29,15 L33,19';
      return {
        cls: 'solstice',
        svg: `<svg viewBox="0 0 40 40"><g class="sun"><line x1="17" y1="10" x2="17" y2="12"/><line x1="17" y1="28" x2="17" y2="30"/><line x1="7" y1="20" x2="9" y2="20"/><line x1="25" y1="20" x2="27" y2="20"/><circle cx="17" cy="20" r="6"/></g><path d="${arrow}" class="arrow"/><text x="31" y="${letter === 'U' ? 34 : 11}" text-anchor="middle" class="letter">${letter}</text></svg>`
      };
    }
    if (event.type === 'zenith') {
      return {
        cls: 'noShadow',
        svg: '<svg viewBox="0 0 40 40"><g class="sun"><line x1="20" y1="3" x2="20" y2="1"/><line x1="13" y1="10" x2="11" y2="10"/><line x1="27" y1="10" x2="29" y2="10"/><circle cx="20" cy="10" r="5"/></g><line x1="20" y1="20" x2="20" y2="33" class="stick"/><line x1="8" y1="34" x2="32" y2="34" class="ground"/></svg>'
      };
    }
    return {
      cls: 'rashdulQiblat',
      svg: '<svg viewBox="0 0 40 40"><g class="sun"><line x1="20" y1="2" x2="20" y2="4"/><line x1="13" y1="9" x2="15" y2="9"/><line x1="25" y1="9" x2="27" y2="9"/><circle cx="20" cy="9" r="5"/></g><path d="M12,24 L20,20 L28,24 L28,34 L20,37 L12,34 Z" class="kaaba"/><path d="M12,26.5 L20,30 L28,26.5" class="band"/><path d="M20,20 L20,37" class="edge"/></svg>'
    };
  }

  function renderUpcomingEvents() {
    if (isNative) return;
    const host = $('solar-special-days');
    if (!host || !location) return;
    host.innerHTML = '<li class="solar-special-loading">Menghitung fenomena berikutnya…</li>';
    try {
      const start = SolarPosition.localDateTimeToUtc(dateInput.value || nowParts().date, '00:00', zone());
      const events = SolarPosition.getUpcomingSpecialDays(start, location, 8);
      if (!events.length) {
        host.innerHTML = '<li class="solar-special-loading">Tidak ada fenomena yang tersedia pada rentang perhitungan.</li>';
        return;
      }
      const baseDate = dateInput.value || nowParts().date;
      const today = SolarPosition.localDateTimeToUtc(baseDate, '12:00', zone());
      const todayStamp = SolarPosition.getLocalDateString(today, zone());
      host.innerHTML = events.map(event => {
        const icon = specialIconSvg(event);
        const dateLabel = new Intl.DateTimeFormat('id-ID', {
          timeZone: zone(), day: 'numeric', month: 'long', year: 'numeric'
        }).format(event.time);
        const timeLabel = `${SolarPosition.formatTime(event.time, zone())} ${zoneLabel()}`;
        const days = SolarEventsUI.daysAwayInZone(event.time, todayStamp, zone());
        const distance = days <= 0 ? 'Hari ini' : `dalam ${days} hari`;
        const targetDate = SolarPosition.getLocalDateString(event.time, zone());
        const targetTime = SolarPosition.getLocalTimeString(event.time, zone());
        return `<li><button type="button" data-date="${escapeHtml(targetDate)}" data-time="${escapeHtml(targetTime)}"><span class="special-icon ${icon.cls}" aria-hidden="true">${icon.svg}</span><span class="name">${escapeHtml(event.title)}</span><span class="until">${distance}</span><span class="date">${escapeHtml(dateLabel)} · ${escapeHtml(timeLabel)}</span><span class="note">${escapeHtml(event.description)}</span></button></li>`;
      }).join('');
      for (const btn of host.querySelectorAll('button[data-date]')) {
        btn.addEventListener('click', () => {
          setLiveMode(false);
          dateInput.value = btn.dataset.date;
          setTimeString(btn.dataset.time);
          cachedDayKey = '';
          refreshDay();
          renderUpcomingEvents();
          sunCard.scrollIntoView({ behavior: 'smooth', block: 'start' });
        });
      }
    } catch (error) {
      host.innerHTML = `<li class="solar-special-loading">Fenomena belum dapat dihitung: ${escapeHtml(error.message)}</li>`;
    }
  }

  function renderLocation() {
    const titleEl = $('solar-page-title-main');
    const mainHeading = locationLabel === 'Lokasi perangkat'
      ? 'Jadwal Sholat dari Lokasi Perangkat'
      : `Jadwal Sholat di ${locationLabel}`;
    if (titleEl) titleEl.textContent = mainHeading;
    const heading = `${mainHeading} — Posisi Matahari`;
    document.title = `${heading} — Waktu Sholat`;
    $('solar-location-name').textContent =
      locationLabel === 'Lokasi perangkat'
        ? 'Titik pengamatan: Lokasi GPS perangkat'
        : `Titik pengamatan: ${locationLabel}`;
    $('solar-coordinates').textContent =
      `${location.latitude.toFixed(4)}°, ${location.longitude.toFixed(4)}° · ${SolarEventsUI.zoneAbbr(zone())}`;
    $('solar-location-note-copy').textContent = locationDescription;
  }

  function useGpsLocation() {
    if (!navigator.geolocation) {
      $('solar-status').textContent = 'Browser ini tidak menyediakan geolocation.';
      return;
    }
    $('solar-status').textContent = 'Meminta koordinat perangkat…';
    navigator.geolocation.getCurrentPosition(position => {
      const coords = position.coords;
      location = {
        latitude: coords.latitude,
        longitude: coords.longitude,
        elevation: Number.isFinite(coords.altitude) ? coords.altitude : 0,
        timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Jakarta'
      };
      saveGpsLocation(location);
      locationLabel = 'Lokasi perangkat';
      locationDescription = 'Menggunakan koordinat GPS perangkat; zona waktu mengikuti pengaturan perangkat.';
      citySelect.value = '__gps__';
      setClockToNow();
      cachedDayKey = '';
      refreshDay();
      renderLocation();
      renderUpcomingEvents();
      renderPrayerSchedule();
    }, error => {
      const messages = {
        1: 'Izin lokasi ditolak. Aktifkan izin lokasi atau pilih kota.',
        2: 'Lokasi perangkat tidak tersedia.',
        3: 'Permintaan lokasi melewati batas waktu.'
      };
      $('solar-status').textContent = messages[error.code] || 'Tidak bisa mendapatkan lokasi perangkat.';
    }, { enableHighAccuracy: true, timeout: 12000, maximumAge: 300000 });
  }

  function setLiveMode(enabled) {
    live = enabled;
    liveButton.textContent = live ? '● Sekarang' : 'Sekarang';
    liveButton.classList.toggle('is-live', live);
    liveButton.setAttribute('aria-pressed', String(live));
    if (ticker) clearInterval(ticker);
    ticker = null;
    if (live) {
      const beforeDate = dateInput.value;
      setClockToNow();
      if (dateInput.value !== beforeDate) cachedDayKey = '';
      refreshDay();
      ticker = setInterval(() => {
        const now = nowParts();
        if (dateInput.value !== now.date) {
          dateInput.value = now.date;
          cachedDayKey = '';
          refreshDay();
          renderUpcomingEvents();
        }
        setTimeString(now.time);
        updatePosition();
      }, 15000);
    }
  }

  function shiftDate(amount) {
    if (!dateInput.value) return;
    setLiveMode(false);
    dateInput.value = SolarPosition.addDays(dateInput.value, amount);
    cachedDayKey = '';
    refreshDay();
    renderUpcomingEvents();
  }

  function pointInSvg(event) {
    const rect = dome.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) * 340 / rect.width,
      y: (event.clientY - rect.top) * 350 / rect.height
    };
  }

  function closestPathMinute(point) {
    const source = cachedFullDay.length ? cachedFullDay : cachedPath;
    if (!source.length) return null;
    let best = null;
    let bestDistance = Infinity;
    for (let index = 1; index < source.length; index += 1) {
      const before = source[index - 1];
      const after = source[index];
      const a = project3D(before.azimuth, before.altitude);
      const b = project3D(after.azimuth, after.altitude);
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const lengthSquared = dx * dx + dy * dy || 1;
      const fraction = Math.max(0, Math.min(1, ((point.x - a.x) * dx + (point.y - a.y) * dy) / lengthSquared));
      const x = a.x + fraction * dx;
      const y = a.y + fraction * dy;
      const distance = (x - point.x) ** 2 + (y - point.y) ** 2;
      if (distance < bestDistance) {
        bestDistance = distance;
        const time = before.time.getTime() + fraction * (after.time.getTime() - before.time.getTime());
        best = { time: new Date(time) };
      }
    }
    return best;
  }

  function startPointer(event) {
    if (event.button !== undefined && event.button !== 0) return;
    const point = pointInSvg(event);
    if (event.target.closest && event.target.closest('#sun-marker')) {
      dragMode = 'sun';
    } else {
      const distance = Math.hypot(point.x - CX, point.y - CY);
      if (distance > R + 20) return;
      dragMode = 'rotate';
    }
    lastPointer = point;
    dome.setPointerCapture?.(event.pointerId);
    if (dragMode === 'rotate') dome.classList.add('is-rotating');
    event.preventDefault();
  }

  function movePointer(event) {
    if (!dragMode) return;
    const point = pointInSvg(event);
    if (dragMode === 'rotate') {
      const dx = point.x - lastPointer.x;
      viewRotation = ((viewRotation + dx * 180 / R) % 360 + 360) % 360;
      lastPointer = point;
      renderDomeOrientation();
      renderSunPath();
      updatePosition();
    } else if (dragMode === 'sun') {
      const nearest = closestPathMinute(point);
      if (nearest) {
        setLiveMode(false);
        setTimeFromInstant(nearest.time);
        updatePosition();
      }
    }
    event.preventDefault();
  }

  function endPointer() {
    if (dragMode === 'rotate') dome.classList.remove('is-rotating');
    dragMode = null;
    lastPointer = null;
  }

  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, char => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    })[char]);
  }

  citySelect.addEventListener('change', () => {
    setLiveMode(false);
    chooseCity(citySelect.value, true);
  });
  dateInput.addEventListener('change', () => {
    setLiveMode(false);
    cachedDayKey = '';
    refreshDay();
    renderUpcomingEvents();
  });
  timeSlider.addEventListener('input', () => {
    setLiveMode(false);
    syncTimeReadout();
    updatePosition();
  });
  liveButton.addEventListener('click', () => setLiveMode(true));
  $('solar-gps').addEventListener('click', () => { setLiveMode(false); useGpsLocation(); });
  $('solar-prev-day').addEventListener('click', () => shiftDate(-1));
  $('solar-next-day').addEventListener('click', () => shiftDate(1));
  $('solar-north-reset').addEventListener('click', () => {
    viewRotation = 0;
    renderDomeOrientation();
    renderSunPath();
    updatePosition();
  });
  $('solar-qibla-jump').addEventListener('click', () => {
    if (!cachedQibla) return;
    setLiveMode(false);
    setTimeFromInstant(cachedQibla.time);
    updatePosition();
  });
  dome.addEventListener('pointerdown', startPointer);
  dome.addEventListener('pointermove', movePointer);
  dome.addEventListener('pointerup', endPointer);
  dome.addEventListener('pointercancel', endPointer);
  marker.addEventListener('keydown', event => {
    const delta = event.key === 'ArrowRight' || event.key === 'ArrowUp' ? 5
      : event.key === 'ArrowLeft' || event.key === 'ArrowDown' ? -5 : 0;
    if (!delta) return;
    event.preventDefault();
    setLiveMode(false);
    timeSlider.value = String(Math.max(0, Math.min(1439, Number(timeSlider.value) + delta)));
    syncTimeReadout();
    updatePosition();
  });

  $('solar-year').textContent = String(new Date().getFullYear());
  if (isNative) {
    for (const id of ['solar-special-section', 'web-faq-section']) {
      const el = $(id);
      if (el) el.hidden = true;
    }
    document.querySelectorAll('a[href$="/"]').forEach(a => a.setAttribute('href', a.getAttribute('href') + 'index.html'));
  }
  buildStaticDomeStructure();
  populateCities();
  setClockToNow();
  refreshDay();
  renderLocation();
  renderDomeOrientation();
  setLiveMode(true);
  renderPrayerSchedule();
  setInterval(renderPrayerSchedule, 1000);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) {
      renderPrayerSchedule();
      syncAndroidState();
    }
  });
})();
