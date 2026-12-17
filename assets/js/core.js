// سبيل - Sabeil — shared helpers for every page.
// Security rule for the whole site: text from the network is only ever put
// in the page with textContent (never innerHTML), see h() below.

import { applyPalette, forcedMode } from './themes.js';

export const APP = {
  name: 'سبيل - Sabeil',
  version: '1.0.0',
  site: 'https://www.sabeil.online/',
  contacts: [
    { k: 'site', label: 'الموقع', value: 'www.sabeil.online', href: 'https://www.sabeil.online/' },
    { k: 'facebook', label: 'فيسبوك', value: 'ilyes.attabi', href: 'https://www.facebook.com/ilyes.attabi' },
    { k: 'instagram', label: 'إنستغرام', value: 'ilyas.attabi', href: 'https://www.instagram.com/ilyas.attabi/' },
    { k: 'telegram', label: 'تيليغرام', value: '@Ilyas_attabi', href: 'https://t.me/Ilyas_attabi' },
    { k: 'whatsapp', label: 'واتساب', value: '+213 657 75 17 56', href: 'https://wa.me/213657751756' },
    { k: 'mail', label: 'البريد', value: 'attabiilyes03@gmail.com', href: 'mailto:attabiilyes03@gmail.com' },
  ],
};

/** Creates an element. children: strings (as text) or nodes. Never parses HTML. */
export function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'text') el.textContent = v;
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
    else if (k === 'href' || k === 'src') el.setAttribute(k, safeUrl(v));
    else el.setAttribute(k, v === true ? '' : String(v));
  }
  for (const c of children.flat()) {
    if (c == null || c === false) continue;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return el;
}

/** Allows only http(s), mailto, tel and same-site relative links. */
export function safeUrl(u) {
  const s = String(u).trim();
  if (/^(https?:|mailto:|tel:)/i.test(s)) return s;
  if (/^[a-z][a-z0-9+.-]*:/i.test(s)) return '#'; // javascript:, data:, ...
  return s;
}

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
export const clear = (el) => { while (el.firstChild) el.firstChild.remove(); return el; };

