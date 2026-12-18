// القرآن الكريم: surah index, reader (Hafs, Uthmani script) with optional
// Tafsir al-Muyassar per verse, and listening to reciters from mp3quran.net.
import { h, $, clear, icon, chrome, param, store, getJSON, loading, failed, toast, copyText, normalizeArabic, fmt2 } from './core.js';

const API = 'https://api.alquran.cloud/v1';
const main = $('main');

const tabs = h('div', { class: 'chips', role: 'tablist' });
const view = h('div', {});

function tab(label, on, fn) {
  return h('button', { class: 'chip', role: 'tab', 'aria-pressed': String(on), onclick: (e) => { tabs.querySelectorAll('.chip').forEach((c) => c.setAttribute('aria-pressed', 'false')); e.currentTarget.setAttribute('aria-pressed', 'true'); fn(); } }, label);
}

async function surahList() {
  const d = await getJSON(`${API}/surah`, { maxAgeH: 24 * 365 });
  return d.data;
}

// ── index
async function showIndex() {
  loading(view);
  try {
    const list = await surahList();
    const last = store.get('quranLast');
    const q = h('input', { type: 'search', placeholder: 'ابحث عن سورة…', 'aria-label': 'بحث عن سورة', maxlength: 30 });
    const grid = h('div', { class: 'grid' });
    const render = () => {
      clear(grid);
      const s = normalizeArabic(q.value);
      for (const su of list) {
        if (s && !normalizeArabic(su.name).includes(s) && String(su.number) !== q.value.trim()) continue;
        grid.append(h('a', { class: 'tile', href: `quran.html?s=${su.number}` },
          h('span', { class: 'badge' }, String(su.number)),
          h('span', {}, h('b', {}, su.name.replace(/^سُورَةُ\s*/, 'سورة ')), h('span', {}, `${su.revelationType === 'Meccan' ? 'مكية' : 'مدنية'} · ${su.numberOfAyahs} آية`))));
      }
    };
    q.addEventListener('input', render);
    clear(view).append(
      last ? h('a', { class: 'card tile', href: `quran.html?s=${last.s}#a${last.a}` }, icon('star'), h('span', {}, h('b', {}, 'متابعة القراءة'), h('span', {}, `${last.name} — الآية ${last.a}`))) : null,
      h('div', { class: 'search' }, icon('search', 20), q), grid);
    render();
  } catch (e) { console.warn(e); failed(view, 'تعذّر تحميل فهرس السور.', showIndex); }
}

