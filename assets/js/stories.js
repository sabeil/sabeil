// «قصص الأنبياء» / «الصحابة» / «السيرة النبوية»: list pages and the reader.
// Articles come from Arabic Wikipedia's API. Their HTML is never inserted:
// it is parsed in an inert document and only plain text of paragraphs,
// headings, lists and quotes is copied into new elements.
import { h, $, clear, icon, chrome, param, store, getJSON, loading, failed, toast, shareText } from './core.js';
import { TOPICS, SURAH_NAMES } from './stories-data.js';

const WIKI = 'https://ar.wikipedia.org/w/api.php';

// Sections we leave out: other religions' views, media, references, links.
const SKIP = /(اليهود|المسيحي|المسيحية|النصران|البهائ|الكتاب المقدس|التوراة|الإنجيل|في الأدب|الثقافة|الشعبية|السينما|التلف|التليف|الفن|انظر|طالع|المصادر|مصادر|مراجع|المراجع|الملاحظات|ملاحظات|هوامش|وصلات|روابط|ببليوغرافيا|معرض|كتب ودراسات|الآراء والمواقف|قراءات إضافية|في الإعلام|أعمال عنه|في الشيعة|عند الشيعة|الرؤية الشيعية|الأحمدية|الدروز|العلويين)/;

async function fetchArticle(title) {
  const u = `${WIKI}?action=parse&format=json&formatversion=2&origin=*&redirects=1&prop=text%7Crevid&disableeditsection=1&disabletoc=1&page=${encodeURIComponent(title)}`;
  const d = await getJSON(u, { timeout: 25000, maxAgeH: 24 * 14 });
  if (d.error) throw new Error(d.error.info || 'wiki');
  return { title: d.parse.title, revid: d.parse.revid, html: d.parse.text };
}

/** Plain text of a node, without footnote marks like [1] or [بحاجة لمصدر]. */
function cleanText(node) {
  node.querySelectorAll('sup, .reference, .mw-ref, style, script, .noprint, .mw-editsection, .Inline-Template').forEach((n) => n.remove());
  return node.textContent.replace(/\[[^\]]{1,25}\]/g, '').replace(/\s+/g, ' ').trim();
}