// ── icons (Material-style paths, drawn as SVG nodes)
const ICONS = {
  back: 'M20 11H7.83l5.59-5.59L12 4l-8 8 8 8 1.41-1.41L7.83 13H20v-2z',
  menu: 'M3 18h18v-2H3v2zm0-5h18v-2H3v2zm0-7v2h18V6H3z',
  calendar: 'M19 4h-1V2h-2v2H8V2H6v2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2zm0 16H5V10h14v10zM7 12h5v5H7z',
  quran: 'M21 5c-1.11-.35-2.33-.5-3.5-.5-1.95 0-4.05.4-5.5 1.5-1.45-1.1-3.55-1.5-5.5-1.5S2.45 4.9 1 6v14.65c0 .25.25.5.5.5.1 0 .15-.05.25-.05C3.1 20.45 5.05 20 6.5 20c1.95 0 4.05.4 5.5 1.5 1.35-.85 3.8-1.5 5.5-1.5 1.65 0 3.35.3 4.75 1.05.1.05.15.05.25.05.25 0 .5-.25.5-.5V6c-.6-.45-1.25-.75-2-1zm0 13.5c-1.1-.35-2.3-.5-3.5-.5-1.7 0-4.15.65-5.5 1.5V8c1.35-.85 3.8-1.5 5.5-1.5 1.2 0 2.4.15 3.5.5v11.5z',
  hadith: 'M4 6H2v14a2 2 0 0 0 2 2h14v-2H4V6zm16-4H8a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2zm-1 9H9V9h10v2zm-4 4H9v-2h6v2zm4-8H9V5h10v2z',
  adhkar: 'M12 3C7.03 3 3 7.03 3 12s4.03 9 9 9 9-4.03 9-9-4.03-9-9-9zm0 16c-3.86 0-7-3.14-7-7s3.14-7 7-7 7 3.14 7 7-3.14 7-7 7zm-1-11h2v5h-2zm0 6h2v2h-2z',
  masbaha: 'M12 2a3 3 0 1 1 0 6 3 3 0 0 1 0-6zm-6 6a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5zm12 0a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5zM8.5 15a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5zm7 0a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5z',
  prophets: 'M12 2 1 9l11 7 9-5.73V17h2V9L12 2zm-6 12.2V18l6 3.5 6-3.5v-3.8l-6 3.82-6-3.82z',
  sahaba: 'M16 11c1.66 0 2.99-1.34 2.99-3S17.66 5 16 5c-1.66 0-3 1.34-3 3s1.34 3 3 3zm-8 0c1.66 0 2.99-1.34 2.99-3S9.66 5 8 5C6.34 5 5 6.34 5 8s1.34 3 3 3zm0 2c-2.33 0-7 1.17-7 3.5V19h14v-2.5c0-2.33-4.67-3.5-7-3.5zm8 0c-.29 0-.62.02-.97.05 1.16.84 1.97 1.97 1.97 3.45V19h6v-2.5c0-2.33-4.67-3.5-7-3.5z',
  seerah: 'M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5a2.5 2.5 0 0 1 0-5 2.5 2.5 0 0 1 0 5z',
  duas: 'M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z',
  settings: 'M19.14 12.94a7.07 7.07 0 0 0 0-1.88l2.03-1.58a.5.5 0 0 0 .12-.61l-1.92-3.32a.5.5 0 0 0-.59-.22l-2.39.96a7.03 7.03 0 0 0-1.63-.94l-.36-2.54A.5.5 0 0 0 13.9 2h-3.84a.5.5 0 0 0-.49.42l-.36 2.54c-.59.24-1.13.56-1.63.94l-2.39-.96a.5.5 0 0 0-.59.22L2.68 8.48a.5.5 0 0 0 .12.61l2.03 1.58a7.07 7.07 0 0 0 0 1.88l-2.03 1.58a.5.5 0 0 0-.12.61l1.92 3.32c.13.22.39.3.59.22l2.39-.96c.5.38 1.04.7 1.63.94l.36 2.54c.05.24.25.42.49.42h3.84c.24 0 .45-.18.49-.42l.36-2.54c.59-.24 1.13-.56 1.63-.94l2.39.96c.22.08.47 0 .59-.22l1.92-3.32a.5.5 0 0 0-.12-.61l-2.03-1.58zM12 15.6A3.6 3.6 0 1 1 12 8.4a3.6 3.6 0 0 1 0 7.2z',
  contact: 'M20 4H4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2zm0 4-8 5-8-5V6l8 5 8-5v2z',
  share: 'M18 16.08c-.76 0-1.44.3-1.96.77L8.91 12.7c.05-.23.09-.46.09-.7s-.04-.47-.09-.7l7.05-4.11A2.99 2.99 0 0 0 21 5a3 3 0 1 0-5.91.7L8.04 9.81A3 3 0 1 0 6 15c.79 0 1.5-.31 2.04-.81l7.12 4.16c-.05.21-.08.43-.08.65A2.92 2.92 0 1 0 18 16.08z',
  copy: 'M16 1H4a2 2 0 0 0-2 2v14h2V3h12V1zm3 4H8a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2zm0 16H8V7h11v14z',
  star: 'M12 17.27 18.18 21l-1.64-7.03L22 9.24l-7.19-.61L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21z',
  starO: 'M22 9.24l-7.19-.62L12 2 9.19 8.63 2 9.24l5.46 4.73L5.82 21 12 17.27 18.18 21l-1.63-7.03L22 9.24zM12 15.4l-3.76 2.27 1-4.28-3.32-2.88 4.38-.38L12 6.1l1.71 4.04 4.38.38-3.32 2.88 1 4.28L12 15.4z',
  play: 'M8 5v14l11-7z',
  pause: 'M6 19h4V5H6v14zm8-14v14h4V5h-4z',
  moon: 'M12 3a9 9 0 1 0 9 9c0-.46-.04-.92-.1-1.36A5.39 5.39 0 0 1 12 3z',
  sun: 'M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10zM2 13h2a1 1 0 0 0 0-2H2a1 1 0 0 0 0 2zm18 0h2a1 1 0 0 0 0-2h-2a1 1 0 0 0 0 2zM11 2v2a1 1 0 0 0 2 0V2a1 1 0 0 0-2 0zm0 18v2a1 1 0 0 0 2 0v-2a1 1 0 0 0-2 0zM5.99 4.58a1 1 0 0 0-1.41 1.41l1.06 1.06a1 1 0 1 0 1.41-1.41L5.99 4.58zm12.37 12.37a1 1 0 0 0-1.41 1.41l1.06 1.06a1 1 0 1 0 1.41-1.41l-1.06-1.06zm1.06-10.96a1 1 0 0 0-1.41-1.41l-1.06 1.06a1 1 0 1 0 1.41 1.41l1.06-1.06zM7.05 18.36a1 1 0 0 0-1.41-1.41l-1.06 1.06a1 1 0 1 0 1.41 1.41l1.06-1.06z',
  pin: 'M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5a2.5 2.5 0 0 1 0-5 2.5 2.5 0 0 1 0 5z',
  textSize: 'M9 4v3h5v12h3V7h5V4H9zm-6 8h3v7h3v-7h3V9H3v3z',
  search: 'M15.5 14h-.79l-.28-.27A6.47 6.47 0 0 0 16 9.5 6.5 6.5 0 1 0 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z',
  download: 'M19 9h-4V3H9v6H5l7 7 7-7zM5 18v2h14v-2H5z',
  refresh: 'M17.65 6.35A7.95 7.95 0 0 0 12 4a8 8 0 1 0 7.73 10h-2.08A6 6 0 1 1 12 6c1.66 0 3.14.69 4.22 1.78L13 11h7V4l-2.35 2.35z',
  cloud: 'M19.35 10.04A7.49 7.49 0 0 0 12 4C9.11 4 6.6 5.64 5.35 8.04A5.994 5.994 0 0 0 0 14c0 3.31 2.69 6 6 6h13c2.76 0 5-2.24 5-5 0-2.64-2.05-4.78-4.65-4.96z',
};

