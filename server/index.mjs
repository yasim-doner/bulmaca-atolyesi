import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import {
  deleteIssue,
  deleteWord,
  getStudioState,
  getWords,
  initDatabase,
  pool,
  setActiveIssueId,
  updateWord,
  upsertIssue,
  upsertWord,
  waitForDb,
} from './db.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const DIST_DIR = path.join(ROOT_DIR, 'dist');
const PORT = Number(process.env.PORT) || 3000;

const app = express();
app.use(express.json({ limit: '25mb' }));

app.get('/api/health', async (_req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ ok: true, db: 'connected' });
  } catch (err) {
    res.status(503).json({
      ok: false,
      db: 'disconnected',
      error: err instanceof Error ? err.message : 'Database unavailable',
    });
  }
});

app.get('/api/studio', async (_req, res) => {
  try {
    const state = await getStudioState();
    res.json(state);
  } catch (err) {
    console.error('GET /api/studio error:', err);
    res.status(500).json({ error: 'Stüdyo verileri alınamadı.' });
  }
});

app.put('/api/studio/active', async (req, res) => {
  const activeIssueId = req.body?.activeIssueId;
  if (typeof activeIssueId !== 'string' || !activeIssueId.trim()) {
    res.status(400).json({ error: 'Geçersiz activeIssueId.' });
    return;
  }
  try {
    await setActiveIssueId(activeIssueId.trim());
    res.json({ ok: true, activeIssueId: activeIssueId.trim() });
  } catch (err) {
    console.error('PUT /api/studio/active error:', err);
    res.status(500).json({ error: 'Aktif bulmaca güncellenemedi.' });
  }
});

app.put('/api/issues/:id', async (req, res) => {
  const id = req.params.id;
  const payload = req.body;
  if (
    !id ||
    !payload ||
    typeof payload !== 'object' ||
    !Array.isArray(payload.cells) ||
    payload.cells.length === 0
  ) {
    res.status(400).json({ error: 'Geçersiz bulmaca verisi.' });
    return;
  }
  try {
    const saved = await upsertIssue({ ...payload, id });
    res.json(saved);
  } catch (err) {
    console.error('PUT /api/issues/:id error:', err);
    res.status(500).json({ error: 'Bulmaca kaydedilemedi.' });
  }
});

app.delete('/api/issues/:id', async (req, res) => {
  try {
    const removed = await deleteIssue(req.params.id);
    if (!removed) {
      res.status(404).json({ error: 'Bulmaca bulunamadı.' });
      return;
    }
    res.json({ ok: true });
  } catch (err) {
    console.error('DELETE /api/issues/:id error:', err);
    res.status(500).json({ error: 'Bulmaca silinemedi.' });
  }
});

app.get('/api/words', async (_req, res) => {
  try {
    const words = await getWords();
    res.json(words);
  } catch (err) {
    console.error('GET /api/words error:', err);
    res.status(500).json({ error: 'Sözlük alınamadı.' });
  }
});

app.post('/api/words', async (req, res) => {
  try {
    const entry = await upsertWord(req.body ?? {});
    res.status(201).json(entry);
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : 'Kelime eklenemedi.',
    });
  }
});

app.patch('/api/words/:word', async (req, res) => {
  try {
    const updated = await updateWord(req.params.word, req.body ?? {});
    if (!updated) {
      res.status(404).json({ error: 'Kelime bulunamadı.' });
      return;
    }
    res.json(updated);
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : 'Kelime güncellenemedi.',
    });
  }
});

app.delete('/api/words/:word', async (req, res) => {
  try {
    const removed = await deleteWord(req.params.word);
    if (!removed) {
      res.status(404).json({ error: 'Kelime bulunamadı.' });
      return;
    }
    res.json({ ok: true });
  } catch (err) {
    console.error('DELETE /api/words/:word error:', err);
    res.status(500).json({ error: 'Kelime silinemedi.' });
  }
});

if (fs.existsSync(DIST_DIR)) {
  app.use(express.static(DIST_DIR));
  app.use((req, res, next) => {
    if (req.method !== 'GET' || req.path.startsWith('/api/')) {
      next();
      return;
    }
    res.sendFile(path.join(DIST_DIR, 'index.html'));
  });
}

async function start() {
  await waitForDb();
  await initDatabase();
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Bulmaca Atölyesi sunucusu hazır: http://0.0.0.0:${PORT}`);
  });
}

start().catch((err) => {
  console.error('Sunucu başlatılamadı:', err);
  process.exit(1);
});
