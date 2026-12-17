// Prayer times, computed on the device: the same method as the Sabeil app
// (PrayTimes.org by Hamid Zarrabi-Zadeh, as used by Adhan and Aladhan).
import { store, getJSON } from './core.js';
import { inZmalet, zmaletDay } from './zmalet.js';

export const METHODS = [
  { id: 'algeria', name: 'وزارة الشؤون الدينية الجزائرية', fajr: 18, isha: 17, maghribMin: 3 },
  { id: 'mwl', name: 'رابطة العالم الإسلامي', fajr: 18, isha: 17 },
  { id: 'egypt', name: 'الهيئة المصرية العامة للمساحة', fajr: 19.5, isha: 17.5 },
  { id: 'makkah', name: 'أم القرى (مكة المكرمة)', fajr: 18.5, ishaMin: 90 },
  { id: 'karachi', name: 'جامعة العلوم الإسلامية بكراتشي', fajr: 18, isha: 18 },
  { id: 'isna', name: 'الجمعية الإسلامية لأمريكا الشمالية', fajr: 15, isha: 15 },
  { id: 'morocco', name: 'وزارة الأوقاف المغربية', fajr: 19, isha: 17 },
  { id: 'tunisia', name: 'وزارة الشؤون الدينية التونسية', fajr: 18, isha: 18 },
  { id: 'turkey', name: 'رئاسة الشؤون الدينية التركية', fajr: 18, isha: 17 },
  { id: 'gulf', name: 'منطقة الخليج', fajr: 19.5, ishaMin: 90 },
  { id: 'dubai', name: 'دبي', fajr: 18.2, isha: 18.2 },
  { id: 'kuwait', name: 'الكويت', fajr: 18, isha: 17.5 },
  { id: 'qatar', name: 'قطر', fajr: 18, ishaMin: 90 },
  { id: 'singapore', name: 'سنغافورة وماليزيا وإندونيسيا', fajr: 20, isha: 18 },
  { id: 'france', name: 'اتحاد المنظمات الإسلامية بفرنسا', fajr: 12, isha: 12 },
];

const COUNTRY_METHOD = {
  DZ: 'algeria', MA: 'morocco', TN: 'tunisia', EG: 'egypt', SD: 'egypt', LY: 'egypt', SY: 'egypt', LB: 'egypt', IQ: 'egypt',
  SA: 'makkah', YE: 'makkah', AE: 'dubai', KW: 'kuwait', QA: 'qatar', BH: 'gulf', OM: 'gulf',
  PK: 'karachi', IN: 'karachi', BD: 'karachi', AF: 'karachi', US: 'isna', CA: 'isna', TR: 'turkey', FR: 'france',
  SG: 'singapore', MY: 'singapore', ID: 'singapore', BN: 'singapore',
};
export const methodForCountry = (cc) => COUNTRY_METHOD[(cc || '').toUpperCase()] || 'mwl';
export const methodById = (id) => METHODS.find((m) => m.id === id) || METHODS[1];

const rad = (d) => (d * Math.PI) / 180;
const deg = (r) => (r * 180) / Math.PI;
const dsin = (d) => Math.sin(rad(d));
const dcos = (d) => Math.cos(rad(d));
const dtan = (d) => Math.tan(rad(d));
const fix = (a, b) => { const r = a - b * Math.floor(a / b); return r < 0 ? r + b : r; };
const fixAngle = (a) => fix(a, 360);
const fixHour = (a) => fix(a, 24);

function julian(y, m, d) {
  if (m <= 2) { y -= 1; m += 12; }
  const a = Math.floor(y / 100);
  const b = 2 - a + Math.floor(a / 4);
  return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + d + b - 1524.5;
}
function sunPosition(jd) {
  const d = jd - 2451545.0;
  const g = fixAngle(357.529 + 0.98560028 * d);
  const q = fixAngle(280.459 + 0.98564736 * d);
  const l = fixAngle(q + 1.915 * dsin(g) + 0.02 * dsin(2 * g));
  const e = 23.439 - 0.00000036 * d;
  const ra = deg(Math.atan2(dcos(e) * dsin(l), dcos(l))) / 15;
  return { decl: deg(Math.asin(dsin(e) * dsin(l))), eqt: q / 15 - fixHour(ra) };
}