// ── reader
async function showSurah(n) {
  loading(view, 'جارٍ تحميل السورة…');
  try {
    const [d, list] = await Promise.all([getJSON(`${API}/surah/${n}/quran-uthmani`, { maxAgeH: 24 * 365 }), surahList()]);
    const su = d.data;
    document.title = `${su.name} | سبيل - Sabeil`;
    const head = h('div', { class: 'card ayah-text' }, su.name);
    const box = h('div', { class: 'card' });
    if (n !== 1 && n !== 9) box.append(h('p', { class: 'ayah-text' }, 'بِسۡمِ ٱللَّهِ ٱلرَّحۡمَـٰنِ ٱلرَّحِيمِ'));
    const showTafsir = store.get('tafsir', false);
    let tafsir = null;
    const loadTafsir = async () => {
      if (!tafsir) tafsir = (await getJSON(`${API}/surah/${n}/ar.muyassar`, { maxAgeH: 24 * 365 })).data.ayahs;
      return tafsir;
    };
    const flow = h('p', { class: 'ayah-text' });
    const blocks = h('div', {});
    for (const a of su.ayahs) {
      let text = a.text;
      if (a.numberInSurah === 1 && n !== 1 && n !== 9 && text.startsWith('بِسْمِ')) text = text.split(' ').slice(4).join(' ');
      const num = h('span', { class: 'muted', 'aria-label': `الآية ${a.numberInSurah}` }, ` ﴿${a.numberInSurah}﴾ `);
      const span = h('span', { id: `a${a.numberInSurah}`, tabindex: '0', title: 'اضغط للنسخ أو التفسير' }, text, num);
      span.addEventListener('click', () => ayahMenu(su, a, text, loadTafsir));
      flow.append(span);
      if (showTafsir) blocks.append(h('div', { class: 'card', 'data-a': a.numberInSurah }, h('p', { class: 'ayah-text' }, text, num.cloneNode(true)), h('p', { class: 'hadith-text muted tafsir' }, '…')));
    }
    const prev = list[n - 2];
    const next = list[n];
    const tafsirBtn = h('button', { class: 'chip', 'aria-pressed': String(showTafsir), onclick: () => { store.set('tafsir', !showTafsir); showSurah(n); } }, 'التفسير الميسّر');
    clear(view).append(head,
      h('div', { class: 'row' }, tafsirBtn,
        h('button', { class: 'chip', onclick: () => { listenAsked = true; tabs.children[1].click(); } }, 'استمع للسورة')),
      showTafsir ? blocks : (box.append(flow), box),
      h('div', { class: 'row' },
        prev ? h('a', { class: 'btn', href: `quran.html?s=${n - 1}` }, '→ ', prev.name) : null,
        next ? h('a', { class: 'btn solid', href: `quran.html?s=${n + 1}` }, next.name, ' ←') : null,
        h('a', { class: 'btn', href: 'quran.html' }, 'الفهرس')),
      h('p', { class: 'source-note' }, 'النص: مصحف المدينة برواية حفص (Tanzil عبر AlQuran Cloud). التفسير: التفسير الميسّر (مجمع الملك فهد).'));
    if (showTafsir) {
      const t = await loadTafsir();
      blocks.querySelectorAll('[data-a]').forEach((b) => { b.querySelector('.tafsir').textContent = t[Number(b.dataset.a) - 1]?.text || ''; });
    }
    store.set('quranLast', { s: n, a: 1, name: su.name });
    const target = location.hash && document.getElementById(location.hash.slice(1));
    if (target) target.scrollIntoView({ block: 'center' });
  } catch (e) { console.warn(e); failed(view, 'تعذّر تحميل السورة. تحقّق من الاتصال.', () => showSurah(n)); }
}

function ayahMenu(su, a, text, loadTafsir) {
  store.set('quranLast', { s: su.number, a: a.numberInSurah, name: su.name });
  const ref = `${su.name} — الآية ${a.numberInSurah}`;
  const tBox = h('p', { class: 'hadith-text muted' });
  const sheet = h('div', { class: 'sheet paper open', role: 'dialog', 'aria-label': ref },
    h('div', { class: 'grip' }),
    h('p', { class: 'ayah-text' }, text),
    h('p', { class: 'muted' }, ref),
    h('div', { class: 'row' },
      h('button', { class: 'btn', onclick: () => copyText(`﴿${text}﴾ [${ref}]`) }, icon('copy', 18), 'نسخ'),
      h('button', { class: 'btn', onclick: async () => { tBox.textContent = '…'; try { tBox.textContent = (await loadTafsir())[a.numberInSurah - 1].text; } catch { tBox.textContent = 'تعذّر تحميل التفسير'; } } }, 'التفسير الميسّر'),
      h('button', { class: 'btn solid', onclick: () => close() }, 'إغلاق')),
    tBox);
  const bd = h('div', { class: 'sheet-backdrop open', onclick: () => close() });
  const close = () => { sheet.remove(); bd.remove(); };
  document.body.append(bd, sheet);
  toast('تم حفظ موضع القراءة');
}

