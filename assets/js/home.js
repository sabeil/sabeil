// الصفحة الرئيسية: لوحة المواقيت — المدينة والطقس، الساعة، الصلاة القادمة مع
// شريط التقدّم، التاريخ الهجري والميلادي، بطاقات الصلوات الست، حديث اليوم،
// خلفية تتغيّر مع وقت الصلاة، ووضع «شاشة الصلاة».
// كل الأوقات تُحسب في المتصفح؛ لا يُكتب أي وقت أو تاريخ أو طقس يدويًا.
import { h, $, clear, oicon, topNav, store, toast, copyText, registerSW, footer } from './core.js';
import {
  PRAYERS, getSettings, timesForPlace, isZmalet, methodById, fmtTime, weather, searchCity, locateMe,
  METHODS, methodForCountry, DEFAULT_IQAMA, DEFAULT_PLACE,
} from './prayer.js';
import { todayParts, nextEvent as nextOccasion } from './hijri.js';
import { dailyHadith, gradeOf } from './hadith-data.js';
import { applyPalette, savePhase, themePicker, ramadanAuto, activeTheme, chosenTheme } from './themes.js';

const OBLIGATORY = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];
const AR = Object.fromEntries(PRAYERS.map((p) => [p.k, p.ar]));
const MIN = 60000;

let S = getSettings();
let T = null; // { yesterday, today, tomorrow }
const prefs = () => ({
  bg: store.get('bgMode', 'auto'),
  weather: store.get('showWeather', true),
  hadith: store.get('showHadith', true),
  notify: store.get('notifyBefore', null),
  wake: store.get('wakeLock', false),
  calm: store.get('reduceMotion', false),
  scale: store.get('fontScale', 1),
});
let P = prefs();

// digits: Latin (like the app) or Arabic-Indic, chosen in the settings
const AR_DIGITS = '٠١٢٣٤٥٦٧٨٩';
const D = (s) => (S.digits === 'arab' ? String(s).replace(/\d/g, (d) => AR_DIGITS[d]) : String(s));
const two = (n) => String(n).padStart(2, '0');
const fmtT = (date) => D(fmtTime(date, S.place.tz, S.h24).replace(/\s?AM$/i, ' ص').replace(/\s?PM$/i, ' م'));

function applyLook() {
  const root = document.documentElement;
  applyPalette();
  root.classList.toggle('calm', !!P.calm);
  root.style.setProperty('--scale', String(P.scale || 1));
}

// ── top navigation (fullscreen prayer screen + settings on this page)
const screenBtn = h('button', { class: 'nav-icon', 'aria-label': 'وضع شاشة الصلاة', title: 'وضع شاشة الصلاة', onclick: () => toggleScreen() }, oicon('fullscreen'));
topNav({ tools: [screenBtn], onSettings: () => openSettings() });

// ── background: two layers that cross-fade when the time of day changes
const layers = [$('#bgA'), $('#bgB')];
let front = 0;
let shownBg = '';
// photo + colour tint for each part of the day
const LOOK = {
  fajr: { img: 4, tint: 'fajr' }, sunrise: { img: 3, tint: 'sunrise' }, dhuhr: { img: 1, tint: 'dhuhr' },
  asr: { img: 1, tint: 'asr' }, maghrib: { img: 2, tint: 'maghrib' }, isha: { img: 4, tint: 'isha' },
};
function setBackground(phase) {
  const fixed = P.bg !== 'auto' ? { img: Number(P.bg), tint: 'fixed' } : LOOK[phase];
  const key = `${fixed.img}-${fixed.tint}`;
  if (key === shownBg) return;
  const first = !shownBg;
  shownBg = key;
  const next = layers[1 - front];
  next.className = `bg-layer b${fixed.img}`;
  document.body.dataset.phase = fixed.tint;
  const show = () => { next.classList.add('on'); layers[front].classList.remove('on'); front = 1 - front; };
  if (first) { show(); return; }
  const img = new Image(); // wait for the photo so the fade does not show an empty layer
  img.onload = img.onerror = () => requestAnimationFrame(show);
  img.src = `assets/img/bg${fixed.img}.jpg`;
}

/** When the current part of the day ends (the next prayer time). */
function phaseEnd(now) {
  const t = T.today;
  const marks = [t.fajr, t.sunrise, new Date(t.sunrise.getTime() + 90 * MIN), t.asr, t.maghrib, t.isha].filter((d) => d > now);
  return marks[0] || T.tomorrow.fajr;
}

function phaseAt(now) {
  const t = T.today;
  if (now < t.fajr) return 'isha';
  if (now < t.sunrise) return 'fajr';
  if (now < new Date(t.sunrise.getTime() + 90 * MIN)) return 'sunrise';
  if (now < t.asr) return 'dhuhr';
  if (now < t.maghrib) return 'asr';
  if (now < t.isha) return 'maghrib';
  return 'isha';
}

