// Hijri dates (Umm al-Qura, from the browser's own calendar data) and the
// main occasions, shared by the home page and the calendar page.
// The real start of a month may differ by a day where it follows moon sighting.

export const EVENTS = {
  '1-1': 'رأس السنة الهجرية', '1-10': 'يوم عاشوراء', '3-12': 'المولد النبوي الشريف', '7-27': 'ذكرى الإسراء والمعراج',
  '8-15': 'ليلة النصف من شعبان', '9-1': 'بداية شهر رمضان', '9-27': 'ليلة السابع والعشرين من رمضان', '10-1': 'عيد الفطر المبارك',
  '12-8': 'يوم التروية', '12-9': 'يوم عرفة', '12-10': 'عيد الأضحى المبارك', '12-11': 'أيام التشريق', '12-12': 'أيام التشريق', '12-13': 'أيام التشريق',
};

const NUM = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', { day: 'numeric', month: 'numeric', year: 'numeric', timeZone: 'UTC' });

/** Hijri day, month and year of a UTC midnight date. */
export function hp(d) {
  const p = NUM.formatToParts(d);
  const g = (t) => Number(p.find((x) => x.type === t).value.replace(/\D/g, ''));
  return { d: g('day'), m: g('month'), y: g('year') };
}

const DAY = 864e5;

/** The parts of today's date in a time zone, for display. */
export function todayParts(tz, digits = 'latn', date = new Date()) {
  const loc = `ar-SA-u-ca-islamic-umalqura-nu-${digits}`;
  const f = (o) => new Intl.DateTimeFormat(loc, { timeZone: tz, ...o }).format(date);
  const [y, m, d] = new Intl.DateTimeFormat('en-CA', { timeZone: tz }).format(date).split('-').map(Number);
  const utc = Date.UTC(y, m - 1, d);
  return {
    weekday: f({ weekday: 'long' }),
    day: f({ day: 'numeric' }),
    monthYear: f({ month: 'long', year: 'numeric' }).replace(/\s*هـ$/, '') + ' هـ',
    greg: new Intl.DateTimeFormat(`ar-DZ-u-nu-${digits}`, { timeZone: tz, day: 'numeric', month: 'long', year: 'numeric' }).format(date) + ' م',
    friday: new Date(utc).getUTCDay() === 5,
    h: hp(new Date(utc)),
    utc,
  };
}

/** The next occasion within `days` days after today (not today itself). */
export function nextEvent(utcToday, days = 90) {
  for (let i = 1; i <= days; i++) {
    const p = hp(new Date(utcToday + i * DAY));
    const name = EVENTS[`${p.m}-${p.d}`];
    if (name) return { name, inDays: i };
  }
  return null;
}