export function icon(name, size = 24) {
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('width', size);
  svg.setAttribute('height', size);
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('fill', 'currentColor');
  const p = document.createElementNS(NS, 'path');
  p.setAttribute('d', ICONS[name] || ICONS.star);
  svg.append(p);
  return svg;
}

// ── outline icons for the navigation and the dashboard (one stroke style)
// Each entry: path strings, or [cx, cy, r] for circles.
const OUTLINE = {
  home: ['M3.5 10.5 12 3.5l8.5 7', 'M5.5 9v11h4.5v-6h4v6h4.5V9'],
  quran: ['M12 6.5C10.2 5.1 7.8 4.5 4.5 4.5h-1v14h1c3.3 0 5.7.6 7.5 2 1.8-1.4 4.2-2 7.5-2h1v-14h-1c-3.3 0-5.7.6-7.5 2z', 'M12 6.5v14'],
  adhkar: ['M4 5h16v11H10l-5 4v-4H4z', 'M8.5 10.5h.01', 'M12 10.5h.01', 'M15.5 10.5h.01'],
  calendar: ['M4 6h16v14H4z', 'M4 10h16', 'M8.5 3.5v5', 'M15.5 3.5v5', 'M8 14h3v3H8z'],
  hadith: ['M6 3.5h9l4 4v13H6z', 'M15 3.5v4h4', 'M9 11.5h7', 'M9 15h7', 'M9 18h4'],
  masbaha: [[12, 4.5, 1.8], [17.3, 6.7, 1.8], [19.5, 12, 1.8], [17.3, 17.3, 1.8], [6.7, 6.7, 1.8], [4.5, 12, 1.8], [6.7, 17.3, 1.8], 'M12 19v2.5'],
  duas: ['M12 20s-7-4.4-9-8.6C1.6 8.3 3.6 5 7 5c2 0 3.4 1.1 5 3 1.6-1.9 3-3 5-3 3.4 0 5.4 3.3 4 6.4-2 4.2-9 8.6-9 8.6z'],
  prophets: ['M12 3c2.6 2 4.2 3.7 4.2 6.2H7.8C7.8 6.7 9.4 5 12 3z', 'M6 9.2h12V21H6z', 'M10 21v-4.5a2 2 0 0 1 4 0V21', 'M3 21h18'],
  sahaba: [[9, 8, 3], [17, 9, 2.3], 'M3.5 20c0-3.3 2.5-5.5 5.5-5.5s5.5 2.2 5.5 5.5', 'M15 14.6c2.9-.4 5.5 1.5 5.5 4.9'],
  seerah: ['M12 21s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0c0 5-6.5 11-6.5 11z', [12, 10, 2.3]],
  contact: ['M3.5 6h17v12h-17z', 'M3.5 7l8.5 6 8.5-6'],
  more: ['M6 9.5l6 6 6-6'],
  menu: ['M4 7h16', 'M4 12h16', 'M4 17h16'],
  close: ['M6 6l12 12', 'M18 6 6 18'],
  settings: ['M4 7h9', 'M17 7h3', 'M4 17h3', 'M11 17h9', [15, 7, 2], [9, 17, 2]],
  fullscreen: ['M4 9V4h5', 'M20 9V4h-5', 'M4 15v5h5', 'M20 15v5h-5'],
  exitFull: ['M9 4v5H4', 'M15 4v5h5', 'M9 20v-5H4', 'M15 20v-5h5'],
  moon: ['M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z'],
  pin: ['M12 21s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0c0 5-6.5 11-6.5 11z', [12, 10, 2.3]],
  locate: [[12, 12, 6.5], [12, 12, 2], 'M12 2.5v3', 'M12 18.5v3', 'M2.5 12h3', 'M18.5 12h3'],
  drop: ['M12 3.5s6 6.4 6 10.5a6 6 0 0 1-12 0c0-4.1 6-10.5 6-10.5z'],
  wind: ['M3 9h11a3 3 0 1 0-3-3', 'M3 15h15a3 3 0 1 1-3 3', 'M3 12h7'],
  copy: ['M8 8h12v12H8z', 'M16 8V4H4v12h4'],
  share: [[18, 5.5, 2.5], [6, 12, 2.5], [18, 18.5, 2.5], 'M8.2 10.8l7.6-4.1', 'M8.2 13.2l7.6 4.1'],
  star: ['M12 3.5l2.6 5.6 6 .7-4.5 4.1 1.2 6-5.3-3-5.3 3 1.2-6-4.5-4.1 6-.7z'],
  book: ['M12 6.5C10.2 5.1 7.8 4.5 4.5 4.5h-1v14h1c3.3 0 5.7.6 7.5 2 1.8-1.4 4.2-2 7.5-2h1v-14h-1c-3.3 0-5.7.6-7.5 2z', 'M12 6.5v14'],
  arrow: ['M15 6l-6 6 6 6'],
  refresh: ['M19.5 12a7.5 7.5 0 1 1-2.2-5.3', 'M19.5 4.5v4h-4'],
  bell: ['M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z', 'M10 20.5a2 2 0 0 0 4 0'],
  plus: ['M12 5v14', 'M5 12h14'],
  check: ['M5 12.5l4.5 4.5L19 7.5'],
};

