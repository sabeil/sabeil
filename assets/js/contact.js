// «اتصل بنا»: the same six contacts as the app.
import { h, $, chrome, APP, copyText, icon } from './core.js';

chrome({ title: 'اتصل بنا', sub: APP.name });
const main = $('main');
main.append(h('p', { class: 'card' }, 'يسعدنا تواصلك لاقتراح، أو للإبلاغ عن خطأ في نص أو ميزة. اختر الطريقة المناسبة:'));
const grid = h('div', { class: 'grid' });
for (const c of APP.contacts) {
  grid.append(h('div', { class: 'tile' },
    h('span', { class: 'badge' }, icon(c.k === 'mail' ? 'contact' : c.k === 'site' ? 'quran' : 'share', 22)),
    h('span', {},
      h('b', {}, c.label),
      h('a', { href: c.href, target: c.href.startsWith('http') ? '_blank' : null, rel: 'noopener noreferrer', dir: 'ltr' }, c.value)),
    h('button', { class: 'icon-btn', 'aria-label': `نسخ ${c.label}`, onclick: () => copyText(c.value) }, icon('copy', 20))));
}
main.append(grid);
