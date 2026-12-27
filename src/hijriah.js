(function (root) {
  const MONTHS = [
    'Muharram', 'Safar', 'Rabiul Awal', 'Rabiul Akhir',
    'Jumadil Awal', 'Jumadil Akhir', 'Rajab', 'Syaban',
    'Ramadan', 'Syawal', 'Dzulqaidah', 'Dzulhijjah'
  ];

  function toHijriah(date) {
    const gregorian = new Date(Date.UTC(
      date.getUTCFullYear(),
      date.getUTCMonth(),
      date.getUTCDate()
    ));
    const formatter = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', {
      day: 'numeric',
      month: 'numeric',
      year: 'numeric',
      timeZone: 'UTC'
    });
    const parts = Object.fromEntries(
      formatter.formatToParts(gregorian).map(part => [part.type, part.value])
    );
    const month = parseInt(parts.month, 10);
    const day = Number(parts.day);
    const year = parseInt(parts.year, 10);

    if (!MONTHS[month - 1] || !day || !year || year > 1700) {
      throw new Error('Konversi tanggal Hijriah tidak didukung browser ini.');
    }

    return {
      day,
      month,
      year,
      label: `${day} ${MONTHS[month - 1]} ${year} H`
    };
  }

  if (typeof module !== 'undefined') module.exports = toHijriah;
  if (root) root.hijriah = toHijriah;
})(typeof window !== 'undefined' ? window : null);