const NS = 'http://www.w3.org/2000/svg';
/** An outline icon, drawn with the current text colour. */
export function oicon(name, size = 22, stroke = 1.6) {
  const svg = document.createElementNS(NS, 'svg');
  for (const [k, v] of Object.entries({ viewBox: '0 0 24 24', width: size, height: size, 'aria-hidden': 'true', fill: 'none', stroke: 'currentColor', 'stroke-width': stroke, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' })) svg.setAttribute(k, v);
  for (const part of OUTLINE[name] || OUTLINE.star) {
    const el = document.createElementNS(NS, Array.isArray(part) ? 'circle' : 'path');
    if (Array.isArray(part)) { el.setAttribute('cx', part[0]); el.setAttribute('cy', part[1]); el.setAttribute('r', part[2]); } else el.setAttribute('d', part);
    svg.append(el);
  }
  return svg;
}

// ── navigation (same everywhere). `main` = always in the bar on wide screens;
// the rest is under «المزيد». On narrower screens the low-priority items move
// into «المزيد» too, and on phones everything is in the side drawer.
export const NAV = [
  { href: 'index.html', icon: 'home', label: 'الرئيسية', main: 1 },
  { href: 'quran.html', icon: 'quran', label: 'القرآن الكريم', main: 1 },
  { href: 'adhkar.html', icon: 'adhkar', label: 'الأذكار', main: 1 },
  { href: 'calendar.html', icon: 'calendar', label: 'التقويم الهجري', main: 2 },
  { href: 'hadith.html', icon: 'hadith', label: 'مكتبة الحديث', main: 1 },
  { href: 'masbaha.html', icon: 'masbaha', label: 'المسبحة', main: 2 },
  { href: 'duas.html', icon: 'duas', label: 'أدعية من القرآن' },
  { href: 'prophets.html', icon: 'prophets', label: 'قصص الأنبياء' },
  { href: 'sahaba.html', icon: 'sahaba', label: 'الصحابة' },
  { href: 'seerah.html', icon: 'seerah', label: 'السيرة النبوية' },
  { href: 'contact.html', icon: 'contact', label: 'اتصل بنا' },
];
export const SECTIONS = NAV.filter((n) => n.href !== 'index.html');

const currentFile = () => {
  const f = location.pathname.split('/').pop() || 'index.html';
  if (f === 'read.html') { const c = new URLSearchParams(location.search).get('c'); return c ? `${c}.html` : f; }
  return f;
};

/**
 * The top bar. `tools` = extra buttons for the left side (before the
 * built-in ones). Returns the header element.
 */
export function topNav({ tools = [], onSettings = null } = {}) {
  const here = currentFile();
  const isHere = (n) => n.href === here || (here === '' && n.href === 'index.html');
  const link = (n, cls) => h('a', { class: cls + (isHere(n) ? ' active' : ''), href: n.href, 'aria-current': isHere(n) ? 'page' : null }, oicon(n.icon, 20), h('span', {}, n.label));

  // «المزيد» dropdown
  const moreList = h('div', { class: 'nav-more-list', role: 'menu', id: 'nav-more' });
  for (const n of NAV) if (n.main !== 1) moreList.append(Object.assign(link(n, 'nav-more-item' + (n.main === 2 ? ' p2' : '')), { role: 'menuitem' }));
  const moreBtn = h('button', { class: 'nav-link nav-more-btn' + (NAV.some((n) => !n.main && isHere(n)) ? ' active' : ''), 'aria-haspopup': 'true', 'aria-expanded': 'false', 'aria-controls': 'nav-more' },
    h('span', {}, 'المزيد'), oicon('more', 18));
  const more = h('div', { class: 'nav-more' }, moreBtn, moreList);
  const setMore = (open) => { more.classList.toggle('open', open); moreBtn.setAttribute('aria-expanded', String(open)); };
  moreBtn.addEventListener('click', (e) => { e.stopPropagation(); setMore(!more.classList.contains('open')); if (more.classList.contains('open')) [...moreList.querySelectorAll('a')].find((a) => a.offsetParent)?.focus(); });
  document.addEventListener('click', (e) => { if (!more.contains(e.target)) setMore(false); });
  more.addEventListener('keydown', (e) => {
    const items = [...moreList.querySelectorAll('a')].filter((a) => a.offsetParent);
    const i = items.indexOf(document.activeElement);
    if (e.key === 'Escape') { setMore(false); moreBtn.focus(); }
    else if (e.key === 'ArrowDown' && items.length) { e.preventDefault(); items[(i + 1) % items.length].focus(); }
    else if (e.key === 'ArrowUp' && items.length) { e.preventDefault(); items[(i - 1 + items.length) % items.length].focus(); }
  });

  const center = h('nav', { class: 'nav-center', 'aria-label': 'الأقسام' },
    ...NAV.filter((n) => n.main).map((n) => link(n, 'nav-link' + (n.main === 2 ? ' p2' : ''))), more);

  // phone drawer
  const drawer = h('div', { class: 'drawer', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'القائمة', hidden: true });
  const shade = h('div', { class: 'drawer-shade', hidden: true });
  const closeDrawer = () => { drawer.classList.remove('open'); shade.classList.remove('open'); setTimeout(() => { drawer.hidden = true; shade.hidden = true; }, 260); menuBtn.focus(); };
  const openDrawer = () => { drawer.hidden = false; shade.hidden = false; requestAnimationFrame(() => { drawer.classList.add('open'); shade.classList.add('open'); }); drawer.querySelector('button')?.focus({ preventScroll: true }); };
  drawer.append(
    h('div', { class: 'drawer-head' }, brand(), h('button', { class: 'nav-icon', 'aria-label': 'إغلاق القائمة', onclick: closeDrawer }, oicon('close'))),
    ...NAV.map((n) => link(n, 'drawer-link')),
  );
  shade.addEventListener('click', closeDrawer);
  drawer.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeDrawer();
    if (e.key === 'Tab') { // keep focus inside
      const f = [...drawer.querySelectorAll('a,button')];
      if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
    }
  });
  const menuBtn = h('button', { class: 'nav-icon nav-menu-btn', 'aria-label': 'فتح القائمة', onclick: openDrawer }, oicon('menu'));

  const settingsBtn = onSettings
    ? h('button', { class: 'nav-icon', 'aria-label': 'الإعدادات', title: 'الإعدادات', onclick: onSettings }, oicon('settings'))
    : h('a', { class: 'nav-icon', href: 'index.html#settings', 'aria-label': 'الإعدادات', title: 'الإعدادات' }, oicon('settings'));
  const themeBtn = h('button', { class: 'nav-icon', 'aria-label': 'الوضع الليلي أو النهاري للصفحات الداخلية', title: 'الوضع الليلي / النهاري', onclick: () => {
    if (!toggleTheme()) { toast(forcedMode() === 'night' ? 'هذا الثيم ليلي فقط، غيّره من الإعدادات' : 'هذا الثيم نهاري فقط، غيّره من الإعدادات'); return; }
    toast(store.get('theme', 'paper') === 'night' ? 'الوضع الليلي' : 'الوضع النهاري');
  } }, oicon('moon'));

  const bar = h('header', { class: 'topnav no-print' },
    h('a', { class: 'skip', href: '#main' }, 'تخطَّ إلى المحتوى'),
    h('div', { class: 'topnav-in' },
      brand(),
      center,
      h('div', { class: 'nav-tools' }, ...tools, themeBtn, settingsBtn, menuBtn),
    ),
  );
  document.body.prepend(bar);
  document.body.append(shade, drawer);
  return bar;
}

function brand() {
  return h('a', { class: 'brand', href: 'index.html', 'aria-label': 'سبيل - Sabeil، الصفحة الرئيسية' },
    h('img', { src: 'assets/img/icon-192.png', alt: '', width: 40, height: 40 }),
    h('span', { class: 'brand-txt' }, h('b', {}, 'سبيل'), h('small', {}, 'Sabeil')));
}

// ── storage (only on this device; nothing is sent anywhere)
export const store = {
  get(k, d = null) {
    try { const v = localStorage.getItem('sabeil:' + k); return v == null ? d : JSON.parse(v); } catch { return d; }
  },
  set(k, v) {
    try { localStorage.setItem('sabeil:' + k, JSON.stringify(v)); } catch (e) { console.warn('storage full', e); }
  },
};

// ── network: timeout + Cache Storage so pages work offline after a first visit
const CACHE = 'sabeil-data-v1';
export async function getJSON(url, { timeout = 15000, cache = true, maxAgeH = 24 * 30 } = {}) {
  const fresh = async () => {
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), timeout);
    try {
      const r = await fetch(url, { signal: ctl.signal, credentials: 'omit', referrerPolicy: 'no-referrer' });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      if (cache && 'caches' in window) {
        const c = await caches.open(CACHE);
        const headers = new Headers(r.headers);
        headers.set('x-saved', String(Date.now()));
        const body = await r.clone().blob();
        await c.put(url, new Response(body, { headers }));
      }
      return await r.json();
    } finally { clearTimeout(t); }
  };
  if (cache && 'caches' in window) {
    try {
      const c = await caches.open(CACHE);
      const hit = await c.match(url);
      if (hit) {
        const age = (Date.now() - Number(hit.headers.get('x-saved') || 0)) / 3.6e6;
        if (age < maxAgeH) return await hit.json();
        try { return await fresh(); } catch { return await hit.json(); }
      }
    } catch (e) { console.warn('cache', e); }
  }
  return fresh();
}