/** Turns article HTML into safe blocks: [{t:'h2'|'h3'|'p'|'ul'|'quote', text|items}] */
function toBlocks(html) {
  // style attributes/tags are dropped first: they are never shown, and the page's
  // security policy would otherwise report each one it blocks.
  const bare = html.replace(/<style[\s\S]*?<\/style>/gi, '').replace(/\sstyle=("[^"]*"|'[^']*')/gi, '');
  const doc = new DOMParser().parseFromString(bare, 'text/html'); // inert: no scripts, no loading
  const root = doc.querySelector('.mw-parser-output') || doc.body;
  const blocks = [];
  let skipLevel = 0;
  for (const el of [...root.children]) {
    let tag = el.tagName.toLowerCase();
    let node = el;
    if (tag === 'div' && el.classList.contains('mw-heading')) {
      node = el.querySelector('h2,h3,h4'); if (!node) continue; tag = node.tagName.toLowerCase();
    }
    if (/^h[2-4]$/.test(tag)) {
      const level = Number(tag[1]);
      const text = cleanText(node);
      if (skipLevel && level > skipLevel) continue;
      skipLevel = 0;
      if (SKIP.test(text)) { skipLevel = level; continue; }
      blocks.push({ t: level === 2 ? 'h2' : 'h3', text });
      continue;
    }
    if (skipLevel) continue;
    if (tag === 'p') {
      const text = cleanText(el);
      if (text.length > 1) blocks.push({ t: 'p', text });
    } else if ((tag === 'ul' || tag === 'ol') && !el.closest('.navbox')) {
      const items = [...el.querySelectorAll(':scope > li')].map(cleanText).filter((x) => x.length > 1);
      if (items.length) blocks.push({ t: tag, items });
    } else if (tag === 'blockquote') {
      const text = cleanText(el);
      if (text) blocks.push({ t: 'quote', text });
    }
    // tables, infoboxes, images, navboxes: left out on purpose
  }
  // drop headings with nothing under them
  return blocks.filter((b, i) => !(b.t.startsWith('h') && (!blocks[i + 1] || blocks[i + 1].t.startsWith('h') && blocks[i + 1].t <= b.t)));
}

const topicKey = () => document.body.dataset.topic;

// ── list pages
export function listPage() {
  const topic = TOPICS[topicKey()];
  chrome({ title: topic.title, sub: 'قراءة مطوّلة من مصادر موثّقة' });
  const main = $('main');
  const q = h('input', { type: 'search', placeholder: 'ابحث في القائمة…', 'aria-label': 'بحث', maxlength: 40 });
  const listBox = h('div', {});
  const read = store.get('read:' + topicKey(), []);
  const render = () => {
    clear(listBox);
    const s = q.value.trim();
    let group = null;
    let grid = null;
    topic.list.forEach((it, i) => {
      if (s && !it.name.includes(s)) return;
      const g = it.group || it.era || null;
      if (g !== group || !grid) {
        group = g;
        if (g) listBox.append(h('h2', { class: 'section-title' }, g));
        grid = h('div', { class: 'grid' });
        listBox.append(grid);
      }
      grid.append(h('a', { class: 'tile', href: `read.html?c=${topicKey()}&id=${it.id}` },
        h('span', { class: 'badge' }, String(i + 1)),
        h('span', {}, h('b', {}, it.name), h('span', {}, read.includes(it.id) ? '✓ قرأتها' : 'اقرأ القصة كاملة'))));
    });
    if (!listBox.firstChild) listBox.append(h('p', { class: 'state' }, 'لا نتائج'));
  };
  q.addEventListener('input', render);
  main.append(h('div', { class: 'search' }, icon('search', 20), q), listBox,
    h('p', { class: 'source-note' }, 'النصوص من مقالات ويكيبيديا العربية (رخصة المشاع الإبداعي CC BY-SA 4.0)، وتُعرض كما هي مع حذف الأقسام غير المتعلقة بالرواية الإسلامية. لكل صفحة رابط مقالتها الأصلية.'));
  render();
}

// ── reader
export async function readerPage() {
  const c = param('c');
  const topic = TOPICS[c];
  const item = topic?.list.find((x) => x.id === param('id'));
  const main = $('main');
  if (!item) {
    chrome({ title: 'غير موجود' });
    main.append(h('p', { class: 'state' }, 'لم نجد هذه الصفحة. ', h('a', { href: 'index.html' }, 'العودة إلى الرئيسية')));
    return;
  }
  document.title = `${item.name} | سبيل - Sabeil`;
  const sizes = ['size-s', '', 'size-l', 'size-xl'];
  let size = store.get('readerSize', 1);
  const body = h('article', { class: 'reader' });
  const applySize = () => { body.className = 'reader ' + sizes[size]; store.set('readerSize', size); };
  chrome({
    title: item.name, sub: topic.title,
    actions: [
      h('button', { class: 'icon-btn', 'aria-label': 'حجم الخط', onclick: () => { size = (size + 1) % sizes.length; applySize(); } }, icon('textSize')),
      h('button', { class: 'icon-btn', 'aria-label': 'مشاركة', onclick: () => shareText(item.name, `${item.name} — ${location.href}`) }, icon('share')),
    ],
  });
  applySize();
  const bar = h('div', { class: 'progress', 'aria-hidden': 'true' });
  document.body.append(bar);
  addEventListener('scroll', () => {
    const max = document.documentElement.scrollHeight - innerHeight;
    bar.style.width = (max > 0 ? (scrollY / max) * 100 : 0) + '%';
  }, { passive: true });

  const toc = h('nav', { class: 'card toc', 'aria-label': 'محتويات' });
  const content = h('div', {});
  main.append(toc, body);
  body.append(content);
  loading(content, 'جارٍ تحميل القصة…');

  const load = async () => {
    try {
      const arts = [];
      for (const t of item.wiki) {
        try { arts.push(await fetchArticle(t)); } catch (e) { console.warn('article', t, e); }
      }
      if (!arts.length) throw new Error('none');
      clear(content); clear(toc);
      let n = 0;
      toc.append(h('b', {}, 'المحتويات'));
      for (const [ai, a] of arts.entries()) {
        if (arts.length > 1) content.append(h('h2', { id: `s${n}` }, ai === 0 ? 'التعريف والقصة' : 'تفصيل إضافي'));
        for (const b of toBlocks(a.html)) {
          if (b.t === 'h2' || b.t === 'h3') {
            const id = `s${++n}`;
            content.append(h(b.t, { id }, b.text));
            toc.append(h('a', { href: `#${id}`, class: b.t === 'h3' ? 'sub' : null }, b.text));
          } else if (b.t === 'p') content.append(h('p', {}, b.text));
          else if (b.t === 'quote') content.append(h('blockquote', {}, b.text));
          else content.append(h(b.t, {}, ...b.items.map((x) => h('li', {}, x))));
        }
      }
      if (toc.children.length < 3) toc.classList.add('hidden');
      if (item.surahs?.length) {
        content.append(h('h2', {}, 'اقرأ في القرآن الكريم'),
          h('div', { class: 'row' }, ...item.surahs.map((s) => h('a', { class: 'btn', href: `quran.html?s=${s}` }, `سورة ${SURAH_NAMES[s - 1]}`))));
      }
      if (item.seerahLink) content.append(h('p', {}, h('a', { class: 'btn solid', href: 'seerah.html' }, 'تابع السيرة النبوية مرحلةً مرحلة')));
      const note = h('div', { class: 'source-note' }, 'المصدر: ويكيبيديا العربية — ');
      for (const a of arts) {
        note.append(h('a', { href: `https://ar.wikipedia.org/wiki/${encodeURIComponent(a.title.replaceAll(' ', '_'))}?oldid=${a.revid}`, target: '_blank', rel: 'noopener noreferrer' }, `«${a.title}»`), ' ');
      }
      note.append(h('br'), 'النص مرخّص بالمشاع الإبداعي (CC BY-SA 4.0)، وحُذفت منه الحواشي والجداول وأقسام لا تخص الرواية الإسلامية. إن وجدت خطأً فراسلنا من صفحة «اتصل بنا».');
      content.append(note, navLinks(topic, item));
      const read = new Set(store.get('read:' + c, []));
      read.add(item.id); store.set('read:' + c, [...read]);
    } catch (e) {
      console.warn(e);
      failed(content, 'تعذّر تحميل القصة. تحقّق من الاتصال بالإنترنت.', load);
    }
  };
  load();
}

function navLinks(topic, item) {
  const i = topic.list.indexOf(item);
  const prev = topic.list[i - 1];
  const next = topic.list[i + 1];
  const key = Object.keys(TOPICS).find((k) => TOPICS[k] === topic);
  return h('div', { class: 'row no-print' },
    prev ? h('a', { class: 'btn', href: `read.html?c=${key}&id=${prev.id}` }, '→ ', prev.name) : null,
    next ? h('a', { class: 'btn solid', href: `read.html?c=${key}&id=${next.id}` }, next.name, ' ←') : null,
    h('a', { class: 'btn', href: topic.page }, 'القائمة'));
}

if (topicKey() === 'reader') readerPage();
else if (topicKey()) listPage();
window.addEventListener('error', () => toast('حدث خطأ غير متوقع'));
