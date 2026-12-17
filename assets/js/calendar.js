// التقويم الهجري: month grid (Umm al-Qura, from the browser) with the main
// occasions. The real start of a month may differ by a day where it follows moon sighting.
import { h, $, clear, chrome } from './core.js';
import { EVENTS, hp } from './hijri.js';

chrome({ title: 'التقويم الهجري', sub: 'تقويم أم القرى' });
const main = $('main');
const MONTH = new Intl.DateTimeFormat('ar-SA-u-ca-islamic-umalqura-nu-latn', { month: 'long', year: 'numeric', timeZone: 'UTC' });
const GREG = new Intl.DateTimeFormat('ar-DZ-u-nu-latn', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const GREG_M = new Intl.DateTimeFormat('ar-DZ-u-nu-latn', { month: 'long', year: 'numeric', timeZone: 'UTC' });
const DAY = 864e5;
const now = new Date();
const todayUTC = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
let start = (() => { const p = hp(new Date(todayUTC)); return todayUTC - (p.d - 1) * DAY; })();

const head = h('div', { class: 'row cal-head' });
const grid = h('div', { class: 'cal', role: 'grid' });
const events = h('div', {});
main.append(head, grid, events,
  h('p', { class: 'source-note' }, 'التاريخ الهجري حسب تقويم أم القرى المدمج في المتصفح. قد تختلف بداية الشهر يومًا واحدًا عن الإعلان الرسمي برؤية الهلال في بلدك.'));

function render() {
  const first = hp(new Date(start));
  const days = [];
  for (let t = start; hp(new Date(t)).m === first.m; t += DAY) days.push(t);
  clear(head).append(
    h('button', { class: 'btn', 'aria-label': 'الشهر السابق', onclick: () => { const p = hp(new Date(start - DAY)); start = start - DAY - (p.d - 1) * DAY; render(); } }, '→'),
    h('div', { class: 'grow center' }, h('b', {}, MONTH.format(new Date(start))), h('div', { class: 'muted small' }, `${GREG_M.format(new Date(start))} – ${GREG_M.format(new Date(days[days.length - 1]))}`)),
    h('button', { class: 'btn', 'aria-label': 'الشهر التالي', onclick: () => { start = days[days.length - 1] + DAY; render(); } }, '←'));
  clear(grid);
  for (const w of ['السبت', 'الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة']) grid.append(h('div', { class: 'cal-wd' }, w));
  const lead = (new Date(start).getUTCDay() + 1) % 7; // Saturday first
  for (let i = 0; i < lead; i++) grid.append(h('div', {}));
  clear(events);
  const list = [];
  for (const t of days) {
    const p = hp(new Date(t));
    const ev = EVENTS[`${p.m}-${p.d}`] || (p.d >= 13 && p.d <= 15 && p.m !== 12 ? 'الأيام البيض' : null);
    const cell = h('div', { class: 'cal-day' + (t === todayUTC ? ' today' : '') + (ev ? ' ev' : '') + (new Date(t).getUTCDay() === 5 ? ' fri' : ''), title: ev || '' },
      h('b', {}, String(p.d)), h('span', {}, GREG.format(new Date(t))));
    grid.append(cell);
    if (EVENTS[`${p.m}-${p.d}`]) list.push(h('li', {}, h('b', {}, `${p.d} ${MONTH.format(new Date(t)).split(' ')[0]}: `), EVENTS[`${p.m}-${p.d}`], h('span', { class: 'muted' }, ` (${GREG.format(new Date(t))})`)));
  }
  if (list.length) events.append(h('div', { class: 'card' }, h('b', {}, 'مناسبات الشهر'), h('ul', {}, ...list)));
  events.append(h('p', { class: 'muted small' }, 'الأيام الملوّنة: مناسبات والأيام البيض (13–15) التي يُستحب صيامها.'));
}
render();
