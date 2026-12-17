// Sabeil themes on the website: same palettes as the phone app (see tools/build_themes.py).
// The choice is kept on this device only, like every other setting.
import { h, store } from './core.js';
import { hp } from './hijri.js';
import { THEMES } from './themes-data.js';

export { THEMES };
export const PHASES = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'];
const DAY_PHASES = new Set(['sunrise', 'dhuhr', 'asr']);

/** Part of the day from the clock, before the city's prayer times are known. */
function clockPhase(n = new Date()) {
  const x = n.getHours() + n.getMinutes() / 60;
  if (x < 4.5) return 'isha';
  if (x < 6.3) return 'fajr';
  if (x < 8) return 'sunrise';
  if (x < 15.5) return 'dhuhr';
  if (x < 18.3) return 'asr';
  if (x < 19.6) return 'maghrib';
  return 'isha';
}

/** Today's part of the day; the home page saves the phase it computes from the prayer times. */
export function currentPhase(now = new Date()) {
  const saved = store.get('phaseNow', null);
  if (saved && saved.until > now.getTime() && PHASES.includes(saved.phase)) return saved.phase;
  return clockPhase(now);
}

/** Called by the home page: the phase is right until the next prayer time. */
export function savePhase(phase, until) {
  store.set('phaseNow', { phase, until: until ? until.getTime() : Date.now() + 15 * 60e3 });
}

function isRamadan() {
  try {
    const n = new Date();
    return hp(new Date(Date.UTC(n.getFullYear(), n.getMonth(), n.getDate()))).m === 9;
  } catch { return false; }
}

export const chosenTheme = () => store.get('palette', 'emerald');
export const ramadanAuto = () => store.get('ramadanTheme', true);

/** The theme shown now: the user's choice, or Ramadan during the month (not over high contrast). */
export function activeTheme() {
  let id = chosenTheme();
  if (!THEMES.some((t) => t.id === id)) id = 'emerald';
  if (ramadanAuto() && id !== 'contrast' && isRamadan()) id = 'ramadan';
  return id;
}

/** 'day' or 'night' when the active theme decides the inner pages' mode, else null. */
export function forcedMode() {
  const id = activeTheme();
  if (id === 'prayer') return DAY_PHASES.has(currentPhase()) ? 'day' : 'night';
  return THEMES.find((t) => t.id === id)?.forced || null;
}

/** Puts the theme on <html>; inner pages also get day (paper) or night. */
export function applyPalette() {
  const root = document.documentElement;
  const id = activeTheme();
  if (id === 'emerald') root.removeAttribute('data-palette');
  else root.setAttribute('data-palette', id);
  if (id === 'prayer') root.setAttribute('data-pphase', currentPhase());
  else root.removeAttribute('data-pphase');
  const forced = forcedMode();
  const mode = forced ? (forced === 'night' ? 'night' : 'paper') : store.get('theme', 'paper');
  if (mode === 'night') root.setAttribute('data-theme', 'night');
  else root.removeAttribute('data-theme');
  const meta = document.querySelector('meta[name="theme-color"]');
  const t = THEMES.find((x) => x.id === id);
  if (meta && t) meta.setAttribute('content', id === 'emerald' ? '#0D5C40' : t.swatch[1] === '#ffffff' ? '#000000' : t.swatch[1]);
  return id;
}

/** Theme cards for the settings panel. */
export function themePicker(onPick) {
  const current = chosenTheme();
  const grid = h('div', { class: 'theme-grid', role: 'radiogroup', 'aria-label': 'ثيم الموقع' });
  for (const t of THEMES) {
    const prev = h('span', { class: 'theme-prev', 'aria-hidden': 'true' },
      h('span', { class: 'theme-orn' }),
      h('span', { class: 'theme-dots' }, ...t.swatch.map(() => h('i', {}))));
    // colours through the CSS object model (the security policy blocks inline style attributes)
    prev.style.setProperty('--c0', t.swatch[0]);
    prev.style.setProperty('--c1', t.swatch[1]);
    prev.style.setProperty('--c2', t.swatch[2]);
    [...prev.querySelectorAll('.theme-dots i')].forEach((d, i) => d.style.setProperty('background', t.swatch[i]));
    const btn = h('button', {
      class: 'theme-card', type: 'button', role: 'radio', 'aria-checked': String(t.id === current), 'data-t': t.id,
      onclick: () => {
        store.set('palette', t.id);
        grid.querySelectorAll('.theme-card').forEach((b) => b.setAttribute('aria-checked', String(b === btn)));
        applyPalette();
        onPick?.(t);
      },
    }, prev, h('b', {}, t.name), h('small', {}, t.desc));
    grid.append(btn);
  }
  return grid;
}
