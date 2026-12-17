// أدعية من القرآن: each dua is loaded from the mushaf text by its verse
// reference, so the wording is always the Quran's own.
import { h, $, clear, chrome, getJSON, failed, copyText, shareText } from './core.js';

const DUAS = [
  { who: 'آدم وحواء عليهما السلام', refs: ['7:23'] },
  { who: 'نوح عليه السلام', refs: ['11:47', '71:28'] },
  { who: 'إبراهيم وإسماعيل عليهما السلام', refs: ['2:127', '2:128', '14:40', '14:41', '26:83', '26:84', '26:85'] },
  { who: 'يوسف عليه السلام', refs: ['12:101'] },
  { who: 'موسى عليه السلام', refs: ['20:25', '20:26', '20:27', '20:28', '28:16', '28:24'] },
  { who: 'أيوب عليه السلام', refs: ['21:83'] },
  { who: 'يونس عليه السلام', refs: ['21:87'] },
  { who: 'زكريا عليه السلام', refs: ['3:38', '21:89'] },
  { who: 'سليمان عليه السلام', refs: ['27:19'] },
  { who: 'أصحاب الكهف', refs: ['18:10'] },
  { who: 'دعاء الوالدين', refs: ['17:24', '46:15'] },
  { who: 'خير الدنيا والآخرة', refs: ['2:201'] },
  { who: 'الثبات والصبر', refs: ['2:250', '3:8', '3:147'] },
  { who: 'خواتيم سورة البقرة', refs: ['2:286'] },
  { who: 'أولو الألباب', refs: ['3:191', '3:192', '3:193', '3:194'] },
  { who: 'طلب العلم', refs: ['20:114'] },
  { who: 'الذرية والأزواج', refs: ['25:74'] },
  { who: 'الاستعاذة', refs: ['23:97', '23:98'] },
  { who: 'المغفرة والرحمة', refs: ['23:109', '23:118', '3:16'] },
  { who: 'الإخوة في الإيمان', refs: ['59:10'] },
  { who: 'المؤمنون يوم القيامة', refs: ['66:8'] },
];

chrome({ title: 'أدعية من القرآن', sub: 'بنص المصحف الشريف' });
const main = $('main');
const SURAH = {};

// Whole surahs are loaded (the same files the Quran page uses), one at a
// time, so the free API is not flooded with requests.
let queue = Promise.resolve();
function surah(n) {
  if (!SURAH[n]) {
    SURAH[n] = queue.then(() => getJSON(`https://api.alquran.cloud/v1/surah/${n}/quran-uthmani`, { maxAgeH: 24 * 365 }));
    queue = SURAH[n].catch(() => null);
  }
  return SURAH[n];
}
async function ayah(ref) {
  const [s, a] = ref.split(':').map(Number);
  const d = (await surah(s)).data;
  const x = d.ayahs[a - 1];
  return { text: x.text, numberInSurah: x.numberInSurah, surah: { number: d.number, name: d.name } };
}

for (const g of DUAS) {
  const box = h('p', { class: 'ayah-text' }, '…');
  const refLine = h('p', { class: 'muted small' });
  const card = h('div', { class: 'card' }, h('b', { class: 'gold' }, g.who), box, refLine);
  main.append(card);
  (async () => {
    try {
      const all = await Promise.all(g.refs.map(ayah));
      clear(box);
      for (const a of all) box.append(a.text, h('span', { class: 'muted' }, ` ﴿${a.numberInSurah}﴾ `));
      const s = all[0].surah.name;
      const nums = all.map((a) => a.numberInSurah);
      const label = `${s}: ${nums.length > 1 ? `${nums[0]}–${nums[nums.length - 1]}` : nums[0]}`;
      refLine.textContent = label + ' ';
      const plain = all.map((a) => a.text).join(' ');
      refLine.append(
        h('a', { href: `quran.html?s=${all[0].surah.number}#a${nums[0]}` }, 'في المصحف'), ' · ',
        h('button', { class: 'linkish', onclick: () => copyText(`﴿${plain}﴾ [${label}]`) }, 'نسخ'), ' · ',
        h('button', { class: 'linkish', onclick: () => shareText(g.who, `﴿${plain}﴾ [${label}]`) }, 'مشاركة'));
    } catch (e) { console.warn(e); failed(box, 'تعذّر تحميل الآيات.'); }
  })();
}
main.append(h('p', { class: 'source-note' }, 'النص: مصحف المدينة برواية حفص (AlQuran Cloud). كل دعاء يُحمَّل بآياته من المصحف نفسه.'));