/** Times for the calendar day (y, m, d) at lat/lng: Date objects (absolute instants). */
export function computeTimes(y, m, d, lat, lng, { method = 'mwl', hanafi = false } = {}) {
  const M = methodById(method);
  const jDate = julian(y, m, d) - lng / (15 * 24);
  const midDay = (t) => fixHour(12 - sunPosition(jDate + t).eqt);
  const sunAngleTime = (angle, t, ccw = false) => {
    const decl = sunPosition(jDate + t).decl;
    const noon = midDay(t);
    const c = (-dsin(angle) - dsin(decl) * dsin(lat)) / (dcos(decl) * dcos(lat));
    if (c < -1 || c > 1) return NaN;
    const tt = deg(Math.acos(c)) / 15;
    return noon + (ccw ? -tt : tt);
  };
  const asrTime = (factor, t) => {
    const decl = sunPosition(jDate + t).decl;
    const angle = -deg(Math.atan(1 / (factor + dtan(Math.abs(lat - decl)))));
    return sunAngleTime(angle, t);
  };
  const riseSet = 0.833;
  let fajr = 5, sunrise = 6, dhuhr = 12, asr = 13, sunset = 18, isha = 18;
  for (let i = 0; i < 2; i++) {
    const f = sunAngleTime(M.fajr, fajr / 24, true);
    const sr = sunAngleTime(riseSet, sunrise / 24, true);
    const dh = midDay(dhuhr / 24);
    const a = asrTime(hanafi ? 2 : 1, asr / 24);
    const ss = sunAngleTime(riseSet, sunset / 24);
    const ish = M.isha != null ? sunAngleTime(M.isha, isha / 24) : ss;
    fajr = isNaN(f) ? (i === 1 ? NaN : fajr) : f;
    sunrise = isNaN(sr) ? sunrise : sr;
    dhuhr = dh;
    asr = isNaN(a) ? asr : a;
    sunset = isNaN(ss) ? sunset : ss;
    isha = isNaN(ish) ? (i === 1 ? NaN : isha) : ish;
  }
  const toUtc = (x) => x - lng / 15;
  fajr = toUtc(fajr); sunrise = toUtc(sunrise); dhuhr = toUtc(dhuhr); asr = toUtc(asr); sunset = toUtc(sunset); isha = toUtc(isha);
  let maghrib = sunset + (M.maghribMin || 0) / 60;
  if (M.ishaMin) isha = maghrib + M.ishaMin / 60;

  // high latitudes: angle-based rule
  const night = fixHour(sunrise - sunset);
  const fp = (M.fajr / 60) * night;
  if (isNaN(fajr) || fixHour(sunrise - fajr) > fp) fajr = sunrise - fp;
  if (!M.ishaMin) {
    const ip = ((M.isha ?? 17) / 60) * night;
    if (isNaN(isha) || fixHour(isha - sunset) > ip) isha = sunset + ip;
  }
  const base = Date.UTC(y, m - 1, d);
  const at = (hrs) => new Date(base + Math.round(hrs * 60) * 60000);
  return { fajr: at(fajr), sunrise: at(sunrise), dhuhr: at(dhuhr), asr: at(asr), maghrib: at(maghrib), isha: at(isha) };
}

export const PRAYERS = [
  { k: 'fajr', ar: 'الفجر' },
  { k: 'sunrise', ar: 'الشروق' },
  { k: 'dhuhr', ar: 'الظهر' },
  { k: 'asr', ar: 'العصر' },
  { k: 'maghrib', ar: 'المغرب' },
  { k: 'isha', ar: 'العشاء' },
];

/** Minutes between adhan and iqama (like the app's default). */
export const DEFAULT_IQAMA = { fajr: 15, dhuhr: 10, asr: 10, maghrib: 5, isha: 10 };

// ── place
export const DEFAULT_PLACE = {
  name: 'زمالة الأمير عبد القادر', admin: 'ولاية تيارت', country: 'الجزائر', cc: 'DZ', lat: 34.8946, lng: 2.3099, tz: 'Africa/Algiers',
};

export function getSettings() {
  const place = store.get('place', DEFAULT_PLACE);
  return {
    place,
    method: store.get('method', methodForCountry(place.cc)),
    hanafi: store.get('hanafi', false),
    iqama: { ...DEFAULT_IQAMA, ...store.get('iqama', {}) },
    h24: store.get('h24', true),
    showSec: store.get('showSec', true),
    digits: store.get('digits', 'latn'),
  };
}

/** Year, month, day of "now" in a time zone. */
export function ymdIn(tz, date = new Date()) {
  const p = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(date);
  const g = (t) => Number(p.find((x) => x.type === t).value);
  return [g('year'), g('month'), g('day')];
}

export function fmtTime(date, tz, h24 = true) {
  return new Intl.DateTimeFormat(h24 ? 'en-GB' : 'en-US', { timeZone: tz, hour: '2-digit', minute: '2-digit', hour12: !h24 }).format(date);
}

/** Today's and tomorrow's times for the saved place. */
/** True when the place is inside the commune of Zmalet El Emir Abdelkader. */
export const isZmalet = (place) => !!place && inZmalet(place.lat, place.lng);

/**
 * Today's and tomorrow's times for the saved place. Inside Zmalet El Emir
 * Abdelkader the official local timetable is used (as in the app); elsewhere,
 * or if the file has no row near the date, the times are calculated.
 */