// ── prayer icons (one drawing style: 48×48, round strokes)
const PICON = {
  fajr: ['M27 9a10.5 10.5 0 1 0 9.5 15.2A8.5 8.5 0 0 1 27 9z', 'M37 8v4', 'M35 10h4', 'M14 13v3', 'M12.5 14.5h3', 'M6 38h36', 'M13 43h22'],
  sunrise: ['M6 34h36', 'M14.5 34a9.5 9.5 0 0 1 19 0', 'M24 15v4', 'M12 21l2.6 2.6', 'M36 21l-2.6 2.6', 'M7 28h3', 'M38 28h3', 'M20.5 42l3.5-3.5 3.5 3.5'],
  dhuhr: ['M24 16.5a7.5 7.5 0 1 0 0 15 7.5 7.5 0 0 0 0-15z', 'M24 6v4', 'M24 38v4', 'M6 24h4', 'M38 24h4', 'M11.3 11.3l2.8 2.8', 'M33.9 33.9l2.8 2.8', 'M36.7 11.3l-2.8 2.8', 'M14.1 33.9l-2.8 2.8'],
  asr: ['M19 13a7 7 0 1 0 0 14 7 7 0 0 0 0-14z', 'M19 4v3', 'M7 20H4', 'M10.5 11.5 8.4 9.4', 'M27.5 11.5l2.1-2.1', 'M30 26l9 9', 'M26 31l7 7', 'M6 40h36'],
  maghrib: ['M8 30h32', 'M14.5 30a9.5 9.5 0 0 1 19 0', 'M24 12v4', 'M12 18l2.6 2.6', 'M36 18l-2.6 2.6', 'M13 35h22', 'M18 39.5h12', 'M20.5 43l3.5 3.5 3.5-3.5'],
  isha: ['M25 8a13 13 0 1 0 13 18.7A10.5 10.5 0 0 1 25 8z', 'M36 9v4.5', 'M33.8 11.2h4.5', 'M41 18v3', 'M39.5 19.5h3', 'M12 37l.01 0'],
};
const SVGNS = 'http://www.w3.org/2000/svg';
function svgOf(paths, size, view = 48, cls = '') {
  const svg = document.createElementNS(SVGNS, 'svg');
  for (const [k, v] of Object.entries({ viewBox: `0 0 ${view} ${view}`, width: size, height: size, 'aria-hidden': 'true', fill: 'none', stroke: 'currentColor', 'stroke-width': view === 48 ? 2 : 1.6, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', class: cls })) svg.setAttribute(k, v);
  for (const d of paths) { const p = document.createElementNS(SVGNS, 'path'); p.setAttribute('d', d); svg.append(p); }
  return svg;
}
const prayerIcon = (k, size = 44) => svgOf(PICON[k], size, 48, 'picon');

/** Animated weather drawing (gentle; stops when motion is reduced). */
function weatherIcon(code, isDay) {
  const svg = document.createElementNS(SVGNS, 'svg');
  for (const [k, v] of Object.entries({ viewBox: '0 0 64 64', width: 64, height: 64, 'aria-hidden': 'true', class: 'wx-icon', fill: 'none', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'stroke-width': 2.2 })) svg.setAttribute(k, v);
  const add = (tag, attrs, parent = svg) => { const e = document.createElementNS(SVGNS, tag); for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); parent.append(e); return e; };
  const group = (cls) => add('g', { class: cls });
  const sun = (cx, cy, r) => {
    const g = group('wx-sun');
    add('circle', { cx, cy, r, class: 'wx-gold' }, g);
    const rays = add('g', { class: 'wx-rays' }, g);
    rays.style.transformOrigin = `${cx}px ${cy}px`;
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4; const r1 = r + 5; const r2 = r + 9;
      add('path', { d: `M${cx + r1 * Math.cos(a)} ${cy + r1 * Math.sin(a)}L${cx + r2 * Math.cos(a)} ${cy + r2 * Math.sin(a)}`, class: 'wx-gold' }, rays);
    }
  };
  const moon = (cx, cy) => {
    const g = group('wx-moon');
    add('path', { d: `M${cx + 4} ${cy - 13}a13 13 0 1 0 10 19 10.5 10.5 0 0 1-10-19z`, class: 'wx-ivory' }, g);
    add('path', { d: `M${cx + 15} ${cy - 12}v4M${cx + 13} ${cy - 10}h4`, class: 'wx-gold wx-twinkle' }, g);
  };
  const cloud = (dx = 0, dy = 0, cls = 'wx-cloud') => {
    const g = group(cls);
    add('path', { d: `M${18 + dx} ${48 + dy}h28a9 9 0 0 0 0-18 13 13 0 0 0-25-2 8 8 0 0 0-3 20z`, class: 'wx-ivory wx-fill' }, g);
    return g;
  };
  const c = Number(code);
  if (c <= 1) { if (isDay) sun(32, 32, 10); else moon(28, 32); }
  else if (c === 2) { if (isDay) sun(24, 24, 8); else moon(22, 26); cloud(4, 4); }
  else if (c === 3 || c === 45 || c === 48) { cloud(-4, -4, 'wx-cloud wx-back'); cloud(4, 4); }
  else if (c >= 71 && c <= 77) { cloud(0, -6); const g = group('wx-snow'); for (const x of [22, 32, 42]) add('circle', { cx: x, cy: 54, r: 1.6, class: 'wx-ivory wx-fill' }, g); }
  else if (c >= 95) { cloud(0, -6); add('path', { d: 'M33 44l-5 9h7l-4 8', class: 'wx-gold' }); }
  else if (c >= 51) { cloud(0, -6); const g = group('wx-rain'); for (const x of [22, 32, 42]) add('path', { d: `M${x} 50l-3 7`, class: 'wx-sky' }, g); }
  else { if (isDay) sun(32, 32, 10); else moon(28, 32); }
  return svg;
}

// ══ layout ═══════════════════════════════════════════════════════════════
// right column: city + weather
const cityName = h('h2', { class: 'city', id: 'city-name' });
const region = h('p', { class: 'region' });
const wxBox = h('div', { class: 'wx', 'aria-live': 'polite' });
$('#loc').append(
  h('p', { class: 'eyebrow' }, oicon('pin', 18), 'موقعك'),
  cityName, region,
  h('div', { class: 'loc-actions' },
    h('button', { class: 'ghost-btn', onclick: () => openCity() }, oicon('pin', 18), 'تغيير المدينة'),
    h('button', { class: 'ghost-btn', onclick: () => useMyLocation() }, oicon('locate', 18), 'موقعي')),
  wxBox,
);

// center column: greeting, clock, next prayer
const greet = h('p', { class: 'greet' });
const clkHM = h('span', { class: 'hm' });
const clkS = h('span', { class: 'sec' });
const clkAP = h('span', { class: 'ap' });
const nextName = h('span', { class: 'nx-name' });
const nextTime = h('span', { class: 'nx-time' });
const nextIcon = h('span', { class: 'nx-icon' });
const nextLabel = h('p', { class: 'nx-label' });
const countEl = h('div', { class: 'count', 'aria-hidden': 'true' });
const countSr = h('span', { class: 'sr-only' });
const bar = h('div', { class: 'bar-fill' });
const barDot = h('div', { class: 'bar-dot' });
const barTrack = h('div', { class: 'bar', role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': '100', 'aria-label': 'الوقت المنقضي بين الصلاتين' }, bar, barDot);
const barFrom = h('span', {});
const barTo = h('span', {});
const nextBox = h('div', { class: 'next' },
  h('p', { class: 'eyebrow center' }, 'الصلاة القادمة'),
  h('div', { class: 'nx-head' }, nextIcon, nextName, h('span', { class: 'nx-dot', 'aria-hidden': 'true' }, '•'), nextTime),
  nextLabel, countEl, countSr,
  barTrack,
  h('div', { class: 'bar-ends' }, barFrom, barTo),
);
$('#now').append(
  greet,
  h('p', { class: 'eyebrow center' }, 'الوقت المحلي الآن'),
  h('div', { class: 'clock', dir: 'ltr', role: 'timer', 'aria-live': 'off' }, clkHM, clkS, clkAP),
  nextBox,
);

// left column: Hijri + Gregorian date (opens the calendar)
const wd = h('p', { class: 'cal-wd' });
const hd = h('span', { class: 'cal-num' });
const hm = h('p', { class: 'cal-month' });
const gd = h('p', { class: 'cal-greg' });
const occ = h('p', { class: 'cal-occ' });
const star8 = svgOf(['M24 3l5.5 7.3 9 1.2-1.2 9L45 24l-7.7 3.5 1.2 9-9 1.2L24 45l-5.5-7.3-9-1.2 1.2-9L3 24l7.7-3.5-1.2-9 9-1.2z'], 120, 48, 'cal-star');
$('#cal').append(
  h('p', { class: 'eyebrow' }, oicon('calendar', 18), 'التاريخ'),
  wd,
  h('div', { class: 'cal-frame' }, star8, hd),
  hm, gd, occ,
);

// contextual shortcuts (adhkar, continue reading, Friday, Ramadan)
const ctx = $('#context');

// prayer cards
const cards = {};
for (const p of PRAYERS) {
  const t = h('div', { class: 'pc-time', dir: 'ltr' });
  const iq = h('div', { class: 'pc-iq' });
  const badge = h('span', { class: 'pc-badge' });
  const root = h('article', { class: 'pc' + (p.k === 'sunrise' ? ' solar' : ''), 'aria-label': p.ar },
    badge, h('div', { class: 'pc-icon' }, prayerIcon(p.k)), h('h3', { class: 'pc-name' }, p.ar), t, iq);
  cards[p.k] = { root, t, iq, badge };
  $('#prayers').append(root);
}
const timesSrc = h('p', { class: 'times-src' });
$('#prayers').after(timesSrc);

// Hadith of the day
const daily = $('#daily');
async function loadHadith() {
  if (!P.hadith) { daily.hidden = true; return; }
  daily.hidden = false;
  clear(daily).append(hadithHead(), h('div', { class: 'skeleton' }, h('span', {}), h('span', {}), h('span', { class: 'short' })));
  let d = null;
  try { d = await dailyHadith(); } catch (e) { console.warn('daily hadith', e); }
  clear(daily).append(hadithHead());
  if (!d) {
    daily.append(h('div', { class: 'hd-fail' }, h('p', {}, 'تعذّر تحميل حديث اليوم. تحقّق من الاتصال.'),
      h('button', { class: 'ghost-btn', onclick: loadHadith }, oicon('refresh', 18), 'إعادة المحاولة')));
    return;
  }
  const g = gradeOf(d.coll, []);
  const key = `${d.coll}:${d.n}`;
  const isFav = () => store.get('hadithFavs', []).some((f) => f.key === key);
  const favBtn = h('button', { class: 'act', 'aria-pressed': String(isFav()) }, oicon('star', 18), h('span', {}, isFav() ? 'في المفضلة' : 'حفظ في المفضلة'));
  favBtn.addEventListener('click', () => {
    const list = store.get('hadithFavs', []);
    const i = list.findIndex((f) => f.key === key);
    if (i >= 0) list.splice(i, 1); else list.unshift({ key, coll: d.coll, n: d.n, text: d.text.slice(0, 220) });
    store.set('hadithFavs', list.slice(0, 500));
    favBtn.setAttribute('aria-pressed', String(i < 0));
    favBtn.lastChild.textContent = i < 0 ? 'في المفضلة' : 'حفظ في المفضلة';
    toast(i < 0 ? 'أضيف إلى المفضلة' : 'أزيل من المفضلة');
  });
  const full = `${d.text}\n\n${d.ref}`;
  daily.append(
    h('p', { class: 'hd-intro' }, 'قال رسول الله ﷺ'),
    h('blockquote', { class: 'hd-text' + (d.body.length < 110 ? ' short' : '') }, `«${d.body}»`),
    h('div', { class: 'hd-foot' },
      h('p', { class: 'hd-ref' }, h('span', {}, d.ref), h('span', { class: `grade ${g.cat}` }, g.label)),
      h('div', { class: 'hd-actions' },
        h('button', { class: 'act', onclick: async () => { try { await navigator.clipboard.writeText(full); toast('تم نسخ الحديث'); } catch { copyText(full); } } }, oicon('copy', 18), h('span', {}, 'نسخ')),
        h('button', { class: 'act', onclick: () => shareHadith(full) }, oicon('share', 18), h('span', {}, 'مشاركة')),
        favBtn,
        h('a', { class: 'act', href: `hadith.html?c=${d.coll}&n=${d.n}` }, oicon('book', 18), h('span', {}, 'في مكتبة الحديث')),
      ),
    ),
  );
}
function hadithHead() {
  return h('header', { class: 'hd-head' }, h('span', { class: 'hd-ic' }, oicon('book', 26)), h('h2', { id: 'daily-title' }, 'حديث اليوم'), h('span', { class: 'hd-rule', 'aria-hidden': 'true' }));
}
async function shareHadith(text) {
  if (navigator.share) {
    try { await navigator.share({ title: 'حديث اليوم — سبيل', text }); return; } catch (e) { if (e.name === 'AbortError') return; console.warn('share', e); }
  }
  try { await navigator.clipboard.writeText(text); toast('لا تدعم هذه الصفحة المشاركة هنا، فنسخنا الحديث'); } catch { toast('تعذّرت المشاركة'); }
}

// ══ data → screen ═══════════════════════════════════════════════════════
function regionText(p) {
  const admin = p.admin || (p.name === DEFAULT_PLACE.name ? DEFAULT_PLACE.admin : '');
  return [admin, p.country].filter(Boolean).join('، ');
}

function renderPlace() {
  cityName.textContent = S.place.name;
  region.textContent = regionText(S.place);
  document.title = `${S.place.name} | سبيل - Sabeil`;
}

let wxToken = 0;
function renderWeather() {
  if (!P.weather) { wxBox.hidden = true; return; }
  wxBox.hidden = false;
  const token = ++wxToken; // a slow answer for an older city is dropped
  clear(wxBox).append(h('div', { class: 'skeleton wx-skel' }, h('span', {}), h('span', { class: 'short' })));
  weather(S.place).then((w) => {
    if (token !== wxToken) return;
    const facts = [];
    if (w.feels != null) facts.push(h('span', {}, 'الإحساس ', h('b', {}, D(`${w.feels}°`))));
    if (w.humidity != null) facts.push(h('span', {}, oicon('drop', 16), 'الرطوبة ', h('b', {}, D(`${w.humidity}%`))));
    if (w.wind != null) facts.push(h('span', {}, oicon('wind', 16), 'الرياح ', h('b', {}, D(`${w.wind} كم/س`))));
    clear(wxBox).append(
      h('div', { class: 'wx-main' }, weatherIcon(w.code, w.isDay),
        h('div', {}, h('div', { class: 'wx-temp', dir: 'ltr' }, D(`${w.temp}°C`)), h('div', { class: 'wx-text' }, w.text || '—'))),
      facts.length ? h('div', { class: 'wx-facts' }, ...facts) : null,
      w.at ? h('p', { class: 'wx-at' }, 'آخر تحديث ', D(w.at), ' · Open-Meteo') : null,
    );
  }).catch((e) => {
    if (token !== wxToken) return;
    console.warn('weather', e);
    clear(wxBox).append(h('div', { class: 'wx-fail' }, h('p', {}, 'بيانات الطقس غير متاحة حالياً.'),
      h('button', { class: 'ghost-btn small', onclick: renderWeather }, oicon('refresh', 16), 'إعادة المحاولة')));
  });
}

function renderDate(now) {
  const p = todayParts(S.place.tz, S.digits, now);
  wd.textContent = p.weekday;
  hd.textContent = p.day;
  hm.textContent = p.monthYear;
  gd.textContent = p.greg;
  const ev = nextOccasion(p.utc, 60);
  occ.textContent = ev ? `${ev.name} بعد ${D(ev.inDays)} ${ev.inDays === 1 ? 'يوم' : ev.inDays === 2 ? 'يومين' : ev.inDays <= 10 ? 'أيام' : 'يومًا'}` : '';
  $('#cal').setAttribute('aria-label', `التاريخ: ${p.weekday} ${p.day} ${p.monthYear}، ${p.greg}. افتح التقويم الهجري`);
  return p;
}

function renderCards() {
  for (const p of PRAYERS) {
    const c = cards[p.k];
    c.t.textContent = fmtT(T.today[p.k]);
    const m = S.iqama[p.k];
    c.iq.textContent = p.k === 'sunrise' ? 'شروق الشمس' : m ? `الإقامة ${fmtT(new Date(T.today[p.k].getTime() + m * MIN))}` : '';
  }
  timesSrc.textContent = T.source === 'zmalet'
    ? 'المواقيت الرسمية المحلية لزمالة الأمير عبد القادر (نفس جدول تطبيق سبيل)'
    : `مواقيت محسوبة: ${methodById(S.method).name}${S.hanafi ? '، العصر على المذهب الحنفي' : ''}`;
}

function renderContext(parts, now) {
  clear(ctx);
  const chip = (href, ic, text) => h('a', { class: 'ctx', href }, oicon(ic, 18), text);
  const t = T.today;
  if (now >= t.fajr && now < t.dhuhr) ctx.append(chip('adhkar.html?g=morning', 'adhkar', 'أذكار الصباح'));
  else if (now >= t.asr && now < t.isha) ctx.append(chip('adhkar.html?g=evening', 'adhkar', 'أذكار المساء'));
  else if (now >= t.isha || now < t.fajr) ctx.append(chip('adhkar.html?g=sleep', 'adhkar', 'أذكار النوم'));
  if (parts.friday) {
    ctx.append(h('span', { class: 'ctx gold' }, oicon('star', 18), 'جمعة مباركة'), chip('quran.html?s=18', 'quran', 'سورة الكهف'));
  }
  const last = store.get('quranLast');
  if (last && last.s) ctx.append(chip(`quran.html?s=${Number(last.s)}#a${Number(last.a) || 1}`, 'book', `متابعة القراءة: ${last.name || ''} — الآية ${D(last.a || 1)}`));
  if (parts.h.m === 9) {
    ramadan.hidden = false;
    ctx.prepend(h('span', { class: 'ctx gold' }, oicon('moon', 18), 'رمضان كريم'), ramadan);
  }
  ctx.hidden = !ctx.childElementCount;
}
const ramadan = h('span', { class: 'ctx', hidden: true });

// ── the next prayer, the previous one, and the "adhan now" window
function timeline() {
  const seq = [{ k: 'isha', at: T.yesterday.isha, day: -1 }];
  for (const k of OBLIGATORY) seq.push({ k, at: T.today[k], day: 0 });
  seq.push({ k: 'fajr', at: T.tomorrow.fajr, day: 1 });
  return seq;
}
function state(now) {
  const seq = timeline();
  const i = seq.findIndex((e) => e.at > now);
  const next = seq[i];
  const prev = seq[i - 1];
  const wait = (S.iqama[prev.k] || 10) * MIN; // the iqama, or ten minutes when none is set
  const calling = now - prev.at < wait ? { ...prev, iqama: S.iqama[prev.k] ? new Date(prev.at.getTime() + S.iqama[prev.k] * MIN) : null } : null;
  return { next, prev, calling };
}

const fmtDur = (ms) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  return D([Math.floor(s / 3600), Math.floor((s % 3600) / 60), s % 60].map(two).join(':'));
};
const spokenDur = (ms) => {
  const m = Math.max(0, Math.round(ms / MIN));
  const hh = Math.floor(m / 60); const mm = m % 60;
  return [hh ? `${hh} ساعة` : '', mm ? `${mm} دقيقة` : ''].filter(Boolean).join(' و') || 'أقل من دقيقة';
};

let lastDay = '';
let lastNextKey = '';
let lastPhase = '';
let lastMinute = -1;
let dateParts = null;
const fired = new Set();
const live = $('#sr-live');

function tick() {
  const now = new Date();
  const day = new Intl.DateTimeFormat('en-CA', { timeZone: S.place.tz }).format(now);
  if (day !== lastDay) { // first run, midnight, a new city or a woken-up tab
    lastDay = day;
    T = timesForPlace(S, now);
    T.yesterday = timesForPlace(S, new Date(now.getTime() - 864e5)).today;
    renderCards();
    dateParts = renderDate(now);
    lastNextKey = '';
    lastMinute = -1;
  }

  // clock (only the text that changes)
  const f = new Intl.DateTimeFormat(S.h24 ? 'en-GB' : 'en-US', { timeZone: S.place.tz, hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: !S.h24 }).formatToParts(now);
  const g = (t) => f.find((x) => x.type === t)?.value || '';
  clkHM.textContent = D(`${g('hour')}:${g('minute')}`);
  clkS.textContent = S.showSec ? D(`:${g('second')}`) : '';
  clkAP.textContent = S.h24 ? '' : (g('dayPeriod').toUpperCase() === 'AM' ? 'ص' : 'م');

  const st = state(now);
  const { next, prev, calling } = st;
  const nextKey = `${next.k}${next.day}`;
  if (nextKey !== lastNextKey) {
    lastNextKey = nextKey;
    nextName.textContent = AR[next.k];
    nextTime.textContent = fmtT(next.at) + (next.day === 1 ? ' (غدًا)' : '');
    clear(nextIcon).append(prayerIcon(next.k, 34));
    barFrom.textContent = `${AR[prev.k]} ${fmtT(prev.at)}`;
    barTo.textContent = `${AR[next.k]} ${fmtT(next.at)}`;
    for (const p of PRAYERS) {
      const c = cards[p.k];
      const isNext = p.k === next.k;
      c.root.classList.toggle('next', isNext);
      c.root.classList.toggle('past', !isNext && next.day === 0 && T.today[p.k] <= now);
      c.badge.textContent = isNext ? (next.day === 1 ? 'القادمة · غدًا' : 'الصلاة القادمة') : '';
    }
  }

  // "adhan now" window, then the countdown to the next adhan
  if (calling) {
    nextBox.classList.add('calling');
    nextLabel.textContent = `حان الآن موعد أذان ${AR[calling.k]}`;
    if (calling.iqama && calling.iqama > now) {
      countEl.textContent = fmtDur(calling.iqama - now);
      countSr.textContent = `متبقي على الإقامة ${spokenDur(calling.iqama - now)}`;
    } else { countEl.textContent = fmtDur(next.at - now); countSr.textContent = ''; }
  } else {
    nextBox.classList.remove('calling');
    nextLabel.textContent = `متبقي على أذان ${AR[next.k]}`;
    countEl.textContent = fmtDur(next.at - now);
  }
  nextBox.classList.toggle('soon', !calling && next.at - now <= 10 * MIN);
  if (calling && calling.iqama && calling.iqama > now) nextLabel.textContent = `حان الآن موعد أذان ${AR[calling.k]} — متبقي على الإقامة`;

  const span = next.at - prev.at;
  const pct = Math.min(100, Math.max(0, ((now - prev.at) / span) * 100));
  bar.style.width = `${pct}%`;
  barDot.style.insetInlineStart = `${pct}%`;

  const minute = Math.floor(now / MIN);
  if (minute !== lastMinute) { // once a minute: screen-reader text, background, shortcuts
    lastMinute = minute;
    barTrack.setAttribute('aria-valuenow', String(Math.round(pct)));
    barTrack.setAttribute('aria-valuetext', `${Math.round(pct)}% من الوقت بين ${AR[prev.k]} و${AR[next.k]}`);
    if (!calling) countSr.textContent = `متبقي على أذان ${AR[next.k]} ${spokenDur(next.at - now)}`;
    greet.textContent = greeting(now, dateParts);
    renderContext(dateParts, now);
    if (dateParts.h.m === 9) {
      const iftar = T.today.maghrib > now ? T.today.maghrib : null;
      const imsak = T.today.fajr > now ? T.today.fajr : T.tomorrow.fajr;
      ramadan.textContent = iftar ? `على الإفطار (المغرب) ${spokenDur(iftar - now)}` : `على الإمساك (الفجر) ${spokenDur(imsak - now)}`;
    }
    const phase = phaseAt(now);
    if (phase !== lastPhase) {
      lastPhase = phase; setBackground(phase);
      savePhase(phase, phaseEnd(now)); applyPalette(); // theme «حسب وقت الصلاة»
    }
  }

  // a prayer has just come in: tell screen readers once
  if (calling && !fired.has(`live-${calling.k}-${+calling.at}`)) {
    fired.add(`live-${calling.k}-${+calling.at}`);
    live.textContent = `حان الآن موعد أذان ${AR[calling.k]}`;
  }
  notify(next, now);
}

function greeting(now, parts) {
  if (parts?.friday) return 'جمعة مباركة، تقبّل الله طاعتكم';
  const hr = Number(new Intl.DateTimeFormat('en-GB', { timeZone: S.place.tz, hour: '2-digit', hour12: false }).format(now));
  if (hr >= 4 && hr < 12) return 'صباح الخير، طاب يومك بذكر الله';
  if (hr >= 12 && hr < 17) return 'طاب يومك بذكر الله';
  return 'مساء الخير، تقبّل الله طاعتكم';
}

// browser notifications (only while this page is open; asked for only from the settings)
function notify(next, now) {
  const before = P.notify;
  if (before == null || !('Notification' in window) || Notification.permission !== 'granted') return;
  const at = next.at.getTime() - before * MIN;
  const key = `n-${next.k}-${+next.at}`;
  if (now >= at && now < next.at.getTime() + MIN && !fired.has(key)) {
    fired.add(key);
    const body = before ? `بعد ${before} دقائق يحين أذان ${AR[next.k]} (${fmtTime(next.at, S.place.tz, S.h24)})` : `حان الآن موعد أذان ${AR[next.k]}`;
    try { new Notification('سبيل - Sabeil', { body, icon: 'assets/img/icon-192.png', tag: key }); } catch (e) { console.warn('notification', e); }
  }
}

// one timer, aligned to the second; re-checked when the tab comes back
let timer = 0;
function schedule() {
  clearTimeout(timer);
  timer = setTimeout(() => { tick(); schedule(); }, 1000 - (Date.now() % 1000) + 5);
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) { lastDay = ''; tick(); schedule(); } });

