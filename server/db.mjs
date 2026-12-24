import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import {
  createStarterIssue,
  parsePrimaryWords,
  parseTdkWords,
  sanitizeTurkishWord,
} from './seedParser.mjs';

const { Pool } = pg;

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

export const pool = new Pool({
  connectionString:
    process.env.DATABASE_URL ??
    'postgresql://bulmaca:bulmaca@localhost:5432/bulmaca',
});

function rowToIssue(row) {
  return {
    id: row.id,
    issueNumber: Number(row.issue_number),
    title: row.title,
    author: row.author,
    rows: Number(row.rows),
    cols: Number(row.cols),
    cells: row.cells,
    images: row.images,
    clues: row.clues,
    excludedWords: row.excluded_words,
    updatedAt: Number(row.updated_at),
  };
}

function rowToWord(row) {
  const entry = {
    word: row.word,
    source: row.source,
    score: Number(row.score),
  };
  if (row.clue) entry.clue = row.clue;
  return entry;
}

export async function waitForDb(retries = 12, delayMs = 1500) {
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      await pool.query('SELECT 1');
      return;
    } catch (err) {
      if (attempt === retries) throw err;
      console.log(
        `PostgreSQL bağlantısı bekleniyor (${attempt}/${retries})...`
      );
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
}

async function seedWordsIfEmpty(client) {
  const countRes = await client.query('SELECT COUNT(*)::int AS count FROM words');
  if (countRes.rows[0].count > 0) return;

  const primaryPath = path.join(ROOT_DIR, 'kelimeler.txt');
  const tdkPath = path.join(ROOT_DIR, 'src', 'data', 'tdk_common.txt');

  const rawPrimary = fs.existsSync(primaryPath)
    ? fs.readFileSync(primaryPath, 'utf8')
    : '';
  const rawTdk = fs.existsSync(tdkPath)
    ? fs.readFileSync(tdkPath, 'utf8')
    : '';

  const primaryEntries = parsePrimaryWords(rawPrimary);
  const primarySet = new Set(primaryEntries.map((e) => e.word));
  const tdkEntries = parseTdkWords(rawTdk, primarySet);
  const allEntries = [...primaryEntries, ...tdkEntries];

  const BATCH_SIZE = 500;
  for (let i = 0; i < allEntries.length; i += BATCH_SIZE) {
    const batch = allEntries.slice(i, i + BATCH_SIZE);
    const values = [];
    const placeholders = batch.map((entry, idx) => {
      const base = idx * 4;
      values.push(entry.word, entry.source, entry.score, entry.clue ?? null);
      return `($${base + 1}, $${base + 2}, $${base + 3}, $${base + 4})`;
    });
    await client.query(
      `INSERT INTO words (word, source, score, clue)
       VALUES ${placeholders.join(', ')}
       ON CONFLICT (word) DO NOTHING`,
      values
    );
  }

  console.log(
    `Sözlük DB'ye yüklendi: ${primaryEntries.length} birincil, ${tdkEntries.length} TDK yedek.`
  );
}

async function seedStarterIssueIfEmpty(client) {
  const countRes = await client.query('SELECT COUNT(*)::int AS count FROM issues');
  if (countRes.rows[0].count > 0) return;

  const starter = createStarterIssue(1);
  await client.query(
    `INSERT INTO issues
       (id, issue_number, title, author, rows, cols, cells, images, clues, excluded_words, updated_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, $8::jsonb, $9::jsonb, $10::jsonb, $11)
     ON CONFLICT (id) DO NOTHING`,
    [
      starter.id,
      starter.issueNumber,
      starter.title,
      starter.author,
      starter.rows,
      starter.cols,
      JSON.stringify(starter.cells),
      JSON.stringify(starter.images),
      JSON.stringify(starter.clues),
      JSON.stringify(starter.excludedWords),
      starter.updatedAt,
    ]
  );

  await client.query(
    `INSERT INTO studio_settings (key, value)
     VALUES ('active_issue_id', $1::jsonb)
     ON CONFLICT (key) DO NOTHING`,
    [JSON.stringify(starter.id)]
  );

  console.log(`Başlangıç bulmacası DB'ye eklendi: ${starter.id}`);
}

