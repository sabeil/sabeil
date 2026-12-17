// مكتبة الحديث: collections → books → hadiths, search, favourites,
// hadith of the day, and sharing as text or as an image without the isnad.
import { h, $, clear, icon, chrome, param, store, getJSON, loading, failed, toast, copyText, shareText } from './core.js';
import {
  COLLECTIONS, collById, gradeOf, refOf, fetchSection, fetchOne, fetchAll, fetchEnglish, dailyHadith, searchIn, extractMatn,
} from './hadith-data.js';

const main = $('main');
const favs = () => store.get('hadithFavs', []);
const isFav = (key) => favs().some((f) => f.key === key);
function toggleFav(hd, coll) {
  const key = `${coll}:${hd.hadithnumber}`;
  const list = favs();
  const i = list.findIndex((f) => f.key === key);
  if (i >= 0) list.splice(i, 1); else list.unshift({ key, coll, n: hd.hadithnumber, text: hd.text.slice(0, 220) });
  store.set('hadithFavs', list.slice(0, 500));
  toast(i >= 0 ? 'أزيل من المفضلة' : 'أضيف إلى المفضلة');
  return i < 0;
}

let SECTIONS = null;
const sections = async () => SECTIONS || (SECTIONS = await getJSON('assets/data/hadith-sections.json', { maxAgeH: 24 }));

function gradeChip(g) { return h('span', { class: `grade ${g.cat}` }, g.label); }

/** One hadith card with its actions. */
function hadithCard(hd, coll, { full = true } = {}) {
  const g = gradeOf(coll, hd.grades);
  const key = `${coll}:${hd.hadithnumber}`;
  const star = h('button', { class: 'icon-btn', 'aria-label': 'المفضلة' }, icon(isFav(key) ? 'star' : 'starO', 20));
  star.addEventListener('click', () => { const on = toggleFav(hd, coll); clear(star).append(icon(on ? 'star' : 'starO', 20)); });
  const text = full ? hd.text : (hd.text.length > 420 ? hd.text.slice(0, 420) + '…' : hd.text);
  const ref = refOf(coll, hd.hadithnumber);
  return h('div', { class: 'card' },
    h('div', { class: 'row' }, gradeChip(g), h('a', { class: 'muted small', href: `hadith.html?c=${coll}&n=${hd.hadithnumber}` }, ref)),
    h('p', { class: 'hadith-text' }, text),
    h('div', { class: 'row no-print' },
      star,
      h('button', { class: 'icon-btn', 'aria-label': 'نسخ', onclick: () => copyText(`${hd.text}\n[${ref}]`) }, icon('copy', 20)),
      h('button', { class: 'icon-btn', 'aria-label': 'مشاركة نصًّا', onclick: () => shareText(ref, `${hd.text}\n[${ref}]`) }, icon('share', 20)),
      h('button', { class: 'btn', onclick: () => shareImage(hd, coll) }, 'صورة'),
      full ? null : h('a', { class: 'btn', href: `hadith.html?c=${coll}&n=${hd.hadithnumber}` }, 'التفاصيل')));
}