function refreshAll() {
  S = getSettings(); P = prefs(); applyLook();
  lastDay = ''; shownBg = ''; lastPhase = '';
  renderPlace(); renderWeather(); tick();
}

// ══ prayer screen (fullscreen) ══════════════════════════════════════════
let wakeLock = null;
const exitBtn = h('button', { class: 'screen-exit', 'aria-label': 'الخروج من وضع شاشة الصلاة', onclick: () => toggleScreen(false) }, oicon('exitFull', 22), h('span', {}, 'خروج'));
document.body.append(exitBtn);
async function toggleScreen(on = !document.body.classList.contains('screen')) {
  document.body.classList.toggle('screen', on);
  screenBtn.setAttribute('aria-pressed', String(on));
  if (on) {
    try { if (document.documentElement.requestFullscreen && !document.fullscreenElement) await document.documentElement.requestFullscreen({ navigationUI: 'hide' }); }
    catch (e) { console.warn('fullscreen', e); toast('المتصفح لا يسمح بملء الشاشة هنا، فعرضنا وضع الشاشة داخل الصفحة'); }
    if (P.wake && 'wakeLock' in navigator) {
      try { wakeLock = await navigator.wakeLock.request('screen'); } catch (e) { console.warn('wake lock', e); }
    }
    exitBtn.focus({ preventScroll: true });
  } else {
    if (document.fullscreenElement) { try { await document.exitFullscreen(); } catch (e) { console.warn('exit fullscreen', e); } }
    if (wakeLock) { wakeLock.release().catch((e) => console.warn('wake release', e)); wakeLock = null; }
    screenBtn.focus();
  }
}
document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && document.body.classList.contains('screen')) toggleScreen(false); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && document.body.classList.contains('screen') && !document.fullscreenElement) toggleScreen(false); });