// ── listen (mp3quran.net): reciter photos + full player
// Photos are stored on this site (assets/img/reciters/<mp3quran id>.webp, built by
// tools/build_reciter_photos.py from the app's list); a reciter without one gets
// the first letter of his name.
const NS = 'http://www.w3.org/2000/svg';
const PI = {
  next: 'M6 18l8.5-6L6 6v12zM16 6v12h2V6h-2z',
  prev: 'M6 6h2v12H6zm3.5 6 8.5 6V6z',
  fwd: 'M18 13c0 3.31-2.69 6-6 6s-6-2.69-6-6 2.69-6 6-6v4l5-5-5-5v4c-4.42 0-8 3.58-8 8s3.58 8 8 8 8-3.58 8-8h-2z',
  rew: 'M12 5V1L7 6l5 5V7c3.31 0 6 2.69 6 6s-2.69 6-6 6-6-2.69-6-6H4c0 4.42 3.58 8 8 8s8-3.58 8-8-3.58-8-8-8z',
  repeat: 'M7 7h10v3l4-4-4-4v3H5v6h2V7zm10 10H7v-3l-4 4 4 4v-3h12v-6h-2v4z',
  one: 'M7 7h10v3l4-4-4-4v3H5v6h2V7zm10 10H7v-3l-4 4 4 4v-3h12v-6h-2v4zm-4-2V9h-1l-2 1v1h1.5v4H13z',
  vol: 'M3 9v6h4l5 5V4L7 9H3zm13.5 3A4.5 4.5 0 0 0 14 7.97v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z',
  mute: 'M16.5 12A4.5 4.5 0 0 0 14 7.97v2.21l2.45 2.45c.03-.2.05-.41.05-.63zm2.5 0c0 .94-.2 1.82-.54 2.64l1.51 1.51A8.8 8.8 0 0 0 21 12c0-4.28-2.99-7.86-7-8.77v2.06c2.89.86 5 3.54 5 6.71zM4.27 3 3 4.27 7.73 9H3v6h4l5 5v-6.73l4.25 4.25c-.67.52-1.42.93-2.25 1.18v2.06a8.99 8.99 0 0 0 3.69-1.81L19.73 21 21 19.73l-9-9L4.27 3zM12 4 9.91 6.09 12 8.18V4z',
  list: 'M3 13h2v-2H3v2zm0 4h2v-2H3v2zm0-8h2V7H3v2zm4 4h14v-2H7v2zm0 4h14v-2H7v2zM7 7v2h14V7H7z',
  eq: 'M4 20h3V10H4v10zm6.5 0h3V4h-3v16zM17 20h3v-7h-3v7z',
};
function pic(name, size = 24) {
  const svg = document.createElementNS(NS, 'svg');
  for (const [k, v] of Object.entries({ viewBox: '0 0 24 24', width: size, height: size, 'aria-hidden': 'true', fill: 'currentColor' })) svg.setAttribute(k, v);
  const p = document.createElementNS(NS, 'path');
  p.setAttribute('d', PI[name] || ICON_FALLBACK);
  svg.append(p);
  return svg;
}
const ICON_FALLBACK = 'M8 5v14l11-7z';
const setIcon = (btn, node) => { btn.replaceChildren(node); };

const FEATURED = ['العفاسي', 'السديس', 'عبدالباسط', 'المنشاوي', 'الحصري', 'المعيقلي', 'سعد الغامدي', 'سعود الشريم', 'ياسر الدوسري',
  'العجمي', 'فارس عباد', 'علي جابر', 'أحمد النفيس', 'القطامي', 'إدريس أبكر', 'محمد أيوب', 'الطبلاوي', 'البنا', 'هزاع البلوشي', 'بندر بليلة', 'الجهني', 'القزابري'];
const RIWAYAT = [['', 'الكل'], ['حفص', 'حفص'], ['ورش', 'ورش'], ['قالون', 'قالون'], ['الدوري', 'الدوري'], ['مجود', 'المجوّد']];
const SPEEDS = [0.75, 1, 1.25, 1.5, 1.75, 2];

const audio = new Audio();
audio.preload = 'metadata';
const L = {
  reciters: null, photos: new Set(), surahs: null,
  r: null, mi: 0, sn: 1, ui: null, mini: null,
  repeat: store.get('lRepeat', 'next'), // next | one | off
  rate: store.get('lRate', 1),
  vol: store.get('lVol', 1),
  filter: store.get('lFilter', ''),
  showAll: false,
};
audio.volume = L.vol;

