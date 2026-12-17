// القرآن الكريم: surah index, reader (Hafs, Uthmani script) with optional
// Tafsir al-Muyassar per verse, and listening to reciters from mp3quran.net.
import { h, $, clear, icon, chrome, param, store, getJSON, loading, failed, toast, copyText, normalizeArabic } from './core.js';

const API = 'https://api.alquran.cloud/v1';
const main = $('main');

const tabs = h('div', { class: 'chips', role: 'tablist' });
const view = h('div', {});
const player = h('audio', { controls: true, preload: 'none', class: 'hidden', 'aria-label': 'مشغل التلاوة' });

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
        h('button', { class: 'chip', onclick: () => { tabs.children[1].click(); } }, 'استمع للسورة')),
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

// ── listen (mp3quran.net)
async function showListen() {
  loading(view, 'جارٍ تحميل القرّاء…');
  try {
    const [d, list] = await Promise.all([getJSON('https://www.mp3quran.net/api/v3/reciters?language=ar', { maxAgeH: 24 * 7 }), surahList()]);
    const reciters = d.reciters.filter((r) => r.moshaf?.length).sort((a, b) => a.name.localeCompare(b.name, 'ar'));
    const selR = h('select', { 'aria-label': 'القارئ' }, ...reciters.map((r, i) => h('option', { value: String(i) }, r.name)));
    const selM = h('select', { 'aria-label': 'الرواية' });
    const selS = h('select', { 'aria-label': 'السورة' });
    const saved = store.get('reciter', null);
    const ri = Math.max(0, reciters.findIndex((r) => r.id === saved));
    selR.value = String(ri);
    const fillM = () => {
      const r = reciters[Number(selR.value)];
      clear(selM).append(...r.moshaf.map((m, i) => h('option', { value: String(i) }, m.name)));
      fillS();
    };
    const fillS = () => {
      const m = reciters[Number(selR.value)].moshaf[Number(selM.value) || 0];
      const have = new Set(String(m.surah_list).split(',').map(Number));
      clear(selS).append(...list.filter((s) => have.has(s.number)).map((s) => h('option', { value: String(s.number) }, `${s.number}. ${s.name}`)));
      const want = Number(param('s'));
      if (want && have.has(want)) selS.value = String(want);
    };
    selR.addEventListener('change', fillM);
    selM.addEventListener('change', fillS);
    const play = () => {
      const r = reciters[Number(selR.value)];
      const m = r.moshaf[Number(selM.value) || 0];
      const server = String(m.server);
      if (!/^https:\/\/[a-z0-9.-]+\.mp3quran\.net\//i.test(server)) { toast('رابط غير متاح'); return; }
      store.set('reciter', r.id);
      player.src = server + String(selS.value).padStart(3, '0') + '.mp3';
      player.classList.remove('hidden');
      player.play().catch((e) => console.warn('play', e));
    };
    fillM();
    clear(view).append(h('div', { class: 'card' },
      h('label', { class: 'muted small' }, 'القارئ'), selR, ' ',
      h('label', { class: 'muted small' }, 'الرواية'), selM, ' ',
      h('label', { class: 'muted small' }, 'السورة'), selS,
      h('div', { class: 'row' }, h('button', { class: 'btn solid', onclick: play }, icon('play', 18), 'تشغيل'))),
    h('p', { class: 'source-note' }, 'التلاوات من موقع mp3quran.net.'));
  } catch (e) { console.warn(e); failed(view, 'تعذّر تحميل قائمة القرّاء.', showListen); }
}

const s = Number(param('s'));
const valid = Number.isInteger(s) && s >= 1 && s <= 114;
chrome({ title: 'القرآن الكريم', sub: 'برواية حفص عن عاصم' });
tabs.append(tab('القراءة', true, () => (valid ? showSurah(s) : showIndex())), tab('الاستماع', false, showListen));
main.append(tabs, view, player);
valid ? showSurah(s) : showIndex();
