(function () {
  const cityName = document.body.dataset.city;
  const city = window.KOTA[cityName];
  const $ = id => document.getElementById(id);

  if (!city) {
    $('status').textContent = 'Kota tidak ditemukan.';
    return;
  }

  const [lat, lon, , offset] = city;
  const wajib = ['Subuh', 'Dzuhur', 'Ashar', 'Maghrib', 'Isya'];
  const seconds = time => time.slice(0, 2) * 3600 + time.slice(3) * 60;

  let kunci = '';

  function tick() {
    const now = new Date(Date.now() + offset * 3600000);
    const year = now.getUTCFullYear();
    const month = now.getUTCMonth() + 1;
    const day = now.getUTCDate();
    const todaySeconds =
      now.getUTCHours() * 3600 +
      now.getUTCMinutes() * 60 +
      now.getUTCSeconds() +
      now.getUTCMilliseconds() / 1000;
    const schedule = hitung(year, month, day, lat, lon, offset);
    const next = wajib.find(name => seconds(schedule[name]) > todaySeconds);
    const nextSeconds = next
      ? seconds(schedule[next])
      : 86400 - todaySeconds + seconds(hitung(year, month, day + 1, lat, lon, offset).Subuh);
    const remaining = Math.max(0, Math.ceil(next ? nextSeconds - todaySeconds : nextSeconds));

    $('countdown').textContent = [remaining / 3600, remaining / 60 % 60, remaining % 60]
      .map(value => String(Math.floor(value)).padStart(2, '0'))
      .join(':');
    $('next-prayer').textContent = `Menuju ${next || 'Subuh'} di ${cityName}`;
    const key = [year, month, day, next].join();
    if (key === kunci) return;
    kunci = key;
    $('today').innerHTML = Object.entries(schedule)
      .map(([name, time]) => `<div class="${name === next ? 'next' : ''}"><dt>${name}</dt><dd>${time}</dd></div>`)
      .join('');

    const end = new Date(Date.UTC(year, month, 0)).getUTCDate();
    $('month').textContent = 'Jadwal ' +
      new Intl.DateTimeFormat('id-ID', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(now);
    try { $('hijriah-date').textContent = `Tanggal Hijriah: ${hijriah(now).label} (kalender Umm al-Qura, bisa beda dari penetapan pemerintah)`; } catch {}
    $('monthly').innerHTML = '<tr><th>Tgl</th>' +
      Object.keys(schedule).map(name => `<th>${name}</th>`).join('') + '</tr>' +
      Array.from({ length: end }, (_, index) => {
        const daily = hitung(year, month, index + 1, lat, lon, offset);
        return `<tr><td>${index + 1}</td>` +
          Object.values(daily).map(time => `<td>${time}</td>`).join('') + '</tr>';
      }).join('');
  }

  tick();
  setInterval(tick, 1000);
})();
if(window.Capacitor?.isNativePlatform?.())document.querySelectorAll('a[href$="/"]').forEach(a=>a.setAttribute('href',a.getAttribute('href')+'index.html'));