export async function initDatabase() {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    await client.query(`
      CREATE TABLE IF NOT EXISTS issues (
        id TEXT PRIMARY KEY,
        issue_number INTEGER NOT NULL,
        title TEXT NOT NULL,
        author TEXT NOT NULL,
        rows INTEGER NOT NULL,
        cols INTEGER NOT NULL,
        cells JSONB NOT NULL,
        images JSONB NOT NULL,
        clues JSONB NOT NULL,
        excluded_words JSONB NOT NULL,
        updated_at BIGINT NOT NULL
      )
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS words (
        word TEXT PRIMARY KEY,
        source TEXT NOT NULL CHECK (source IN ('primary', 'tdk')),
        score INTEGER NOT NULL DEFAULT 60,
        clue TEXT
      )
    `);

    await client.query(`
      CREATE INDEX IF NOT EXISTS idx_words_source_score
      ON words (source, score DESC)
    `);

    await client.query(`
      CREATE TABLE IF NOT EXISTS studio_settings (
        key TEXT PRIMARY KEY,
        value JSONB NOT NULL
      )
    `);

    await seedWordsIfEmpty(client);
    await seedStarterIssueIfEmpty(client);

    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

export async function getWords() {
  const res = await pool.query(`
    SELECT word, source, score, clue
    FROM words
    ORDER BY
      CASE WHEN source = 'primary' THEN 0 ELSE 1 END ASC,
      score DESC,
      word ASC
  `);
  return res.rows.map(rowToWord);
}

export async function getStudioState() {
  const [issuesRes, words, activeRes] = await Promise.all([
    pool.query(`
      SELECT id, issue_number, title, author, rows, cols, cells, images, clues, excluded_words, updated_at
      FROM issues
      ORDER BY issue_number ASC, updated_at ASC
    `),
    getWords(),
    pool.query(`SELECT value FROM studio_settings WHERE key = 'active_issue_id'`),
  ]);

  const issues = issuesRes.rows.map(rowToIssue);
  const storedActive =
    activeRes.rows.length > 0 && typeof activeRes.rows[0].value === 'string'
      ? activeRes.rows[0].value
      : null;

  const activeExists = storedActive && issues.some((i) => i.id === storedActive);
  const activeIssueId = activeExists ? storedActive : issues[0]?.id ?? '';

  return {
    activeIssueId,
    issues,
    words,
  };
}

export async function setActiveIssueId(activeIssueId) {
  await pool.query(
    `INSERT INTO studio_settings (key, value)
     VALUES ('active_issue_id', $1::jsonb)
     ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`,
    [JSON.stringify(activeIssueId)]
  );
}

export async function upsertIssue(issue) {
  const res = await pool.query(
    `INSERT INTO issues
       (id, issue_number, title, author, rows, cols, cells, images, clues, excluded_words, updated_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, $8::jsonb, $9::jsonb, $10::jsonb, $11)
     ON CONFLICT (id) DO UPDATE SET
       issue_number = EXCLUDED.issue_number,
       title = EXCLUDED.title,
       author = EXCLUDED.author,
       rows = EXCLUDED.rows,
       cols = EXCLUDED.cols,
       cells = EXCLUDED.cells,
       images = EXCLUDED.images,
       clues = EXCLUDED.clues,
       excluded_words = EXCLUDED.excluded_words,
       updated_at = EXCLUDED.updated_at
     RETURNING id, issue_number, title, author, rows, cols, cells, images, clues, excluded_words, updated_at`,
    [
      issue.id,
      Math.max(1, Math.round(Number(issue.issueNumber) || 1)),
      String(issue.title ?? 'Çengel Bulmaca'),
      String(issue.author ?? 'Editör Masası'),
      Math.max(5, Math.min(21, Math.round(Number(issue.rows) || 9))),
      Math.max(5, Math.min(21, Math.round(Number(issue.cols) || 9))),
      JSON.stringify(issue.cells),
      JSON.stringify(Array.isArray(issue.images) ? issue.images : []),
      JSON.stringify(
        issue.clues && typeof issue.clues === 'object' ? issue.clues : {}
      ),
      JSON.stringify(
        Array.isArray(issue.excludedWords) ? issue.excludedWords : []
      ),
      Number.isFinite(Number(issue.updatedAt))
        ? Math.round(Number(issue.updatedAt))
        : Date.now(),
    ]
  );
  return rowToIssue(res.rows[0]);
}

export async function deleteIssue(id) {
  const res = await pool.query('DELETE FROM issues WHERE id = $1 RETURNING id', [
    id,
  ]);
  return res.rowCount > 0;
}

export async function upsertWord({ word, source, score, clue }) {
  const clean = sanitizeTurkishWord(word);
  if (clean.length < 2 || clean.length > 25) {
    throw new Error('Geçersiz kelime uzunluğu (2–25 harf).');
  }
  const safeSource = source === 'tdk' ? 'tdk' : 'primary';
  const safeScore = Number.isFinite(Number(score))
    ? Math.max(0, Math.min(100, Math.round(Number(score))))
    : safeSource === 'primary'
    ? 100
    : 60;
  const safeClue =
    typeof clue === 'string' && clue.trim() ? clue.trim() : null;

  const res = await pool.query(
    `INSERT INTO words (word, source, score, clue)
     VALUES ($1, $2, $3, $4)
     ON CONFLICT (word) DO UPDATE SET
       source = EXCLUDED.source,
       score = EXCLUDED.score,
       clue = EXCLUDED.clue
     RETURNING word, source, score, clue`,
    [clean, safeSource, safeScore, safeClue]
  );
  return rowToWord(res.rows[0]);
}

export async function updateWord(rawWord, { score, clue }) {
  const clean = sanitizeTurkishWord(rawWord);
  if (!clean) return null;

  const updates = [];
  const values = [];
  let idx = 1;

  if (score !== undefined) {
    const safeScore = Math.max(0, Math.min(100, Math.round(Number(score))));
    if (!Number.isFinite(safeScore)) {
      throw new Error('Geçersiz puan değeri.');
    }
    updates.push(`score = $${idx++}`);
    values.push(safeScore);
  }

  if (clue !== undefined) {
    const safeClue =
      typeof clue === 'string' && clue.trim() ? clue.trim() : null;
    updates.push(`clue = $${idx++}`);
    values.push(safeClue);
  }

  if (updates.length === 0) {
    const existing = await pool.query(
      'SELECT word, source, score, clue FROM words WHERE word = $1',
      [clean]
    );
    return existing.rows[0] ? rowToWord(existing.rows[0]) : null;
  }

  values.push(clean);
  const res = await pool.query(
    `UPDATE words
     SET ${updates.join(', ')}
     WHERE word = $${idx}
     RETURNING word, source, score, clue`,
    values
  );
  return res.rows[0] ? rowToWord(res.rows[0]) : null;
}

export async function deleteWord(rawWord) {
  const clean = sanitizeTurkishWord(rawWord);
  if (!clean) return false;
  const res = await pool.query('DELETE FROM words WHERE word = $1 RETURNING word', [
    clean,
  ]);
  return res.rowCount > 0;
}