// ── home of the library
async function home() {
  chrome({ title: 'مكتبة الحديث', sub: 'الكتب الستة وموطأ مالك والأربعون' , actions: [h('a', { class: 'icon-btn', href: 'hadith.html?fav=1', 'aria-label': 'المفضلة' }, icon('star'))] });
  const daily = h('div', {});
  const pick = h('select', { 'aria-label': 'كتاب البحث' }, ...COLLECTIONS.map((c) => h('option', { value: c.id }, c.name)));
  pick.value = store.get('hadithSearchIn', 'bukhari');
  const q = h('input', { type: 'search', placeholder: 'ابحث بكلمة من نص الحديث…', 'aria-label': 'بحث في الأحاديث', maxlength: 80 });
  const results = h('div', {});
  const go = async () => {
    const s = q.value.trim();
    if (s.length < 2) return;
    store.set('hadithSearchIn', pick.value);
    loading(results, `جارٍ تحميل ${collById(pick.value).name} (مرة واحدة)…`);
    try {
      const d = await fetchAll(pick.value);
      const found = searchIn(d.hadiths, s, 60);
      clear(results).append(h('p', { class: 'muted' }, found.length ? `${found.length >= 60 ? 'أول 60' : found.length} نتيجة في ${collById(pick.value).name}` : 'لم يتم العثور على حديث يطابق بحثك في هذا الكتاب.'));
      for (const hd of found) results.append(hadithCard(hd, pick.value, { full: false }));
    } catch (e) { console.warn(e); failed(results, 'تعذّر تحميل الكتاب للبحث.', go); }
  };
  q.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); });
  const counts = await sections().catch(() => ({}));
  const grid = h('div', { class: 'grid' }, ...COLLECTIONS.map((c) => h('a', { class: 'tile', href: `hadith.html?c=${c.id}` },
    h('span', { class: 'badge' }, icon('hadith', 22)),
    h('span', {}, h('b', {}, c.name), h('span', {}, `${c.author}${counts[c.id] ? ` · ${counts[c.id].count} حديثًا` : ''}`)))));
  main.append(daily,
    h('h2', { class: 'section-title' }, 'البحث'),
    h('div', { class: 'search' }, icon('search', 20), q, pick, h('button', { class: 'btn solid', onclick: go }, 'بحث')),
    h('p', { class: 'muted small' }, 'يُحمَّل الكتاب المختار مرة واحدة ثم يبقى محفوظًا في متصفحك ويعمل البحث دون إنترنت.'),
    results,
    h('h2', { class: 'section-title' }, 'كتب الحديث'), grid,
    h('p', { class: 'source-note' }, 'المصدر: مشروع hadith-api المفتوح (ملكية عامة)، وهو نفس مصدر تطبيق سبيل. النصوص والدرجات كما في المصدر دون تعديل.'));
  dailyHadith().then((d) => {
    if (!d) return;
    daily.append(h('h2', { class: 'section-title' }, 'حديث اليوم'), h('div', { class: 'card' }, h('p', { class: 'hadith-text' }, d.text), h('a', { class: 'muted small', href: `hadith.html?c=bukhari&n=${d.n}` }, d.ref)));
  }).catch((e) => console.warn(e));
}

// ── books of a collection
async function collection(coll) {
  const c = collById(coll);
  chrome({ title: c.name, sub: c.author });
  loading(main);
  try {
    const s = (await sections())[coll];
    clear(main).append(h('div', { class: 'grid' }, ...s.sections.map(([no, name, first, last, n]) => h('a', { class: 'tile', href: `hadith.html?c=${coll}&sec=${no}` },
      h('span', { class: 'badge' }, String(no)),
      h('span', {}, h('b', {}, `الكتاب ${no}`), h('span', { dir: 'auto' }, `${name ? name + ' · ' : ''}${n} حديثًا (${first}–${last})`))))));
  } catch (e) { console.warn(e); failed(main, 'تعذّر تحميل فهرس الكتاب.', () => collection(coll)); }
}

// ── hadiths of one book
async function section(coll, sec) {
  const c = collById(coll);
  chrome({ title: c.name, sub: `الكتاب ${sec}` });
  loading(main);
  try {
    let list;
    try { list = (await fetchSection(coll, sec)).hadiths; } catch {
      const s = (await sections())[coll].sections.find((x) => x[0] === sec);
      list = (await fetchAll(coll)).hadiths.filter((x) => x.hadithnumber >= s[2] && x.hadithnumber <= s[3]);
    }
    list = list.filter((x) => x.text && x.text.trim());
    clear(main);
    let shown = 0;
    const more = h('button', { class: 'btn', onclick: () => page() }, 'المزيد');
    const page = () => {
      for (const hd of list.slice(shown, shown + 20)) main.insertBefore(hadithCard(hd, coll, { full: false }), more);
      shown += 20;
      more.classList.toggle('hidden', shown >= list.length);
    };
    main.append(more);
    page();
  } catch (e) { console.warn(e); failed(main, 'تعذّر تحميل الأحاديث.', () => section(coll, sec)); }
}

