export function sanitizeTurkishWord(raw) {
  return String(raw ?? '')
    .toLocaleUpperCase('tr-TR')
    .replace(/[^A-ZÇĞİÖŞÜ]/g, '');
}

export function parsePrimaryWords(raw) {
  const seen = new Set();
  const entries = [];

  for (const line of String(raw ?? '').split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    const sepIdx = trimmed.indexOf(';');
    const rawWord = sepIdx === -1 ? trimmed : trimmed.slice(0, sepIdx);
    const rawClue = sepIdx === -1 ? '' : trimmed.slice(sepIdx + 1).trim();
    const clean = sanitizeTurkishWord(rawWord);
    if (clean.length < 2 || clean.length > 25 || seen.has(clean)) continue;
    seen.add(clean);
    entries.push({
      word: clean,
      source: 'primary',
      score: 100,
      clue: rawClue || null,
    });
  }

  return entries.sort((a, b) => a.word.localeCompare(b.word, 'tr'));
}

export function parseTdkWords(raw, primarySet) {
  const seen = new Set();
  const entries = [];

  for (const line of String(raw ?? '').split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    const [rawWord, rawScore] = trimmed.split(';');
    const clean = sanitizeTurkishWord(rawWord ?? '');
    if (clean.length < 2 || clean.length > 25) continue;
    if (primarySet.has(clean) || seen.has(clean)) continue;
    seen.add(clean);
    const parsedScore = rawScore ? Number(rawScore) : 60;
    const score = Number.isFinite(parsedScore)
      ? Math.max(0, Math.min(99, Math.round(parsedScore)))
      : 60;
    entries.push({
      word: clean,
      source: 'tdk',
      score,
      clue: null,
    });
  }

  return entries.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return a.word.localeCompare(b.word, 'tr');
  });
}

export function createStarterIssue(issueNumber = 1) {
  const rows = 9;
  const cols = 9;
  const cells = Array.from({ length: rows }, () =>
    Array.from({ length: cols }, () => ({ kind: 'letter', letter: '' }))
  );

  const clueCoords = [
    [0, 0],
    [0, 2],
    [0, 4],
    [0, 6],
    [0, 8],
    [1, 6],
    [2, 0],
    [2, 2],
    [3, 5],
    [4, 0],
    [4, 4],
    [4, 8],
    [5, 3],
    [6, 0],
    [6, 6],
    [7, 2],
    [8, 0],
  ];
  for (const [r, c] of clueCoords) {
    cells[r][c].kind = 'clue';
  }

  const writeAcross = (r, c, word) => {
    for (let i = 0; i < word.length; i++) {
      cells[r][c + i].letter = word[i];
    }
  };
  const writeDown = (r, c, word) => {
    for (let i = 0; i < word.length; i++) {
      cells[r + i][c].letter = word[i];
    }
  };

  writeAcross(3, 0, 'KALEM');
  writeDown(3, 2, 'LALE');
  writeDown(1, 4, 'NEM');
  writeAcross(2, 3, 'NEPTÜN');
  writeAcross(5, 4, 'KATOT');
  writeAcross(6, 7, 'FA');

  // Mirror starter pruning: remove empty clue cells that host 0 slots
  const isWall = (r, c) =>
    r < 0 || r >= rows || c < 0 || c >= cols || cells[r][c].kind === 'clue';
  const isClue = (r, c) =>
    r >= 0 && r < rows && c >= 0 && c < cols && cells[r][c].kind === 'clue';

  let changed = true;
  while (changed) {
    changed = false;
    const hosted = new Set();
    const bucketCounts = new Map();

    const assign = (cands) => {
      const valid = cands.filter(([r, c]) => isClue(r, c));
      if (valid.length === 0) return;
      const avail = valid.find(([r, c]) => (bucketCounts.get(`${r},${c}`) ?? 0) < 2);
      const [hr, hc] = avail ?? valid[0];
      const k = `${hr},${hc}`;
      hosted.add(k);
      bucketCounts.set(k, (bucketCounts.get(k) ?? 0) + 1);
    };

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (isWall(r, c)) continue;
        if (isWall(r, c - 1) && !isWall(r, c + 1)) {
          assign([
            [r, c - 1],
            [r - 1, c],
            [r + 1, c],
          ]);
        }
        if (isWall(r - 1, c) && !isWall(r + 1, c)) {
          assign([
            [r - 1, c],
            [r, c - 1],
            [r, c + 1],
          ]);
        }
      }
    }

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (isClue(r, c) && !hosted.has(`${r},${c}`)) {
          cells[r][c].kind = 'letter';
          changed = true;
        }
      }
    }
  }

  return {
    id: 'issue-cengel-1',
    issueNumber,
    title: 'Çengel Bulmaca',
    author: 'Editör Masası',
    rows,
    cols,
    cells,
    images: [],
    clues: {
      '3,0-across': 'Yazı aracı',
      '3,2-down': 'Soğanlı süs bitkisi',
      '1,4-down': 'Havadaki su buharı',
      '2,3-across': 'Sekizinci gezegen',
      '5,4-across': 'Eksi kutup elektrodu',
      '6,7-across': 'Bir müzik notası',
    },
    excludedWords: [],
    updatedAt: Date.now(),
  };
}