// ══ dialogs: city picker and settings ═══════════════════════════════════
const shade = h('div', { class: 'panel-shade', hidden: true });
document.body.append(shade);
let openPanel = null;
let returnFocus = null;
function showPanel(panel) {
  closePanel();
  returnFocus = document.activeElement;
  openPanel = panel;
  panel.hidden = false; shade.hidden = false;
  requestAnimationFrame(() => { panel.classList.add('open'); shade.classList.add('open'); });
  setTimeout(() => panel.querySelector('input,select,button')?.focus({ preventScroll: true }), 60);
}
function closePanel() {
  if (!openPanel) return;
  const p = openPanel; openPanel = null;
  p.classList.remove('open'); shade.classList.remove('open');
  setTimeout(() => { p.hidden = true; shade.hidden = true; }, 260);
  if (returnFocus && returnFocus.focus) returnFocus.focus();
}
shade.addEventListener('click', closePanel);
document.addEventListener('keydown', (e) => {
  if (!openPanel) return;
  if (e.key === 'Escape') closePanel();
  if (e.key === 'Tab') {
    const f = [...openPanel.querySelectorAll('a,button,input,select')].filter((x) => !x.disabled && x.offsetParent);
    if (!f.length) return;
    if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
    else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
  }
});
function panelHead(title) {
  return h('div', { class: 'panel-head' }, h('h2', {}, title), h('button', { class: 'nav-icon', 'aria-label': 'إغلاق', onclick: closePanel }, oicon('close')));
}