// ── one hadith
async function detail(coll, n) {
  const c = collById(coll);
  chrome({ title: c.name, sub: `الحديث رقم ${n}` });
  loading(main);
  try {
    const d = await fetchOne(coll, n);
    const hd = d.hadiths[0];
    if (!hd?.text?.trim()) {
      clear(main).append(h('p', { class: 'state' }, `لا يوجد نص عربي لهذا الرقم في المصدر (${c.name}، رقم ${n}).`),
        h('div', { class: 'row center' }, h('a', { class: 'btn solid', href: `hadith.html?c=${coll}&n=${n + 1}` }, 'الحديث التالي ←')));
      return;
    }
    const g = gradeOf(coll, hd.grades);
    const en = h('div', {});
    const r = hd.reference;
    clear(main).append(hadithCard(hd, coll),
      h('div', { class: 'card' },
        h('b', {}, 'المرجع: '), `${c.name}، الحديث رقم ${hd.hadithnumber}${r?.book ? `، الكتاب ${r.book}، الحديث ${r.hadith} في الكتاب` : ''}`,
        g.all.length ? h('div', {}, h('b', {}, 'أحكام العلماء:'), h('ul', {}, ...g.all.map((x) => h('li', {}, `${x.scholar}: ${x.grade}`)))) : null),
      h('div', { class: 'row' },
        n > 1 ? h('a', { class: 'btn', href: `hadith.html?c=${coll}&n=${n - 1}` }, '→ السابق') : null,
        h('a', { class: 'btn', href: `hadith.html?c=${coll}&n=${n + 1}` }, 'التالي ←'),
        coll !== 'nawawi' && coll !== 'qudsi' ? h('button', { class: 'btn', onclick: async () => {
          loading(en);
          try { const e = await fetchEnglish(coll, n); clear(en).append(h('div', { class: 'card', dir: 'ltr', lang: 'en' }, e.hadiths[0]?.text || '—')); } catch { failed(en, 'الترجمة غير متاحة'); }
        } }, 'الترجمة الإنجليزية') : null),
      en);
  } catch (e) { console.warn(e); failed(main, 'تعذّر تحميل الحديث.', () => detail(coll, n)); }
}

// ── favourites
function favourites() {
  chrome({ title: 'المفضلة', sub: 'محفوظة على هذا الجهاز' });
  const list = favs();
  if (!list.length) { main.append(h('p', { class: 'state' }, 'لا توجد أحاديث في المفضلة بعد.')); return; }
  for (const f of list) {
    main.append(h('a', { class: 'card tile', href: `hadith.html?c=${f.coll}&n=${f.n}` },
      h('span', {}, h('b', {}, refOf(f.coll, f.n)), h('span', {}, f.text + '…'))));
  }
}

// ── image card (canvas): the source text without the chain of narrators
function wrap(ctx, text, width) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const w of words) {
    const t = line ? line + ' ' + w : w;
    if (ctx.measureText(t).width > width && line) { lines.push(line); line = w; } else line = t;
  }
  if (line) lines.push(line);
  return lines;
}
async function shareImage(hd, coll) {
  await document.fonts.load('40px Amiri').catch(() => {});
  const m = extractMatn(hd.text);
  const body = m ? (m.prophetSaying ? `«${m.body}»` : m.body) : hd.text;
  const W = 1080, H = 1350, pad = 90;
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const ctx = cv.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#fbf5e4'); g.addColorStop(1, '#f1e4bf');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#9c7a22'; ctx.lineWidth = 3; ctx.strokeRect(40, 40, W - 80, H - 80);
  ctx.direction = 'rtl'; ctx.textAlign = 'center'; ctx.fillStyle = '#9c7a22';
  let y = 150;
  if (m?.prophetSaying) { ctx.font = '700 48px Amiri'; ctx.fillText('قال رسول الله ﷺ:', W / 2, y); y += 40; }
  let size = 52;
  let lines;
  for (; size >= 22; size -= 2) {
    ctx.font = `${size}px Amiri`;
    lines = wrap(ctx, body, W - pad * 2);
    if (lines.length * size * 1.75 < H - y - 260) break;
  }
  ctx.fillStyle = '#1c1a14';
  const lh = size * 1.75;
  let ty = y + (H - y - 260 - lines.length * lh) / 2 + lh;
  for (const l of lines) { ctx.fillText(l, W / 2, ty); ty += lh; }
  ctx.fillStyle = '#9c7a22'; ctx.font = '700 34px Amiri';
  ctx.fillText(refOf(coll, hd.hadithnumber), W / 2, H - 170);
  ctx.font = '28px Amiri'; ctx.fillStyle = '#6e6552';
  ctx.fillText(gradeOf(coll, hd.grades).label, W / 2, H - 125);
  ctx.fillText('سبيل - Sabeil · sabeil.online', W / 2, H - 80);
  const blob = await new Promise((r) => cv.toBlob(r, 'image/png'));
  const file = new File([blob], `sabeil-hadith-${coll}-${hd.hadithnumber}.png`, { type: 'image/png' });
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], title: refOf(coll, hd.hadithnumber) }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  const url = URL.createObjectURL(blob);
  const a = h('a', { download: file.name });
  a.href = url;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
  toast('تم حفظ الصورة');
}

// ── route
const coll = param('c');
const n = Number(param('n'));
const sec = Number(param('sec'));
if (param('fav')) favourites();
else if (coll && collById(coll) && Number.isInteger(n) && n > 0) detail(coll, n);
else if (coll && collById(coll) && Number.isInteger(sec) && sec > 0) section(coll, sec);
else if (coll && collById(coll)) collection(coll);
else home();