const fmtT = (t) => {
  if (!Number.isFinite(t) || t < 0) return '0:00';
  t = Math.floor(t);
  const hh = Math.floor(t / 3600), mm = Math.floor((t % 3600) / 60), ss = t % 60;
  return hh ? `${hh}:${fmt2(mm)}:${fmt2(ss)}` : `${mm}:${fmt2(ss)}`;
};
const surahName = (n) => (L.surahs?.[n - 1]?.name || '').replace(/^سُورَةُ\s*/, '');
const moshaf = () => L.r?.moshaf[L.mi] || L.r?.moshaf[0];
const have = () => new Set(String(moshaf()?.surah_list || '').split(',').map(Number));
const photoUrl = (r) => (L.photos.has(r.id) ? `assets/img/reciters/${r.id}.webp` : null);
const posKey = () => `${L.r?.id}:${moshaf()?.id}:${L.sn}`;

function avatar(r, cls) {
  const u = photoUrl(r);
  if (u) return h('img', { class: cls, src: u, alt: '', loading: 'lazy', decoding: 'async', width: 96, height: 96 });
  return h('span', { class: `${cls} ini`, 'aria-hidden': 'true' }, (r.name.trim().replace(/^ال/, '')[0] || '؟'));
}

function pickMoshaf(r) {
  for (const f of [L.filter, 'حفص'].filter(Boolean)) {
    const i = r.moshaf.findIndex((m) => m.name.includes(f));
    if (i >= 0) return i;
  }
  return 0;
}

