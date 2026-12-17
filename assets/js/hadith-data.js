// Hadith data: the same library as the Sabeil app —
// fawazahmed0/hadith-api (public domain) served by jsDelivr.
// Texts are shown exactly as published; nothing here writes hadith wording.
import { getJSON, normalizeArabic } from './core.js';

const BASE = 'https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions';

export const COLLECTIONS = [
  { id: 'bukhari', name: 'صحيح البخاري', author: 'الإمام محمد بن إسماعيل البخاري', sahihain: true, size: '9 م.ب' },
  { id: 'muslim', name: 'صحيح مسلم', author: 'الإمام مسلم بن الحجاج', sahihain: true, size: '8 م.ب' },
  { id: 'abudawud', name: 'سنن أبي داود', author: 'الإمام أبو داود السجستاني', size: '7 م.ب' },
  { id: 'tirmidhi', name: 'جامع الترمذي', author: 'الإمام محمد بن عيسى الترمذي', size: '7 م.ب' },
  { id: 'nasai', name: 'سنن النسائي', author: 'الإمام أحمد بن شعيب النسائي', size: '6 م.ب' },
  { id: 'ibnmajah', name: 'سنن ابن ماجه', author: 'الإمام محمد بن يزيد ابن ماجه', size: '5 م.ب' },
  { id: 'malik', name: 'موطأ مالك', author: 'الإمام مالك بن أنس', size: '2 م.ب' },
  { id: 'nawawi', name: 'الأربعون النووية', author: 'الإمام يحيى بن شرف النووي', size: '0.1 م.ب' },
  { id: 'qudsi', name: 'الأحاديث القدسية (أربعون)', author: 'مجموعة الأربعين القدسية', size: '0.1 م.ب' },
];
export const collById = (id) => COLLECTIONS.find((c) => c.id === id);

const SCHOLARS = {
  'Al-Albani': 'الألباني', 'Zubair Ali Zai': 'زبير علي زئي', 'Shuaib Al Arnaut': 'شعيب الأرناؤوط',
  'Abu Ghuddah': 'عبد الفتاح أبو غدة', 'Muhammad Muhyi Al-Din Abdul Hamid': 'محمد محيي الدين عبد الحميد',
  'Muhammad Fouad Abd al-Baqi': 'محمد فؤاد عبد الباقي', 'Ahmad Muhammad Shakir': 'أحمد محمد شاكر',
  'Bashar Awad Maarouf': 'بشار عواد معروف', 'Salim al-Hilali': 'سليم الهلالي',
};
const WORDS = [
  ['very daif', 'ضعيف جدًا'], ['agreed upon', 'متفق عليه'], ['sahih', 'صحيح'], ['hasan', 'حسن'], ['daif', 'ضعيف'],
  ['isnaad', 'الإسناد'], ['sanad', 'السند'], ['lighairihi', 'لغيره'], ['mauquf', 'موقوف'], ['muquf', 'موقوف'],
  ['maqtu', 'مقطوع'], ['mursal', 'مرسل'], ['shadh', 'شاذ'], ['munkar', 'منكر'], ['mawdu', 'موضوع'], ['batil', 'باطل'],
  ['mutawatir', 'متواتر'], ['matn', 'المتن'], ['bukhari', 'البخاري'], ['muslim', 'مسلم'], ['and', 'و'], ['hadith', 'حديث'],
];
function gradeAr(g) {
  let t = ` ${String(g).trim().toLowerCase().replaceAll(' - ', ' ')} `;
  for (const [k, v] of WORDS) t = t.replaceAll(` ${k} `, ` ${v} `).replaceAll(` ${k} `, ` ${v} `);
  return t.trim();
}
function category(g) {
  const s = String(g).toLowerCase();
  if (/daif|munkar|mawdu|batil|shadh/.test(s)) return 'daif';
  if (s.includes('sahih')) return 'sahih';
  if (s.includes('hasan')) return 'hasan';
  return 'other';
}

