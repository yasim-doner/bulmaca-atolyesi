import { describe, expect, it } from 'vitest';
import {
  clearClueFitCache,
  countTurkishSyllables,
  fitClueText,
  fitSplitCluePair,
  getValidHyphenSplits,
  syllabifyTurkishWord,
} from './turkishHyphenation';

function reconstructText(lines: string[]): string {
  let out = '';
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (i === 0) {
      out = line;
    } else if (out.endsWith('-')) {
      out = out.slice(0, -1) + line;
    } else {
      out = `${out} ${line}`;
    }
  }
  return out;
}

describe('turkishHyphenation', () => {
  it('syllabifies Turkish words following TDK rules', () => {
    expect(syllabifyTurkishWord('Görseldeki')).toEqual(['Gör', 'sel', 'de', 'ki']);
    expect(syllabifyTurkishWord('Zambakgillerden')).toEqual([
      'Zam',
      'bak',
      'gil',
      'ler',
      'den',
    ]);
    expect(syllabifyTurkishWord('Atardamar')).toEqual(['A', 'tar', 'da', 'mar']);
    expect(syllabifyTurkishWord('Potansiyelin')).toEqual([
      'Po',
      'tan',
      'si',
      'ye',
      'lin',
    ]);
    expect(syllabifyTurkishWord('Elektrik')).toEqual(['E', 'lek', 'trik']);
    expect(syllabifyTurkishWord('Kontrol')).toEqual(['Kon', 'trol']);
    expect(syllabifyTurkishWord('Türkçe')).toEqual(['Türk', 'çe']);
    expect(syllabifyTurkishWord('Biberlerin')).toEqual(['Bi', 'ber', 'le', 'rin']);
    expect(syllabifyTurkishWord('Satrançta')).toEqual(['Sat', 'ranç', 'ta']);
    expect(syllabifyTurkishWord('Saat')).toEqual(['Sa', 'at']);
    expect(syllabifyTurkishWord('Aile')).toEqual(['A', 'i', 'le']);
    expect(syllabifyTurkishWord('Platin’in')).toEqual(['Pla', 'tin’', 'in']);
  });

  it('never leaves a single syllable on either side when hyphenating', () => {
    for (const shortWord of ['Kimyager', 'Elektrik', 'Satrançta', 'Platin’in', 'Nota']) {
      expect(getValidHyphenSplits(shortWord)).toEqual([]);
    }

    for (const longWord of [
      'Görseldeki',
      'Atardamar',
      'Zambakgillerden',
      'Potansiyelin',
      'Artırılmış',
    ]) {
      const splits = getValidHyphenSplits(longWord);
      expect(splits.length).toBeGreaterThan(0);
      for (const sp of splits) {
        expect(sp.left.endsWith('-')).toBe(true);
        const leftClean = sp.left.slice(0, -1);
        expect(countTurkishSyllables(leftClean)).toBeGreaterThanOrEqual(2);
        expect(countTurkishSyllables(sp.right)).toBeGreaterThanOrEqual(2);
        expect(leftClean + sp.right).toBe(longWord);
      }
    }
  });

  it('fits long clues completely without losing characters or creating single-syllable breaks', () => {
    clearClueFitCache();
    const clues = [
      'Yapay zekâyı dış belgeyle besleyen yöntem (kıs.)',
      'Zambakgillerden bir süs bitkisi',
      'Euler’in dokuz nokta çemberi',
      'Satrançta taş verme taktiği',
    ];

    const boxes = [
      { boxWidth: 48, boxHeight: 48, isSplit: false },
      { boxWidth: 48, boxHeight: 23.5, isSplit: true },
    ];

    for (const clue of clues) {
      for (const box of boxes) {
        const res = fitClueText(clue, box);
        expect(res.lines.length).toBeGreaterThan(0);
        expect(res.fontSize).toBeGreaterThanOrEqual(4.5);
        expect(reconstructText(res.lines)).toBe(clue);

        // Verify no hyphenated line end leaves a single-syllable fragment
        for (let i = 0; i < res.lines.length - 1; i++) {
          const line = res.lines[i];
          if (line.endsWith('-')) {
            const leftFrag = line.split(/\s+/).pop()!.slice(0, -1);
            const rightFrag = res.lines[i + 1].split(/\s+/)[0].replace(/-$/, '');
            expect(countTurkishSyllables(leftFrag)).toBeGreaterThanOrEqual(2);
            expect(countTurkishSyllables(rightFrag)).toBeGreaterThanOrEqual(2);
          }
        }
      }
    }
  });

  it('dynamically adjusts split clue box divider ratios based on text size', () => {
    clearClueFitCache();
    const cellSize = 48;
    const shortClue = 'Bir nota';
    const longClue = 'Yapay zekâyı dış belgeyle besleyen yöntem (kıs.)';

    const fixedBottom = fitClueText(longClue, {
      boxWidth: cellSize,
      boxHeight: (cellSize - 1) * 0.5,
      isSplit: true,
    });

    const shortTopLongBottom = fitSplitCluePair(shortClue, longClue, cellSize);
    expect(shortTopLongBottom.topRatio).toBeLessThan(0.45);
    expect(shortTopLongBottom.bottomFit.fontSize).toBeGreaterThanOrEqual(
      fixedBottom.fontSize
    );

    const longTopShortBottom = fitSplitCluePair(longClue, shortClue, cellSize);
    expect(longTopShortBottom.topRatio).toBeGreaterThan(0.55);

    const balanced = fitSplitCluePair('Bir nota', 'Bir sayı', cellSize);
    expect(balanced.topRatio).toBe(0.5);

    const bothEmpty = fitSplitCluePair('', '', cellSize);
    expect(bothEmpty.topRatio).toBe(0.5);

    const singleMax = Math.min(11.5, Math.max(7.5, cellSize * 0.175));
    const splitMax = Math.min(10, Math.max(7, cellSize * 0.145));
    expect(
      fitClueText('', { boxWidth: cellSize, boxHeight: cellSize, isSplit: false })
        .fontSize
    ).toBeLessThanOrEqual(singleMax);
    expect(
      fitClueText('Bir', { boxWidth: cellSize, boxHeight: cellSize, isSplit: false })
        .fontSize
    ).toBeLessThanOrEqual(singleMax);
    expect(bothEmpty.topFit.fontSize).toBeLessThanOrEqual(splitMax);
    expect(
      fitClueText('Bir', { boxWidth: cellSize, boxHeight: 23.5, isSplit: true })
        .fontSize
    ).toBeLessThanOrEqual(splitMax);
  });
});