export function toast(msg) {
  let t = $('.toast');
  if (!t) { t = h('div', { class: 'toast', role: 'status', 'aria-live': 'polite' }); document.body.append(t); }
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(t._h);
  t._h = setTimeout(() => t.classList.remove('show'), 2200);
}

export async function copyText(text) {
  try { await navigator.clipboard.writeText(text); toast('تم النسخ'); }
  catch { toast('تعذّر النسخ'); }
}

export async function shareText(title, text) {
  if (navigator.share) {
    try { await navigator.share({ title, text }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  copyText(text);
}

export function loading(el, text = 'جارٍ التحميل…') {
  clear(el).append(h('div', { class: 'state' }, h('div', { class: 'spinner' }), text));
}
export function failed(el, text, retry) {
  clear(el).append(h('div', { class: 'state' }, h('p', {}, text), retry ? h('button', { class: 'btn', onclick: retry, style: null }, 'إعادة المحاولة') : null));
}

// ── theme for inner pages (paper by day / night), remembered on this device
// The chosen theme (themes.js) can fix the mode: «الحرم» is day only, «الليل الهادئ»,
// «رمضان» and «التباين العالي» are night only, «حسب وقت الصلاة» follows the time of day.
export function applyTheme() {
  applyPalette();
}
/** Switches day / night; returns false when the theme allows only one mode. */
export function toggleTheme() {
  if (forcedMode()) return false;
  store.set('theme', store.get('theme', 'paper') === 'night' ? 'paper' : 'night');
  applyTheme();
  return true;
}

/** Inner-page frame: top navigation, a title row with the page's actions, footer. */
export function chrome({ title, sub, actions = [] } = {}) {
  applyTheme();
  const main = document.querySelector('main');
  if (main && !main.id) main.id = 'main';
  const head = h('div', { class: 'pagehead no-print' },
    h('h1', {}, title, sub ? h('span', { class: 'sub' }, sub) : null),
    ...actions,
  );
  if (main) main.before(head); else document.body.prepend(head);
  topNav();
  document.body.append(footer());
  registerSW();
}

export function footer() {
  return h('footer', { class: 'site no-print' },
    h('div', {}, '© ', String(new Date().getFullYear()), ' سبيل – جميع الحقوق محفوظة'),
    h('div', {},
      h('a', { href: 'contact.html' }, 'اتصل بنا'),
      h('a', { href: 'privacy.html' }, 'سياسة الخصوصية'),
      h('a', { href: 'sources.html' }, 'المصادر'),
    ),
  );
}

export function registerSW() {
  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    navigator.serviceWorker.register('sw.js').catch((e) => console.warn('sw', e));
  }
}

/** Arabic digits off: we keep Latin digits like the app. */
export const fmt2 = (n) => String(n).padStart(2, '0');

export function param(name) { return new URLSearchParams(location.search).get(name); }

/** Normalised Arabic for search (no tashkeel, unified letters). Display text is never changed. */
export function normalizeArabic(s) {
  return String(s).toLowerCase()
    .replace(/[ؐ-ًؚ-ٰٟۖ-ۭـ]/g, '')
    .replace(/[إأآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي')
    .replace(/[^ء-يa-z0-9]+/g, ' ').trim();
}