export function timesForPlace(s = getSettings(), date = new Date()) {
  const [y, m, d] = ymdIn(s.place.tz, date);
  const t2 = new Date(Date.UTC(y, m - 1, d) + 864e5);
  const [y2, m2, d2] = [t2.getUTCFullYear(), t2.getUTCMonth() + 1, t2.getUTCDate()];
  if (isZmalet(s.place)) {
    const today = zmaletDay(y, m, d);
    const tomorrow = zmaletDay(y2, m2, d2);
    if (today && tomorrow) return { today, tomorrow, source: 'zmalet' };
    console.warn('Zmalet timetable: no row near', y, m, d, '- using calculation');
  }
  const opts = { method: s.method, hanafi: s.hanafi };
  return {
    today: computeTimes(y, m, d, s.place.lat, s.place.lng, opts),
    tomorrow: computeTimes(y2, m2, d2, s.place.lat, s.place.lng, opts),
    source: 'calc',
  };
}

// ── online helpers (optional; the times above need no network)
/** City search by name (Open-Meteo geocoding, no key). */
export async function searchCity(q) {
  const u = `https://geocoding-api.open-meteo.com/v1/search?count=8&language=ar&format=json&name=${encodeURIComponent(q.slice(0, 60))}`;
  const d = await getJSON(u, { cache: false });
  return (d.results || []).map((r) => ({
    name: r.name, country: r.country || '', cc: r.country_code || '', admin: r.admin1 || '',
    lat: r.latitude, lng: r.longitude, tz: r.timezone || 'UTC',
  }));
}

/** Place from GPS: coordinates are rounded (about 1 km) before any lookup. */
export function locateMe() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) return reject(new Error('no-geo'));
    navigator.geolocation.getCurrentPosition(async (pos) => {
      const lat = Math.round(pos.coords.latitude * 100) / 100;
      const lng = Math.round(pos.coords.longitude * 100) / 100;
      let name = 'موقعي', country = '', cc = '', admin = '';
      try {
        const g = await getJSON(`https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lng}&localityLanguage=ar`, { cache: false });
        name = g.city || g.locality || g.principalSubdivision || name;
        country = g.countryName || ''; cc = g.countryCode || '';
        admin = g.principalSubdivision && g.principalSubdivision !== name ? g.principalSubdivision : '';
      } catch (e) { console.warn('reverse geocode', e); }
      let tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
      try {
        const w = await getJSON(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}&timezone=auto&forecast_days=1`, { cache: false });
        tz = w.timezone || tz;
      } catch (e) { console.warn('timezone', e); }
      resolve({ name, admin, country, cc, lat, lng, tz });
    }, (err) => reject(err), { enableHighAccuracy: false, timeout: 15000, maximumAge: 6e5 });
  });
}

const WMO = {
  0: 'صافٍ', 1: 'صافٍ غالبًا', 2: 'غائم جزئيًا', 3: 'غائم', 45: 'ضباب', 48: 'ضباب', 51: 'رذاذ', 53: 'رذاذ', 55: 'رذاذ',
  61: 'مطر خفيف', 63: 'مطر', 65: 'مطر غزير', 71: 'ثلج', 73: 'ثلج', 75: 'ثلج كثيف', 80: 'زخات', 81: 'زخات', 82: 'زخات قوية', 95: 'عاصفة رعدية', 96: 'عاصفة رعدية', 99: 'عاصفة رعدية',
};
/** Current weather (Open-Meteo, no key). Fields that the service does not send stay null. */
export async function weather(place) {
  const u = `https://api.open-meteo.com/v1/forecast?latitude=${place.lat}&longitude=${place.lng}`
    + '&current=temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,weather_code,is_day&timezone=auto';
  const d = await getJSON(u, { maxAgeH: 0.5 });
  const c = d.current || {};
  if (typeof c.temperature_2m !== 'number') throw new Error('weather: no temperature');
  const num = (v) => (typeof v === 'number' ? Math.round(v) : null);
  return {
    temp: Math.round(c.temperature_2m),
    feels: num(c.apparent_temperature),
    humidity: num(c.relative_humidity_2m),
    wind: num(c.wind_speed_10m),
    code: c.weather_code,
    isDay: c.is_day !== 0,
    text: WMO[c.weather_code] || '',
    at: typeof c.time === 'string' ? c.time.slice(11, 16) : '',
  };
}

// ── Hijri date (Umm al-Qura), from the browser's own calendar data
export function hijri(date = new Date(), tz) {
  try {
    return new Intl.DateTimeFormat('ar-SA-u-ca-islamic-umalqura-nu-latn', { timeZone: tz, weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(date);
  } catch {
    return '';
  }
}
export function gregorian(date = new Date(), tz) {
  return new Intl.DateTimeFormat('ar-DZ-u-nu-latn', { timeZone: tz, day: 'numeric', month: 'long', year: 'numeric' }).format(date);
}