/** Grade shown on a hadith: Bukhari/Muslim = from the Sahihain, else Al-Albani's when given. */
export function gradeOf(collId, grades = []) {
  const c = collById(collId);
  if (c?.sahihain) return { cat: 'sahih', label: 'من الصحيحين', all: [] };
  const all = (grades || []).map((g) => ({ scholar: SCHOLARS[g.name] || g.name, grade: gradeAr(g.grade), cat: category(g.grade) }));
  if (!grades || !grades.length) return { cat: 'other', label: 'لم يذكر المصدر حكمًا', all };
  const main = grades.find((g) => g.name === 'Al-Albani') || grades[0];
  return { cat: category(main.grade), label: `${gradeAr(main.grade)} (${SCHOLARS[main.name] || main.name})`, all };
}

export const refOf = (collId, n) => `${collById(collId)?.name || collId}، رقم ${n}`;

// ── fetching
export const fetchSection = (coll, sec) => getJSON(`${BASE}/ara-${coll}/sections/${sec}.min.json`);
export const fetchOne = (coll, n) => getJSON(`${BASE}/ara-${coll}/${n}.min.json`);
export const fetchAll = (coll) => getJSON(`${BASE}/ara-${coll}.min.json`, { timeout: 90000, maxAgeH: 24 * 90 });
export const fetchEnglish = (coll, n) => getJSON(`${BASE}/eng-${coll}/${n}.min.json`);
export const fetchInfo = () => getJSON(`${BASE.replace('/editions', '')}/info.min.json`, { maxAgeH: 24 * 30 });

// ── hadith of the day: a short saying of the Prophet ﷺ from Sahih al-Bukhari,
// the same for everyone on a given day.
export async function dailyHadith(date = new Date()) {
  const key = Number(new Intl.DateTimeFormat('en-CA').format(date).replaceAll('-', ''));
  const total = 7563;
  for (let i = 0; i < 12; i++) {
    const n = 1 + ((key * 7919 + i * 104729) % total);
    try {
      const d = await fetchOne('bukhari', n);
      const hd = d.hadiths?.[0];
      if (!hd?.text) continue;
      const m = extractMatn(hd.text);
      if (m?.prophetSaying && m.body.length > 25 && m.body.length < 260) {
        return { text: `قال رسول الله ﷺ: «${m.body}»`, body: m.body, ref: refOf('bukhari', hd.hadithnumber), n: hd.hadithnumber, coll: 'bukhari' };
      }
    } catch (e) { console.warn('daily', e); return null; }
  }
  return null;
}

// ── search helpers
export function searchIn(hadiths, query, limit = 200) {
  const words = normalizeArabic(query).split(' ').filter((w) => w.length > 1);
  if (!words.length) return [];
  const out = [];
  for (const hd of hadiths) {
    if (!hd.text) continue;
    const n = hd._n || (hd._n = normalizeArabic(hd.text));
    let score = 0;
    for (const w of words) if (n.includes(w)) score++;
    if (score === words.length) out.push(hd);
    if (out.length >= limit) break;
  }
  return out;
}

