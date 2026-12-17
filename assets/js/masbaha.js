// المسبحة: tap to count, a target per round, saved on this device.
import { h, $, clear, chrome, store, toast } from './core.js';

const DHIKR = ['سُبْحَانَ اللَّهِ', 'الْحَمْدُ لِلَّهِ', 'اللَّهُ أَكْبَرُ', 'لَا إِلَهَ إِلَّا اللَّهُ', 'أَسْتَغْفِرُ اللَّهَ', 'سُبْحَانَ اللَّهِ وَبِحَمْدِهِ، سُبْحَانَ اللَّهِ الْعَظِيمِ', 'لَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِاللَّهِ', 'اللَّهُمَّ صَلِّ وَسَلِّمْ عَلَى نَبِيِّنَا مُحَمَّدٍ'];
const TARGETS = [33, 99, 100, 1000];
chrome({ title: 'المسبحة' });
const main = $('main');
const st = Object.assign({ d: 0, target: 33, count: 0, total: 0 }, store.get('masbaha', {}));
const save = () => store.set('masbaha', st);

const chips = h('div', { class: 'chips' });
const tchips = h('div', { class: 'chips' });
const text = h('p', { class: 'ayah-text' });
const num = h('div', { class: 'masbaha-num', 'aria-live': 'polite' });
const info = h('p', { class: 'muted' });
const bead = h('button', { class: 'masbaha-btn', 'aria-label': 'تسبيحة' }, 'سبّح');
function paint() {
  clear(chips).append(...DHIKR.map((d, i) => h('button', { class: 'chip', 'aria-pressed': String(i === st.d), onclick: () => { st.d = i; st.count = 0; save(); paint(); } }, d.replace(/[\u064B-\u0652]/g, '').slice(0, 26))));
  clear(tchips).append(...TARGETS.map((t) => h('button', { class: 'chip', 'aria-pressed': String(t === st.target), onclick: () => { st.target = t; st.count = 0; save(); paint(); } }, String(t))));
  text.textContent = DHIKR[st.d];
  num.textContent = String(st.count);
  info.textContent = `الهدف ${st.target} · المجموع الكلي ${st.total}`;
}
bead.addEventListener('click', () => {
  st.count++; st.total++;
  if (st.count >= st.target) { toast(`أتممت ${st.target}، تقبّل الله`); if (navigator.vibrate) navigator.vibrate([60, 60, 60]); st.count = 0; }
  else if (navigator.vibrate) navigator.vibrate(12);
  save(); paint();
});
document.addEventListener('keydown', (e) => { if (e.code === 'Space' && e.target === document.body) { e.preventDefault(); bead.click(); } });
main.append(chips, h('div', { class: 'card masbaha' }, text, num, bead, info,
  h('div', { class: 'row' }, h('span', { class: 'muted small' }, 'الهدف:'), tchips),
  h('div', { class: 'row' },
    h('button', { class: 'btn', onclick: () => { st.count = 0; save(); paint(); } }, 'تصفير الجولة'),
    h('button', { class: 'btn', onclick: () => { if (confirm('تصفير المجموع الكلي؟')) { st.total = 0; st.count = 0; save(); paint(); } } }, 'تصفير الكل'))));
paint();