function load(autoplay) {
  const m = moshaf();
  if (!m) return;
  const server = String(m.server);
  if (!/^https:\/\/[a-z0-9.-]+\.mp3quran\.net\//i.test(server)) { toast('رابط غير متاح'); return; }
  const src = server + String(L.sn).padStart(3, '0') + '.mp3';
  store.set('listen', { r: L.r.id, m: m.id, s: L.sn });
  if (audio.src !== src) {
    audio.src = src;
    audio.playbackRate = L.rate;
    const saved = store.get('lPos', null);
    if (saved && saved.k === posKey() && saved.t > 5) {
      audio.addEventListener('loadedmetadata', () => { if (saved.t < audio.duration - 5) audio.currentTime = saved.t; }, { once: true });
    }
  }
  if (autoplay) audio.play().catch((e) => console.warn('play', e));
  sessionMeta();
  paint();
}

function step(dir) {
  const set = have();
  let n = L.sn + dir;
  while (n >= 1 && n <= 114 && !set.has(n)) n += dir;
  if (n < 1 || n > 114) return false;
  L.sn = n;
  load(true);
  return true;
}

function toggle() {
  if (!audio.src) { load(true); return; }
  if (audio.paused) audio.play().catch((e) => console.warn('play', e)); else audio.pause();
}

audio.addEventListener('ended', () => {
  store.set('lPos', null);
  if (L.repeat === 'one') { audio.currentTime = 0; audio.play().catch(() => {}); return; }
  if (L.repeat === 'next') step(1);
});
audio.addEventListener('error', () => { if (audio.src) toast('تعذّر تشغيل التلاوة. تحقّق من الاتصال.'); paint(); });
let lastSave = 0;
audio.addEventListener('timeupdate', () => {
  if (Date.now() - lastSave > 4000 && audio.currentTime > 5) { lastSave = Date.now(); store.set('lPos', { k: posKey(), t: audio.currentTime }); }
  paintTime();
});
for (const ev of ['play', 'pause', 'waiting', 'playing', 'loadedmetadata', 'durationchange', 'ratechange', 'volumechange']) audio.addEventListener(ev, paint);

function sessionMeta() {
  if (!('mediaSession' in navigator) || !L.r) return;
  const u = photoUrl(L.r);
  try {
    navigator.mediaSession.metadata = new MediaMetadata({
      title: `سورة ${surahName(L.sn)}`, artist: L.r.name, album: 'سبيل - Sabeil',
      artwork: u ? [{ src: new URL(u, location.href).href, sizes: '192x192', type: 'image/webp' }] : [{ src: new URL('assets/img/icon-192.png', location.href).href, sizes: '192x192', type: 'image/png' }],
    });
    const ms = navigator.mediaSession;
    ms.setActionHandler('play', () => audio.play());
    ms.setActionHandler('pause', () => audio.pause());
    ms.setActionHandler('previoustrack', () => step(-1));
    ms.setActionHandler('nexttrack', () => step(1));
    ms.setActionHandler('seekbackward', () => { audio.currentTime = Math.max(0, audio.currentTime - 10); });
    ms.setActionHandler('seekforward', () => { audio.currentTime = Math.min(audio.duration || 0, audio.currentTime + 10); });
    ms.setActionHandler('seekto', (d) => { audio.currentTime = d.seekTime; });
  } catch (e) { console.warn('mediaSession', e); }
}

// ── painting (works whatever part of the page is on screen)
function paintTime() {
  const d = audio.duration, t = audio.currentTime;
  const pct = Number.isFinite(d) && d > 0 ? (t / d) * 100 : 0;
  const u = L.ui;
  if (u && !u.dragging) {
    u.seek.value = String(Math.round(pct * 10));
    u.seek.style.setProperty('--p', pct + '%');
    u.cur.textContent = fmtT(t);
    u.dur.textContent = fmtT(d);
  }
  if (L.mini) L.mini.bar.style.setProperty('--p', pct + '%');
}

function paint() {
  const playing = !audio.paused && !audio.ended;
  const busy = playing && audio.readyState < 3;
  const u = L.ui;
  if (u && L.r) {
    if (u.artId !== L.r.id) { u.art.replaceWith(u.art = avatar(L.r, 'lp-art')); u.artId = L.r.id; }
    u.title.textContent = `سورة ${surahName(L.sn)}`;
    u.who.textContent = L.r.name;
    u.card.classList.toggle('playing', playing);
    u.play.classList.toggle('busy', busy);
    setIcon(u.play, icon(playing ? 'pause' : 'play', 34));
    u.play.setAttribute('aria-label', playing ? 'إيقاف مؤقت' : 'تشغيل');
    u.rate.textContent = `${L.rate}×`;
    setIcon(u.rep, pic(L.repeat === 'one' ? 'one' : 'repeat', 22));
    u.rep.classList.toggle('on', L.repeat !== 'off');
    u.rep.title = { next: 'متابعة السورة التالية', one: 'تكرار السورة', off: 'التوقف بعد السورة' }[L.repeat];
    u.rep.setAttribute('aria-label', u.rep.title);
    setIcon(u.mute, pic(audio.muted || audio.volume === 0 ? 'mute' : 'vol', 22));
    u.vol.value = String(audio.muted ? 0 : Math.round(audio.volume * 100));
    u.vol.style.setProperty('--p', u.vol.value + '%');
    u.sur.querySelectorAll('[data-s]').forEach((b) => b.classList.toggle('now', Number(b.dataset.s) === L.sn));
    u.rec.querySelectorAll('[data-r]').forEach((b) => b.classList.toggle('now', Number(b.dataset.r) === L.r.id));
  }
  if (L.mini) {
    const m = L.mini;
    m.el.classList.toggle('hidden', !audio.src || m.onScreen);
    if (L.r) {
      if (m.artId !== L.r.id) { m.art.replaceWith(m.art = avatar(L.r, 'mini-art')); m.artId = L.r.id; }
      m.t.textContent = `سورة ${surahName(L.sn)}`;
      m.w.textContent = L.r.name;
    }
    setIcon(m.play, icon(playing ? 'pause' : 'play', 26));
    m.play.setAttribute('aria-label', playing ? 'إيقاف مؤقت' : 'تشغيل');
  }
  paintTime();
}

function miniBar() {
  if (L.mini) return;
  const play = h('button', { class: 'mini-play', onclick: (e) => { e.stopPropagation(); toggle(); } });
  const art = h('span', {});
  const bar = h('span', { class: 'mini-bar' });
  const t = h('b', {}), w = h('span', {});
  const el = h('div', { class: 'mini-player hidden no-print', role: 'region', 'aria-label': 'المشغل' },
    bar, art, h('button', { class: 'mini-info', onclick: () => { tabs.children[1].click(); window.scrollTo({ top: 0, behavior: 'smooth' }); } }, t, w),
    h('button', { class: 'mini-btn', 'aria-label': 'السورة السابقة', onclick: () => step(-1) }, pic('next', 22)),
    play,
    h('button', { class: 'mini-btn', 'aria-label': 'السورة التالية', onclick: () => step(1) }, pic('prev', 22)));
  document.body.append(el);
  L.mini = { el, play, art, bar, t, w, onScreen: false };
}

async function showListen() {
  loading(view, 'جارٍ تحميل القرّاء…');
  try {
    if (!L.reciters) {
      const [d, list, ph] = await Promise.all([
        getJSON('https://www.mp3quran.net/api/v3/reciters?language=ar', { maxAgeH: 24 * 7 }),
        surahList(),
        getJSON('assets/data/reciter-photos.json', { maxAgeH: 24 }).catch(() => []),
      ]);
      L.surahs = list;
      L.photos = new Set(ph);
      L.reciters = d.reciters.filter((r) => r.moshaf?.length).sort((a, b) => a.name.localeCompare(b.name, 'ar'));
      const saved = store.get('listen', null);
      const legacy = store.get('reciter', null);
      L.r = L.reciters.find((r) => r.id === (saved?.r ?? legacy)) || L.reciters.find((r) => r.name.includes('العفاسي')) || L.reciters[0];
      const mi = L.r.moshaf.findIndex((m) => m.id === saved?.m);
      L.mi = mi >= 0 ? mi : pickMoshaf(L.r);
      L.sn = saved?.s || 1;
    }
    const want = Number(param('s'));
    const fromReader = Number.isInteger(want) && want >= 1 && want <= 114 && listenAsked;
    if (fromReader) {
      L.sn = want;
      if (!have().has(want)) {
        const hasIt = (m) => String(m.surah_list).split(',').map(Number).includes(want);
        const pref = L.r.moshaf[pickMoshaf(L.r)];
        const i = hasIt(pref) ? L.r.moshaf.indexOf(pref) : L.r.moshaf.findIndex(hasIt);
        if (i >= 0) L.mi = i;
      }
    }
    if (!have().has(L.sn)) L.sn = [...have()].sort((a, b) => a - b)[0] || 1;
    buildListen();
    miniBar();
    if (fromReader) { listenAsked = false; load(true); } else if (audio.src) paint(); else { load(false); }
  } catch (e) { console.warn(e); failed(view, 'تعذّر تحميل قائمة القرّاء.', showListen); }
}
let listenAsked = false;

function buildListen() {
  // player card
  const seek = h('input', { type: 'range', min: 0, max: 1000, value: 0, step: 1, class: 'lp-range', 'aria-label': 'موضع التلاوة' });
  const cur = h('span', { class: 'lp-time' }, '0:00');
  const dur = h('span', { class: 'lp-time' }, '0:00');
  const play = h('button', { class: 'lp-play', onclick: toggle });
  const rate = h('button', { class: 'lp-pill', 'aria-label': 'سرعة التلاوة', title: 'سرعة التلاوة', onclick: () => {
    L.rate = SPEEDS[(SPEEDS.indexOf(L.rate) + 1) % SPEEDS.length] || 1;
    audio.playbackRate = L.rate; store.set('lRate', L.rate); paint();
  } });
  const rep = h('button', { class: 'lp-btn', onclick: () => {
    L.repeat = { next: 'one', one: 'off', off: 'next' }[L.repeat];
    store.set('lRepeat', L.repeat); paint(); toast(rep.title);
  } });
  const mute = h('button', { class: 'lp-btn', 'aria-label': 'كتم الصوت', onclick: () => { audio.muted = !audio.muted; } });
  const vol = h('input', { type: 'range', min: 0, max: 100, value: 100, class: 'lp-range lp-vol', 'aria-label': 'مستوى الصوت' });
  vol.addEventListener('input', () => { audio.muted = false; audio.volume = Number(vol.value) / 100; L.vol = audio.volume; store.set('lVol', L.vol); });
  const selM = h('select', { class: 'lp-moshaf', 'aria-label': 'الرواية' });
  const fillM = () => { selM.replaceChildren(...L.r.moshaf.map((m, i) => h('option', { value: String(i) }, m.name))); selM.value = String(L.mi); };
  selM.addEventListener('change', () => {
    L.mi = Number(selM.value) || 0;
    if (!have().has(L.sn)) L.sn = [...have()].sort((a, b) => a - b)[0] || 1;
    const was = !audio.paused; load(was); fillSurahs();
  });
  seek.addEventListener('input', () => {
    L.ui.dragging = true;
    const d = audio.duration;
    seek.style.setProperty('--p', Number(seek.value) / 10 + '%');
    if (Number.isFinite(d)) cur.textContent = fmtT((Number(seek.value) / 1000) * d);
  });
  seek.addEventListener('change', () => {
    const d = audio.duration;
    if (Number.isFinite(d)) audio.currentTime = (Number(seek.value) / 1000) * d;
    L.ui.dragging = false;
  });
  const art = h('span', {});
  const title = h('h2', { class: 'lp-title' });
  const who = h('p', { class: 'lp-who' });
  const card = h('section', { class: 'lp', 'aria-label': 'مشغل التلاوة' },
    h('div', { class: 'lp-head' },
      h('div', { class: 'lp-art-wrap' }, art, h('span', { class: 'lp-eq', 'aria-hidden': 'true' }, h('i', {}), h('i', {}), h('i', {}))),
      h('div', { class: 'lp-meta' }, h('span', { class: 'lp-kicker' }, 'تستمع الآن'), title, who, selM)),
    h('div', { class: 'lp-seek' }, cur, seek, dur),
    h('div', { class: 'lp-ctrls' },
      rep,
      h('button', { class: 'lp-btn', 'aria-label': 'رجوع 10 ثوانٍ', title: 'رجوع 10 ثوانٍ', onclick: () => { audio.currentTime = Math.max(0, audio.currentTime - 10); } }, pic('fwd', 24)),
      h('button', { class: 'lp-btn big', 'aria-label': 'السورة السابقة', title: 'السورة السابقة', onclick: () => { if (audio.currentTime > 3) audio.currentTime = 0; else step(-1); } }, pic('next', 30)),
      play,
      h('button', { class: 'lp-btn big', 'aria-label': 'السورة التالية', title: 'السورة التالية', onclick: () => step(1) }, pic('prev', 30)),
      h('button', { class: 'lp-btn', 'aria-label': 'تقديم 10 ثوانٍ', title: 'تقديم 10 ثوانٍ', onclick: () => { audio.currentTime = Math.min(audio.duration || 0, audio.currentTime + 10); } }, pic('rew', 24)),
      rate),
    h('div', { class: 'lp-foot' }, h('div', { class: 'lp-volume' }, mute, vol)));

  // reciters
  const q = h('input', { type: 'search', placeholder: 'ابحث عن قارئ…', 'aria-label': 'بحث عن قارئ', maxlength: 40 });
  const chips = h('div', { class: 'chips', role: 'group', 'aria-label': 'الرواية' });
  const rec = h('div', { class: 'rc-grid' });
  const more = h('button', { class: 'btn', onclick: () => { L.showAll = !L.showAll; fillReciters(); } });
  const featured = FEATURED.map((k) => L.reciters.find((r) => r.name.includes(k))).filter(Boolean);
  const fillReciters = () => {
    const s = normalizeArabic(q.value.trim());
    let list = L.reciters.filter((r) => (!L.filter || r.moshaf.some((m) => m.name.includes(L.filter))) && (!s || normalizeArabic(r.name).includes(s)));
    if (!s) {
      const f = featured.filter((r) => list.includes(r));
      list = [...f, ...list.filter((r) => !f.includes(r)).sort((a, b) => Number(L.photos.has(b.id)) - Number(L.photos.has(a.id)))];
    }
    const total = list.length;
    if (!s && !L.showAll) list = list.slice(0, 18);
    rec.replaceChildren(...list.map((r) => h('button', { class: 'rc', 'data-r': r.id, title: r.name, onclick: () => {
      const was = !audio.paused;
      L.r = r; L.mi = pickMoshaf(r);
      if (!have().has(L.sn)) L.sn = [...have()].sort((a, b) => a - b)[0] || 1;
      fillM(); fillSurahs(); load(was);
      card.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } }, avatar(r, 'rc-img'), h('span', { class: 'rc-name' }, r.name))));
    if (!total) rec.append(h('p', { class: 'muted' }, 'لا يوجد قارئ بهذا الاسم.'));
    more.classList.toggle('hidden', !!s || total <= 18);
    more.textContent = L.showAll ? 'عرض أقل' : `عرض كل القرّاء (${total})`;
    paint();
  };
  for (const [v, label] of RIWAYAT) {
    chips.append(h('button', { class: 'chip', 'aria-pressed': String(L.filter === v), onclick: (e) => {
      L.filter = v; store.set('lFilter', v);
      chips.querySelectorAll('.chip').forEach((c) => c.setAttribute('aria-pressed', 'false'));
      e.currentTarget.setAttribute('aria-pressed', 'true');
      fillReciters();
    } }, label));
  }
  q.addEventListener('input', fillReciters);

  // surahs of this reciter
  const sq = h('input', { type: 'search', placeholder: 'ابحث عن سورة…', 'aria-label': 'بحث عن سورة', maxlength: 30 });
  const sur = h('div', { class: 'grid sr-grid' });
  const surTitle = h('h3', { class: 'section-title' });
  const fillSurahs = () => {
    const set = have();
    const s = normalizeArabic(sq.value.trim());
    surTitle.textContent = `سور القارئ ${L.r.name} (${set.size})`;
    sur.replaceChildren(...L.surahs.filter((x) => set.has(x.number) && (!s || normalizeArabic(x.name).includes(s) || String(x.number) === sq.value.trim()))
      .map((x) => h('button', { class: 'tile sr', 'data-s': x.number, onclick: () => { L.sn = x.number; load(true); } },
        h('span', { class: 'badge' }, String(x.number)),
        h('span', {}, h('b', {}, `سورة ${surahName(x.number)}`), h('span', {}, `${x.revelationType === 'Meccan' ? 'مكية' : 'مدنية'} · ${x.numberOfAyahs} آية`)),
        h('span', { class: 'sr-eq', 'aria-hidden': 'true' }, pic('eq', 20)))));
    paint();
  };
  sq.addEventListener('input', fillSurahs);

  L.ui = { card, art, title, who, play, rate, rep, mute, vol, seek, cur, dur, rec, sur, dragging: false };
  fillM();
  clear(view).append(card,
    h('h3', { class: 'section-title' }, 'القرّاء'),
    chips,
    h('div', { class: 'search' }, icon('search', 20), q),
    rec, h('div', { class: 'row center' }, more),
    surTitle,
    h('div', { class: 'search' }, icon('search', 20), sq),
    sur,
    h('p', { class: 'source-note' }, 'التلاوات من موقع mp3quran.net بإذنه.'));
  fillReciters();
  fillSurahs();
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([en]) => { if (L.mini) { L.mini.onScreen = en.isIntersecting && L.ui?.card === card; paint(); } }).observe(card);
  }
}

// leaving the listening tab: the mini player takes over
function leaveListen() { L.ui = null; if (L.mini) L.mini.onScreen = false; paint(); }

document.addEventListener('keydown', (e) => {
  if (!audio.src || e.target.closest?.('input, select, textarea, button')) return;
  if (e.code === 'Space' && L.ui) { e.preventDefault(); toggle(); }
});

const s = Number(param('s'));
const valid = Number.isInteger(s) && s >= 1 && s <= 114;
chrome({ title: 'القرآن الكريم', sub: 'برواية حفص عن عاصم' });
tabs.append(tab('القراءة', true, () => { leaveListen(); return valid ? showSurah(s) : showIndex(); }), tab('الاستماع', false, showListen));
main.append(tabs, view);
valid ? showSurah(s) : showIndex();
