import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const TDK_URL =
  'https://raw.githubusercontent.com/CanNuhlar/Turkce-Kelime-Listesi/master/turkce_kelime_listesi.txt';
const FREQ_URL =
  'https://raw.githubusercontent.com/hermitdave/FrequencyWords/master/content/2018/tr/tr_50k.txt';

function toTurkishUpper(input) {
  return input
    .replace(/[ââ]/gi, 'A')
    .replace(/[îî]/gi, 'İ')
    .replace(/[ûû]/gi, 'U')
    .replace(/i/g, 'İ')
    .replace(/ı/g, 'I')
    .toLocaleUpperCase('tr-TR');
}

function normalizeWord(raw) {
  const cleaned = toTurkishUpper(raw.trim());
  if (!/^[A-ZÇĞİÖŞÜ]{2,15}$/.test(cleaned)) return '';
  return cleaned;
}

async function main() {
  console.log('Fetching TDK headwords...');
  const tdkRes = await fetch(TDK_URL);
  if (!tdkRes.ok) throw new Error(`TDK fetch failed: ${tdkRes.status}`);
  const tdkText = await tdkRes.text();

  console.log('Fetching Turkish frequency corpus...');
  const freqRes = await fetch(FREQ_URL);
  if (!freqRes.ok) throw new Error(`Freq fetch failed: ${freqRes.status}`);
  const freqText = await freqRes.text();

  const tdkSet = new Set();
  for (const line of tdkText.split(/\r?\n/)) {
    const w = normalizeWord(line);
    if (w) tdkSet.add(w);
  }
  console.log(`Unique clean TDK words: ${tdkSet.size}`);

  const commonMap = new Map();
  for (const line of freqText.split(/\r?\n/)) {
    const parts = line.trim().split(/\s+/);
    if (parts.length < 2) continue;
    const count = Number(parts[1]);
    if (!Number.isFinite(count) || count < 15) continue;
    const w = normalizeWord(parts[0]);
    if (!w || !tdkSet.has(w)) continue;
    // Skip English/foreign stray short tokens not genuine Turkish crossword staples
    if (!commonMap.has(w) || count > commonMap.get(w)) {
      commonMap.set(w, count);
    }
  }

  // Sort by real-world frequency descending, keep top 8,500 everyday TDK words
  const sortedByFreq = Array.from(commonMap.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8500);

  if (sortedByFreq.length < 3000) {
    throw new Error(`Intersection too small: ${sortedByFreq.length}`);
  }

  const total = sortedByFreq.length;
  const scored = sortedByFreq.map(([word], idx) => {
    const ratio = 1 - idx / Math.max(1, total - 1);
    const score = Math.round(45 + ratio * 35); // 45..80
    return { word, score };
  });

  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return a.word.localeCompare(b.word, 'tr-TR');
  });

  const outPath = resolve('src/data/tdk_common.txt');
  const output = scored.map((e) => `${e.word};${e.score}`).join('\n') + '\n';
  writeFileSync(outPath, output, 'utf8');

  console.log(`Wrote ${scored.length} common TDK words to ${outPath}`);
  console.log('Top 20:', scored.slice(0, 20).map((e) => `${e.word}(${e.score})`).join(', '));
  const mid = Math.floor(scored.length / 2);
  console.log('Mid 20:', scored.slice(mid, mid + 20).map((e) => `${e.word}(${e.score})`).join(', '));
  console.log('Bottom 20:', scored.slice(-20).map((e) => `${e.word}(${e.score})`).join(', '));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