// ── text without the chain of narrators (port of the app's HadithMatn):
// only cuts the source text, never adds or rewrites words.
const DIA = /[ؐ-ًؚ-ٰٟۖ-ۭـ]/;
function normalizeWithMap(s) {
  let out = '';
  const map = [];
  let lastSpace = true;
  const lower = s.toLowerCase();
  for (let i = 0; i < lower.length; i++) {
    let c = lower[i];
    if (DIA.test(c)) continue;
    if ('إأآٱ'.includes(c)) c = 'ا';
    else if (c === 'ى' || c === 'ئ') c = 'ي';
    else if (c === 'ة') c = 'ه';
    else if (c === 'ؤ') c = 'و';
    if (/[ء-يa-z0-9]/.test(c)) { out += c; map.push(i); lastSpace = false; }
    else if (!lastSpace) { out += ' '; map.push(i); lastSpace = true; }
  }
  return [out, map];
}
const SALLA = 'صلي الله عليه وسلم';
const tidy = (s) => s.trim().replace(/^[،,.:\s]+/, '').trim();
function dropNotes(s) {
  const [n, map] = normalizeWithMap(s);
  const m = /(^|\s)قال (ابو عيسي|ابو داود|ابو عبد الرحمن|ابو عبد الله|ابن ماجه)(\s|$)/.exec(n);
  if (!m || m.index < 20) return s;
  return s.substring(0, map[m.index + (m[1] ? 1 : 0)]).trim();
}
function quoted(t) {
  const open = t.indexOf('"');
  if (open < 0) return null;
  const close = t.indexOf('"', open + 1);
  if (close < 0) return null;
  const body = tidy(t.substring(open + 1, close));
  if (normalizeArabic(body).length < 12) return null;
  const before = normalizeArabic(t.substring(0, open));
  const at = before.lastIndexOf(SALLA);
  if (at < 0) return null;
  const head = before.substring(0, at);
  if (!/(رسول الله|النبي|نبي الله)\s*$/.test(head)) return null;
  if (/يا (رسول الله|نبي الله)\s*$/.test(head)) return null;
  const gap = before.substring(at + SALLA.length).trim();
  if (gap.length > 30) return null;
  if (!gap) {
    if (!/(^|\s)(قال|وقال|فقال|يقول) (رسول الله|النبي|نبي الله)\s*$/.test(head)) return null;
  } else if (!/(^|\s)(قال|فقال|يقول|وقال|انه قال|انه كان يقول|كان يقول)(\s|$)/.test(gap)) return null;
  if (/(قالت|قالوا|فقالت|فقالوا|قلت|فقلت|سالت)/.test(gap)) return null;
  return { body, prophetSaying: true };
}
function fromCompanion(t) {
  const m = /(?:ـ|-)?\s*رض[ىي] الله عن(?:هما|هم|ها|ه)\s*(?:ـ|-)?/.exec(t);
  if (!m) return null;
  const lead = t.substring(0, m.index);
  const starts = [...lead.matchAll(/(?:^|\s)(عَنْ|عَنِ|عن|أَنَّ|أن)\s/g)];
  if (!starts.length) return null;
  const last = starts[starts.length - 1];
  const from = last.index === 0 ? 0 : last.index + 1;
  const name = lead.substring(from).trim().replace(/[،,]\s*$/, '');
  if (name.split(' ').length > 6) return null;
  const rest = dropNotes(tidy(t.substring(m.index + m[0].length)));
  if (normalizeArabic(rest).length < 12) return null;
  const dua = m[0].replace(/[ـ-]/g, '').trim().replace('رضى', 'رضي');
  return { body: `${name} ${dua} ${rest}`.replace(/\s+/g, ' '), prophetSaying: false };
}
const CHAIN = /(^|\s)(حدثنا|حدثني|اخبرنا|اخبرني|حدثه|انبانا|سمعت|سمع|روايه|يعني|نحوه|بمثل|بهذا|قلت)(\s|$)/;
function beforeProphet(t) {
  const [n, map] = normalizeWithMap(t);
  const p = /(^|\s)(رسول الله|النبي|نبي الله)(\s|$)/.exec(n);
  if (!p) return null;
  const lead = n.substring(0, p.index);
  const starts = [...lead.matchAll(/(^|\s)عن\s/g)];
  if (!starts.length) return null;
  let k = starts.length - 1;
  const endOf = (m) => m.index + m[0].length;
  if (!lead.substring(endOf(starts[k])).trim() && k > 0) k--;
  const from = starts[k].index === 0 && !lead.startsWith(' ') ? 0 : starts[k].index + 1;
  const seg = lead.substring(from);
  if (CHAIN.test(seg)) return null;
  if (seg.trim().split(' ').length > 14) return null;
  const body = dropNotes(t.substring(map[from]).trim());
  if (normalizeArabic(body).length < 25) return null;
  return { body, prophetSaying: false };
}
export function extractMatn(text) {
  const t = String(text).replace(/[‎‏]/g, '').replace(/\s+/g, ' ').trim();
  return quoted(t) || fromCompanion(t) || beforeProphet(t);
}
