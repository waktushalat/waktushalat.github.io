// Hisab waktu sholat, parameter Kemenag (Subuh 20°, Isya 18°, ihtiyat 2 menit; Dzuhur dan Terbit 3 menit (dikalibrasi ke Jakarta))
const R = Math.PI / 180;
const sin = d => Math.sin(d * R), cos = d => Math.cos(d * R), tan = d => Math.tan(d * R);
function matahari(jd) {
  const d = jd - 2451545.0;
  const g = 357.529 + 0.98560028 * d, q = 280.459 + 0.98564736 * d;
  const L = q + 1.915 * sin(g) + 0.020 * sin(2 * g), e = 23.439 - 0.00000036 * d;
  const ra = Math.atan2(cos(e) * sin(L), cos(L)) / R / 15;
  let eqt = q / 15 - ((ra % 24) + 24) % 24;
  eqt = ((eqt + 12) % 24 + 24) % 24 - 12;
  return { dek: Math.asin(sin(e) * sin(L)) / R, eqt };
}
function hitung(y, m, d, lat, lon, tz) {
  if (!Number.isInteger(y) || !Number.isInteger(m) || !Number.isInteger(d) ||
      m < 1 || m > 12 || d < 1 || d > 31 ||
      !Number.isFinite(lat) || lat < -90 || lat > 90 ||
      !Number.isFinite(lon) || lon < -180 || lon > 180 ||
      !Number.isFinite(tz)) {
    throw new RangeError('Parameter jadwal sholat berada di luar rentang.');
  }
  const dateCheck = new Date(Date.UTC(y, m - 1, d));
  if (dateCheck.getUTCFullYear() !== y || dateCheck.getUTCMonth() !== m - 1 ||
      dateCheck.getUTCDate() !== d) {
    throw new RangeError('Tanggal jadwal sholat tidak valid.');
  }
  const jd0 = Date.UTC(y, m - 1, d) / 86400000 + 2440587.5 - tz / 24;
  const noon = t => 12 + tz - lon / 15 - matahari(jd0 + t / 24).eqt;
  const pada = (alt, arah, t) => {
    for (let i = 0; i < 2; i++) {
      const { dek } = matahari(jd0 + t / 24);
      const a = typeof alt === 'function' ? alt(dek) : alt;
      const c = (sin(a) - sin(lat) * sin(dek)) / (cos(lat) * cos(dek));
      if (!Number.isFinite(c)) throw new RangeError('Posisi Matahari tidak valid untuk lokasi ini.');
      t = noon(t) + arah * Math.acos(Math.max(-1, Math.min(1, c))) / R / 15;
    }
    return t;
  };
  const ashar = dek => Math.atan(1 / (1 + tan(Math.abs(lat - dek)))) / R;
  const menit = (t, koreksi, atas = true) => (atas ? Math.ceil : Math.floor)(t * 60) + koreksi;
  const subuh = menit(pada(-20, -1, 5), 2);
  const w = {
    Imsak: subuh - 11, Subuh: subuh,
    Terbit: menit(pada(-0.833, -1, 6), -3, false),
    Dhuha: menit(pada(4.5, -1, 6), 2),
    Dzuhur: menit(noon(12), 3),
    Ashar: menit(pada(ashar, 1, 15), 2),
    Maghrib: menit(pada(-0.833, 1, 18), 3),
    Isya: menit(pada(-18, 1, 19), 2),
  };
  for (const k in w) w[k] = String(Math.floor(w[k] / 60)).padStart(2, '0') + ':' + String(w[k] % 60).padStart(2, '0');
  return w;
}
if (typeof module !== 'undefined') module.exports = hitung;
