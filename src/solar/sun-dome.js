(function () {
  'use strict';

  const $ = id => document.getElementById(id);
  const citySelect = $('solar-city');
  const dateInput = $('solar-date');
  const timeSlider = $('solar-time');
  const dome = $('solar-dome');
  const marker = $('sun-marker');
  const pathNode = $('sun-path');
  const pathShadow = $('sun-path-shadow');
  const liveButton = $('solar-live');
  const CITIES = window.KOTA || {};
  const CX = 400;
  const CY = 320;
  const R = 238;
  const COMPASS = [
    { id: 'compass-n', azimuth: 0, label: 'U' },
    { id: 'compass-ne', azimuth: 45, label: 'TL' },
    { id: 'compass-e', azimuth: 90, label: 'T' },
    { id: 'compass-se', azimuth: 135, label: 'TG' },
    { id: 'compass-s', azimuth: 180, label: 'S' },
    { id: 'compass-sw', azimuth: 225, label: 'BD' },
    { id: 'compass-w', azimuth: 270, label: 'B' },
    { id: 'compass-nw', azimuth: 315, label: 'BL' }
  ];

  let location = null;
  let locationLabel = 'Jakarta';
  let locationDescription = 'Koordinat pusat kota digunakan sebagai titik pengamatan.';
  let live = true;
  let ticker = null;
  let cachedDayKey = '';
  let cachedEvents = null;
  let cachedPath = [];
  let cachedQibla = null;
  let viewRotation = 0;
  let dragMode = null;
  let lastPointer = null;
  let lastSelectedInstant = null;

  function zone() { return location?.timeZone || 'Asia/Jakarta'; }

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
    $('solar-time-readout').textContent = time;
    $('solar-time-large').textContent = time;
    timeSlider.setAttribute('aria-valuetext', time);
    marker.setAttribute('aria-valuenow', String(Number(timeSlider.value)));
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
    const data = CITIES[name];
    if (!data) return;
    location = { latitude: data[0], longitude: data[1], timeZone: data[2] || 'Asia/Jakarta', elevation: 0 };
    locationLabel = name;
    locationDescription = 'Koordinat pusat kota digunakan sebagai titik pengamatan.';
    citySelect.value = name;
    try { localStorage.setItem('kota', name); } catch (_) { /* Ignore storage errors. */ }
    if (resetClock) setClockToNow();
    cachedDayKey = '';
    refreshDay();
    renderLocation();
    renderUpcomingEvents();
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

  function refreshDay() {
    if (!location || !dateInput.value) return;
    const key = dayKey();
    if (key !== cachedDayKey) {
      cachedDayKey = key;
      try {
        cachedEvents = SolarPosition.getDailyEvents(dateInput.value, location);
        cachedPath = SolarPosition.getSunPath(dateInput.value, location, cachedEvents, 4);
        cachedQibla = SolarPosition.getQiblaShadow(dateInput.value, location, cachedEvents);
        renderDailyEvents();
        renderSunPath();
        renderQibla();
      } catch (error) {
        cachedEvents = null;
        cachedPath = [];
        cachedQibla = null;
        $('solar-status').textContent = `Perhitungan tanggal gagal: ${error.message}`;
        renderDailyEvents();
        renderSunPath();
        renderQibla();
      }
    }
    updatePosition();
    renderDomeOrientation();
  }

  function updatePosition() {
    if (!location || !dateInput.value) return;
    try {
      const instant = selectedInstant();
      const position = SolarPosition.getSunPosition(instant, location);
      $('solar-direction').textContent = SolarEventsUI.compassName(position.azimuth);
      $('solar-azimuth').textContent = `${position.azimuth.toFixed(1)}° azimut`;
      $('solar-altitude').textContent = SolarEventsUI.degrees(position.altitude);
      $('solar-observation-time').textContent = `${SolarPosition.formatDate(instant, zone())} · ${selectedTimeString()} ${zone()}`;
      $('solar-condition').textContent = position.altitude >= 0 ? 'Di atas ufuk' : 'Di bawah ufuk';
      $('solar-condition').classList.toggle('is-hidden-sun', position.altitude < 0);
      renderSunMarker(position);
      lastSelectedInstant = instant;
      $('solar-status').textContent = `Posisi Matahari dihitung untuk ${locationLabel}. Rotasi kubah hanya mengubah arah pandang, bukan koordinat astronomis.`;
    } catch (error) {
      $('solar-status').textContent = `Tidak dapat menghitung posisi: ${error.message}`;
    }
  }

  function project(azimuth, altitude, radiusOffset = 0) {
    const altitudeClamped = Math.max(-5, Math.min(90, altitude));
    const radius = R * (90 - altitudeClamped) / 90 + radiusOffset;
    const radians = (azimuth + viewRotation) * Math.PI / 180;
    return { x: CX + radius * Math.sin(radians), y: CY - radius * Math.cos(radians) };
  }

  function renderSunPath() {
    const points = cachedPath.map(point => project(point.azimuth, point.altitude));
    if (points.length < 2) {
      pathNode.setAttribute('d', '');
      pathShadow.setAttribute('d', '');
      return;
    }
    const d = points.map((point, index) => `${index ? 'L' : 'M'}${point.x.toFixed(2)},${point.y.toFixed(2)}`).join(' ');
    pathNode.setAttribute('d', d);
    pathShadow.setAttribute('d', d);
  }

  function renderSunMarker(position) {
    if (position.altitude < -1.5) {
      marker.setAttribute('visibility', 'hidden');
      return;
    }
    const point = project(position.azimuth, position.altitude);
    marker.setAttribute('transform', `translate(${point.x.toFixed(2)} ${point.y.toFixed(2)})`);
    marker.setAttribute('visibility', 'visible');
  }

  function renderDomeOrientation() {
    for (const item of COMPASS) {
      const point = project(item.azimuth, 0, 34);
      const node = $(item.id);
      node.setAttribute('x', point.x.toFixed(2));
      node.setAttribute('y', point.y.toFixed(2));
    }
    const rotation = ((viewRotation % 360) + 360) % 360;
    if (Math.abs(rotation) < 0.5 || Math.abs(rotation - 360) < 0.5) {
      $('solar-orientation-value').textContent = 'Utara di atas';
    } else {
      const side = rotation < 180 ? 'kanan' : 'kiri';
      const angle = Math.round(rotation <= 180 ? rotation : 360 - rotation);
      $('solar-orientation-value').textContent = `Utara ${angle}° ke ${side}`;
    }
  }

  function renderDailyEvents() {
    const events = cachedEvents;
    const rise = events?.sunrise || null;
    const set = events?.sunset || null;
    const transit = events?.transit || null;
    $('solar-sunrise').textContent = SolarPosition.formatTime(rise, zone());
    $('solar-sunset').textContent = SolarPosition.formatTime(set, zone());
    $('solar-noon-timeline').textContent = SolarPosition.formatTime(transit, zone());
    $('solar-sunrise-timeline').textContent = SolarPosition.formatTime(rise, zone());
    $('solar-sunset-timeline').textContent = SolarPosition.formatTime(set, zone());
    $('solar-sunrise-direction').textContent = Number.isFinite(events?.sunriseAzimuth)
      ? horizonDirection(events.sunriseAzimuth, 'rise') : '—';
    $('solar-sunset-direction').textContent = Number.isFinite(events?.sunsetAzimuth)
      ? horizonDirection(events.sunsetAzimuth, 'set') : '—';
    $('solar-day-length').textContent = events && Number.isFinite(events.dayLengthMinutes)
      ? SolarEventsUI.duration(events.dayLengthMinutes) : '—';
    $('solar-noon-altitude').textContent = Number.isFinite(events?.solarNoonAltitude)
      ? SolarEventsUI.degrees(events.solarNoonAltitude) : '—';
    const midday = SolarPosition.localDateTimeToUtc(dateInput.value, '12:00', zone());
    $('solar-date-label').textContent = SolarPosition.formatDate(midday, zone());
  }

  function renderQibla() {
    if (!cachedQibla) {
      $('solar-qibla-copy').textContent = 'Tidak ditemukan waktu pada tanggal ini ketika bayangan Matahari dapat digunakan untuk menunjuk arah kiblat. Pilih tanggal lain atau gunakan daftar Rashdul Kiblat berikut.';
      $('solar-qibla-jump').disabled = true;
      $('solar-qibla-bearing').textContent = `${SolarPosition.qiblaBearing(location).toFixed(1)}°`;
      $('solar-qibla-shadow').textContent = '—';
      return;
    }
    $('solar-qibla-copy').textContent = `Pada pukul ${SolarPosition.formatTime(cachedQibla.time, zone())} ${zone()}, arah bayangan benda tegak mengarah ke kiblat.`;
    $('solar-qibla-bearing').textContent = `${cachedQibla.qiblaAzimuth.toFixed(1)}°`;
    $('solar-qibla-shadow').textContent = `${cachedQibla.shadowAzimuth.toFixed(1)}°`;
    $('solar-qibla-jump').disabled = false;
  }

  function renderUpcomingEvents() {
    const host = $('solar-special-days');
    if (!host || !location) return;
    host.innerHTML = '<p class="solar-special-loading">Menghitung fenomena berikutnya…</p>';
    try {
      const start = SolarPosition.localDateTimeToUtc(dateInput.value || nowParts().date, '00:00', zone());
      const events = SolarPosition.getUpcomingSpecialDays(start, location, 8);
      if (!events.length) {
        host.innerHTML = '<p class="solar-special-loading">Tidak ada fenomena yang tersedia pada rentang perhitungan.</p>';
        return;
      }
      const baseDate = dateInput.value || nowParts().date;
      const today = SolarPosition.localDateTimeToUtc(baseDate, '12:00', zone());
      const todayStamp = SolarPosition.getLocalDateString(today, zone());
      const icons = { season: '☼', zenith: '⌃', rashdul: '⌖' };
      host.innerHTML = events.map(event => {
        const dateLabel = new Intl.DateTimeFormat('id-ID', {
          timeZone: zone(), day: 'numeric', month: 'short', year: 'numeric'
        }).format(event.time);
        const timeLabel = `${SolarPosition.formatTime(event.time, zone())} ${zone()}`;
        const days = SolarEventsUI.daysAwayInZone(event.time, todayStamp, zone());
        const distance = days <= 0 ? 'Hari ini' : `dalam ${days} hari`;
        return `<article class="solar-special-item"><span class="solar-special-icon" aria-hidden="true">${icons[event.type] || '✧'}</span><div><strong>${escapeHtml(event.title)}</strong><p>${escapeHtml(event.description)}</p></div><div class="solar-special-time">${escapeHtml(dateLabel)}<small>${escapeHtml(timeLabel)} · ${distance}</small></div></article>`;
      }).join('');
    } catch (error) {
      host.innerHTML = `<p class="solar-special-loading">Fenomena belum dapat dihitung: ${escapeHtml(error.message)}</p>`;
    }
  }

  function renderLocation() {
    $('solar-location-name').textContent = locationLabel;
    $('solar-coordinates').textContent = `${location.latitude.toFixed(4)}°, ${location.longitude.toFixed(4)}° · ${zone()}`;
    $('solar-location-note-title').textContent = locationLabel;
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
      locationLabel = 'Lokasi perangkat';
      locationDescription = 'Menggunakan koordinat GPS perangkat; zona waktu mengikuti pengaturan perangkat.';
      citySelect.value = '';
      setClockToNow();
      cachedDayKey = '';
      refreshDay();
      renderLocation();
      renderUpcomingEvents();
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
    liveButton.textContent = live ? '● Waktu sekarang' : 'Gunakan waktu sekarang';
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
      x: (event.clientX - rect.left) * 800 / rect.width,
      y: (event.clientY - rect.top) * 650 / rect.height
    };
  }

  function closestPathMinute(point) {
    if (!cachedPath.length) return null;
    let best = null;
    let bestDistance = Infinity;
    for (let index = 1; index < cachedPath.length; index += 1) {
      const before = cachedPath[index - 1];
      const after = cachedPath[index];
      const a = project(before.azimuth, before.altitude);
      const b = project(after.azimuth, after.altitude);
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
    if (!best && cachedPath.length === 1) best = cachedPath[0];
    return best;
  }

  function startPointer(event) {
    if (event.button !== undefined && event.button !== 0) return;
    const point = pointInSvg(event);
    if (event.target.closest && event.target.closest('#sun-marker') && marker.getAttribute('visibility') !== 'hidden') {
      dragMode = 'sun';
    } else {
      const distance = Math.hypot(point.x - CX, point.y - CY);
      if (distance > R + 25) return;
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
  $('solar-gps-bottom').addEventListener('click', () => { setLiveMode(false); useGpsLocation(); });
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
  populateCities();
  setClockToNow();
  refreshDay();
  renderLocation();
  renderDomeOrientation();
  setLiveMode(true);
})();