// city
const cityPanel = h('div', { class: 'panel city-panel', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'اختيار المدينة', hidden: true });
document.body.append(cityPanel);
function openCity() {
  const input = h('input', { type: 'search', placeholder: 'اكتب اسم المدينة…', 'aria-label': 'اسم المدينة', maxlength: 60, autocomplete: 'off' });
  const results = h('div', { class: 'results', 'aria-live': 'polite' });
  let t;
  input.addEventListener('input', () => {
    clearTimeout(t);
    const q = input.value.trim();
    if (q.length < 2) { clear(results); return; }
    t = setTimeout(async () => {
      try {
        const list = await searchCity(q);
        clear(results);
        if (!list.length) results.append(h('p', { class: 'muted' }, 'لا توجد نتائج'));
        for (const c of list) results.append(placeRow(c));
      } catch (e) { console.warn('city search', e); clear(results).append(h('p', { class: 'muted' }, 'تعذّر البحث، تحقّق من الاتصال')); }
    }, 350);
  });
  const saved = store.get('savedPlaces', []);
  clear(cityPanel).append(
    panelHead('المدينة'),
    h('div', { class: 'field-search' }, oicon('pin', 20), input),
    h('div', { class: 'row' },
      h('button', { class: 'pill-btn solid', onclick: () => useMyLocation() }, oicon('locate', 18), 'تحديد موقعي تلقائيًا'),
      h('button', { class: 'pill-btn', onclick: () => setPlace(DEFAULT_PLACE) }, 'زمالة الأمير عبد القادر')),
    results,
    saved.length ? h('h3', { class: 'panel-sub' }, 'مدني المحفوظة') : null,
    ...saved.map((c) => placeRow(c)),
    h('p', { class: 'muted small' }, 'يُحفظ اختيارك على جهازك فقط. عند استعمال موقعك تُقرَّب الإحداثيات إلى حوالي كيلومتر.'),
  );
  showPanel(cityPanel);
}
function placeRow(c) {
  return h('button', { class: 'place-row', onclick: () => setPlace(c) }, oicon('pin', 18),
    h('span', {}, h('b', {}, c.name), h('small', {}, [c.admin, c.country].filter(Boolean).join('، '))));
}
async function useMyLocation() {
  toast('جارٍ تحديد الموقع…');
  try { setPlace(await locateMe()); }
  catch (e) { console.warn('geo', e); toast('تعذر تحديد موقعك تلقائياً، يمكنك اختيار مدينتك يدوياً.'); }
}
function setPlace(p) {
  const place = { name: p.name, admin: p.admin || '', country: p.country || '', cc: p.cc || '', lat: p.lat, lng: p.lng, tz: p.tz };
  store.set('place', place);
  if (!store.get('methodChosen', false)) store.set('method', methodForCountry(place.cc));
  closePanel();
  refreshAll();
  toast('تم: ' + place.name);
}

