// الأذكار: from «حصن المسلم» (the app's own list), with a counter per dhikr.
import { h, $, clear, chrome, param, store, getJSON, loading, failed, toast, copyText } from './core.js';

const GROUPS = [
  { k: 'morning', label: 'أذكار الصباح' },
  { k: 'evening', label: 'أذكار المساء' },
  { k: 'afterPrayer', label: 'بعد الصلاة' },
  { k: 'sleep', label: 'أذكار النوم' },
];
chrome({ title: 'الأذكار', sub: 'من كتاب حصن المسلم' });
const main = $('main');
const tabs = h('div', { class: 'chips', role: 'tablist' });
const list = h('div', {});
const bar = h('div', { class: 'card row' });
main.append(tabs, bar, list, h('p', { class: 'source-note' }, 'المصدر: كتاب «حصن المسلم» للشيخ سعيد بن علي بن وهف القحطاني.'));

// the counter resets each day
const today = new Intl.DateTimeFormat('en-CA').format(new Date());
const counts = (() => { const s = store.get('adhkarCounts', {}); return s.day === today ? s : { day: today }; })();
const save = () => store.set('adhkarCounts', counts);

const hour = new Date().getHours();
let current = param('g') || (hour >= 4 && hour < 12 ? 'morning' : hour >= 12 && hour < 20 ? 'evening' : 'sleep');
let data = null;

function render() {
  clear(tabs).append(...GROUPS.map((g) => h('button', { class: 'chip', role: 'tab', 'aria-pressed': String(g.k === current), onclick: () => { current = g.k; history.replaceState(null, '', `?g=${g.k}`); render(); } }, g.label)));
  const items = data[current] || [];
  const done = items.filter((it, i) => (counts[`${current}:${i}`] || 0) >= (it.c || 1)).length;
  clear(bar).append(h('b', {}, `${done} / ${items.length}`), h('span', { class: 'muted' }, ' أذكار مكتملة اليوم'),
    h('button', { class: 'btn', onclick: () => { items.forEach((_, i) => delete counts[`${current}:${i}`]); save(); render(); } }, 'إعادة العدّ'));
  clear(list);
  items.forEach((it, i) => {
    const key = `${current}:${i}`;
    const need = it.c || 1;
    const btn = h('button', { class: 'btn solid counter', 'aria-label': 'عدّ' });
    const card = h('div', { class: 'card' }, h('p', { class: 'hadith-text' }, it.t),
      h('div', { class: 'row' }, btn, h('button', { class: 'btn', onclick: () => copyText(it.t) }, 'نسخ')));
    const paint = () => {
      const n = counts[key] || 0;
      btn.textContent = n >= need ? '✓ تمّ' : `${n} / ${need}`;
      card.classList.toggle('done', n >= need);
    };
    btn.addEventListener('click', () => {
      const n = counts[key] || 0;
      if (n >= need) return;
      counts[key] = n + 1; save(); paint();
      if (navigator.vibrate) navigator.vibrate(n + 1 >= need ? [30, 40, 30] : 15);
      if (n + 1 >= need) { toast('أحسنت، تمّ هذا الذكر'); const next = card.nextElementSibling; if (next) next.scrollIntoView({ behavior: 'smooth', block: 'center' }); render(); }
    });
    paint();
    list.append(card);
  });
}

async function load() {
  loading(list);
  try { data = await getJSON('assets/data/adhkar.json', { maxAgeH: 24 }); if (!GROUPS.some((g) => g.k === current)) current = 'morning'; render(); }
  catch (e) { console.warn(e); failed(list, 'تعذّر تحميل الأذكار.', load); }
}
load();