// settings
const setPanel = h('div', { class: 'panel set-panel', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'الإعدادات', hidden: true });
document.body.append(setPanel);
function sel(label, value, options, onChange) {
  const id = 'f' + Math.random().toString(36).slice(2, 8);
  const s = h('select', { id }, ...options.map(([v, t]) => h('option', { value: v, selected: String(v) === String(value) }, t)));
  s.addEventListener('change', () => onChange(s.value));
  return h('div', { class: 'field' }, h('label', { for: id }, label), s);
}
function toggle(label, value, onChange, hint) {
  const id = 'f' + Math.random().toString(36).slice(2, 8);
  const c = h('input', { type: 'checkbox', id, checked: !!value, role: 'switch' });
  c.addEventListener('change', () => onChange(c.checked));
  return h('div', { class: 'field switch' }, h('label', { for: id }, label, hint ? h('small', {}, hint) : null), c);
}
function openSettings() {
  const save = (k, v) => { store.set(k, v); refreshAll(); };
  const iq = { ...S.iqama };
  const iqRows = OBLIGATORY.map((k) => {
    const v = h('b', { 'aria-live': 'polite' }, D(iq[k]));
    const step = (d) => { iq[k] = Math.min(60, Math.max(0, iq[k] + d)); v.textContent = D(iq[k]); store.set('iqama', iq); S = getSettings(); lastDay = ''; tick(); };
    return h('div', { class: 'stepper' }, h('span', {}, AR[k]),
      h('span', { class: 'row' },
        h('button', { class: 'step', 'aria-label': `إنقاص إقامة ${AR[k]}`, onclick: () => step(-1) }, '−'), v, h('small', {}, 'د'),
        h('button', { class: 'step', 'aria-label': `زيادة إقامة ${AR[k]}`, onclick: () => step(1) }, '+')));
  });
  const saved = store.get('savedPlaces', []);
  const savedBox = h('div', {});
  const drawSaved = () => {
    const list = store.get('savedPlaces', []);
    clear(savedBox).append(...list.map((c, i) => h('div', { class: 'saved-row' },
      h('button', { class: 'linkish', onclick: () => setPlace(c) }, c.name),
      h('button', { class: 'nav-icon small', 'aria-label': `حذف ${c.name}`, onclick: () => { list.splice(i, 1); store.set('savedPlaces', list); drawSaved(); } }, oicon('close', 16)))));
  };
  drawSaved();
  const notifyNote = h('small', { class: 'muted' }, 'التنبيه يعمل ما دامت هذه الصفحة مفتوحة في المتصفح، ولا يصل إذا أُغلقت.');
  clear(setPanel).append(
    panelHead('الإعدادات'),
    h('section', { class: 'set-group' }, h('h3', {}, 'المدينة والموقع'),
      h('p', { class: 'set-now' }, oicon('pin', 18), S.place.name, h('small', {}, regionText(S.place))),
      h('div', { class: 'row' },
        h('button', { class: 'pill-btn', onclick: () => openCity() }, 'اختيار المدينة يدويًا'),
        h('button', { class: 'pill-btn', onclick: () => useMyLocation() }, oicon('locate', 16), 'تحديد الموقع تلقائيًا'),
        h('button', { class: 'pill-btn', onclick: () => {
          const list = store.get('savedPlaces', []);
          if (list.some((c) => c.name === S.place.name && c.lat === S.place.lat)) { toast('المدينة محفوظة من قبل'); return; }
          list.unshift(S.place); store.set('savedPlaces', list.slice(0, 8)); drawSaved(); toast('حُفظت المدينة');
        } }, oicon('plus', 16), 'حفظ المدينة الحالية')),
      saved.length || true ? savedBox : null),
    h('section', { class: 'set-group' }, h('h3', {}, 'الوقت والأرقام'),
      sel('نظام الوقت', S.h24 ? '24' : '12', [['24', '24 ساعة'], ['12', '12 ساعة (ص/م)']], (v) => save('h24', v === '24')),
      toggle('إظهار الثواني', S.showSec, (v) => save('showSec', v)),
      sel('الأرقام', S.digits, [['latn', 'غربية 0123'], ['arab', 'عربية ٠١٢٣']], (v) => save('digits', v))),
    h('section', { class: 'set-group' }, h('h3', {}, 'مواقيت الصلاة'),
      isZmalet(S.place) ? h('p', { class: 'muted small' }, 'في زمالة الأمير عبد القادر نعرض الجدول الرسمي المحلي، فطريقة الحساب ومذهب العصر لا يؤثران هنا. يُستعملان للمدن الأخرى.') : null,
      sel('طريقة الحساب', S.method, METHODS.map((m) => [m.id, m.name]), (v) => { store.set('methodChosen', true); save('method', v); }),
      sel('صلاة العصر', S.hanafi ? 'hanafi' : 'std', [['std', 'الجمهور (المالكي والشافعي والحنبلي)'], ['hanafi', 'الحنفي']], (v) => save('hanafi', v === 'hanafi')),
      h('p', { class: 'muted small' }, 'الإقامة في مسجدك (دقائق بعد الأذان):'),
      h('div', { class: 'steppers' }, ...iqRows),
      h('button', { class: 'linkish', onclick: () => { store.set('iqama', DEFAULT_IQAMA); refreshAll(); openSettings(); toast('أعيدت القيم الافتراضية'); } }, 'إرجاع أوقات الإقامة الافتراضية'),
      'Notification' in window ? sel('التنبيه قبل الأذان', P.notify == null ? 'off' : String(P.notify),
        [['off', 'بدون تنبيه'], ['0', 'عند الأذان'], ['5', 'قبل 5 دقائق'], ['10', 'قبل 10 دقائق'], ['15', 'قبل 15 دقيقة']],
        async (v) => {
          if (v === 'off') { save('notifyBefore', null); return; }
          let perm = Notification.permission;
          if (perm === 'default') { try { perm = await Notification.requestPermission(); } catch (e) { console.warn('permission', e); } }
          if (perm !== 'granted') { toast('لم يسمح المتصفح بالتنبيهات'); save('notifyBefore', null); openSettings(); return; }
          save('notifyBefore', Number(v)); toast('سيصلك التنبيه ما دامت الصفحة مفتوحة');
        }) : null,
      'Notification' in window ? notifyNote : null),
    h('section', { class: 'set-group' }, h('h3', {}, 'ثيم الموقع'),
      h('p', { class: 'muted small' }, 'نفس ثيمات تطبيق سبيل. يُطبَّق الثيم على كل الصفحات.'),
      themePicker(() => toast('تم تغيير الثيم')),
      toggle('ثيم رمضان تلقائيًا', ramadanAuto(), (v) => { store.set('ramadanTheme', v); applyPalette(); }, 'يتحوّل الموقع إلى ثيم رمضان طوال الشهر ثم يعود إلى ثيمك'),
      activeTheme() === 'ramadan' && chosenTheme() !== 'ramadan' ? h('p', { class: 'small theme-note' }, 'رمضان مبارك: ثيم رمضان مفعَّل الآن') : null),
    h('section', { class: 'set-group' }, h('h3', {}, 'المظهر'),
      sel('الخلفية', P.bg, [['auto', 'تلقائية حسب وقت الصلاة'], ['1', 'مسجد الأمير عبد القادر'], ['2', 'الكعبة عند الغروب'], ['3', 'الحرم من خلف القوس'], ['4', 'صحن المسجد ليلًا']], (v) => save('bgMode', v)),
      sel('الصفحات الداخلية', store.get('theme', 'paper'), [['paper', 'فاتح (ورقي)'], ['night', 'داكن (ليلي)']], (v) => save('theme', v)),
      sel('حجم الخط', String(P.scale), [['1', 'عادي'], ['1.08', 'كبير'], ['1.16', 'أكبر']], (v) => save('fontScale', Number(v))),
      toggle('تقليل الحركة', P.calm, (v) => save('reduceMotion', v)),
      toggle('إظهار حالة الطقس', P.weather, (v) => save('showWeather', v)),
      toggle('إظهار حديث اليوم', P.hadith, (v) => { save('showHadith', v); loadHadith(); }),
      'wakeLock' in navigator ? toggle('إبقاء الشاشة مضاءة في وضع شاشة الصلاة', P.wake, (v) => save('wakeLock', v)) : null),
    h('p', { class: 'muted small' }, 'تُحفظ الإعدادات على هذا الجهاز فقط.'),
  );
  showPanel(setPanel);
}

// ══ start ════════════════════════════════════════════════════════════════
applyLook();
document.body.append(footer());
renderPlace();
renderWeather();
tick();
schedule();
loadHadith();
registerSW();
if (location.hash === '#settings') { history.replaceState(null, '', location.pathname + location.search); openSettings(); }
