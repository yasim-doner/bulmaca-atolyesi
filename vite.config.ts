import fs from 'node:fs';
import path from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

interface LiveStateSlot {
  id: string;
  direction: 'across' | 'down';
  row: number;
  col: number;
  length: number;
  pattern: string;
  isComplete: boolean;
  hosted: boolean;
  clue: string;
}

interface LiveStatePayload {
  syncedAt: string;
  issue: {
    id: string;
    issueNumber: number;
    title: string;
    rows: number;
    cols: number;
    updatedAt: number;
    clues: Record<string, string>;
    images: Array<{
      id: string;
      sourceId: string;
      row: number;
      col: number;
      width: number;
      height: number;
      hasDataUrl: boolean;
    }>;
    cells: Array<Array<{ kind: 'letter' | 'clue'; letter: string }>>;
  };
  summary: {
    totalSlots: number;
    filledLetterCells: number;
    totalLetterCells: number;
    fillPct: number;
    unhostedCount: number;
    emptyClueCount: number;
  };
  gridLines: string[];
  slots: LiveStateSlot[];
}

const MAX_BODY_BYTES = 2 * 1024 * 1024;
const STATE_FILE = path.resolve(process.cwd(), '.live-state.json');
const PATCH_FILE = path.resolve(process.cwd(), '.live-patch.json');

function readPersistedState(): LiveStatePayload | null {
  try {
    if (!fs.existsSync(STATE_FILE)) return null;
    const raw = fs.readFileSync(STATE_FILE, 'utf8');
    return JSON.parse(raw) as LiveStatePayload;
  } catch {
    return null;
  }
}

function formatStateAsText(state: LiveStatePayload): string {
  const { issue, summary, gridLines, slots, syncedAt } = state;
  const lines: string[] = [];

  lines.push(
    `Sayı ${issue.issueNumber} · ${issue.title} · ${issue.rows}×${issue.cols} · %${summary.fillPct}`
  );
  lines.push(
    `Hücre: ${summary.filledLetterCells}/${summary.totalLetterCells} · Slot: ${summary.totalSlots} · Sahipsiz: ${summary.unhostedCount} · Boş kutu: ${summary.emptyClueCount}`
  );
  lines.push(`Güncelleme: ${syncedAt}`);

  if (issue.images.length > 0) {
    lines.push('Görseller:');
    for (const img of issue.images) {
      lines.push(
        `  - ${img.id}: row=${img.row} col=${img.col} (${img.width}×${img.height}) data=${img.hasDataUrl ? 'var' : 'yok'}`
      );
    }
  }

  lines.push('');
  const colHeader = Array.from({ length: issue.cols }, (_, c) =>
    String(c).padStart(2, ' ')
  ).join('');
  lines.push(`   ${colHeader}`);
  for (let r = 0; r < gridLines.length; r++) {
    const tokens = gridLines[r].split(' ');
    const rowBody = tokens.map((tok) => tok.padStart(2, ' ')).join('');
    lines.push(`${String(r).padStart(2, ' ')} ${rowBody}`);
  }
  lines.push('   (. boş | # ipucu kutusu | * görsel)');

  const formatSlot = (s: LiveStateSlot) => {
    const stateTag = s.isComplete ? 'TAM' : 'EKSİK';
    const hostTag = s.hosted ? '' : ' [SAHİPSİZ]';
    const clueTag = s.clue ? ` — ${s.clue}` : '';
    return `  ${s.id.padEnd(12, ' ')} (${s.length}) ${s.pattern.padEnd(issue.cols, ' ')} ${stateTag}${hostTag}${clueTag}`;
  };

  const across = slots.filter((s) => s.direction === 'across');
  const down = slots.filter((s) => s.direction === 'down');

  lines.push('');
  lines.push(`YATAY (${across.length}):`);
  for (const s of across) lines.push(formatSlot(s));

  lines.push('');
  lines.push(`DİKEY (${down.length}):`);
  for (const s of down) lines.push(formatSlot(s));

  return lines.join('\n') + '\n';
}

function liveStateApiPlugin(): Plugin {
  let latestState: LiveStatePayload | null = null;

  return {
    name: 'bulmaca-live-state-api',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const urlPath = (req.url ?? '').split('?')[0];
        if (
          urlPath !== '/api/state' &&
          urlPath !== '/api/state/grid' &&
          urlPath !== '/api/patch'
        ) {
          next();
          return;
        }

        res.setHeader('Cache-Control', 'no-store');

        if (req.method === 'OPTIONS') {
          res.statusCode = 204;
          res.end();
          return;
        }

        if (urlPath === '/api/patch') {
          if (req.method === 'GET') {
            if (!fs.existsSync(PATCH_FILE)) {
              res.statusCode = 204;
              res.end();
              return;
            }
            try {
              const raw = fs.readFileSync(PATCH_FILE, 'utf8');
              res.statusCode = 200;
              res.setHeader('Content-Type', 'application/json; charset=utf-8');
              res.end(raw);
            } catch {
              res.statusCode = 204;
              res.end();
            }
            return;
          }

          if (req.method === 'DELETE') {
            try {
              if (fs.existsSync(PATCH_FILE)) {
                fs.unlinkSync(PATCH_FILE);
              }
            } catch {
              // ignore unlink errors
            }
            res.statusCode = 200;
            res.setHeader('Content-Type', 'application/json; charset=utf-8');
            res.end(JSON.stringify({ ok: true }));
            return;
          }

          if (req.method === 'POST') {
            const chunks: Buffer[] = [];
            let totalBytes = 0;
            let aborted = false;

            req.on('data', (chunk: Buffer) => {
              if (aborted) return;
              totalBytes += chunk.length;
              if (totalBytes > MAX_BODY_BYTES) {
                aborted = true;
                res.statusCode = 413;
                res.setHeader('Content-Type', 'application/json; charset=utf-8');
                res.end(JSON.stringify({ error: 'Payload 2 MB sınırını aştı.' }));
                req.destroy();
                return;
              }
              chunks.push(chunk);
            });

            req.on('end', () => {
              if (aborted) return;
              try {
                const bodyText = Buffer.concat(chunks).toString('utf8');
                JSON.parse(bodyText);
                fs.writeFileSync(PATCH_FILE, bodyText, 'utf8');
                res.statusCode = 200;
                res.setHeader('Content-Type', 'application/json; charset=utf-8');
                res.end(JSON.stringify({ ok: true }));
              } catch {
                res.statusCode = 400;
                res.setHeader('Content-Type', 'application/json; charset=utf-8');
                res.end(JSON.stringify({ error: 'Geçersiz JSON gövdesi.' }));
              }
            });
            return;
          }

          res.statusCode = 405;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(JSON.stringify({ error: 'Method Not Allowed' }));
          return;
        }

        if (urlPath === '/api/state' && req.method === 'POST') {
          const chunks: Buffer[] = [];
          let totalBytes = 0;
          let aborted = false;

          req.on('data', (chunk: Buffer) => {
            if (aborted) return;
            totalBytes += chunk.length;
            if (totalBytes > MAX_BODY_BYTES) {
              aborted = true;
              res.statusCode = 413;
              res.setHeader('Content-Type', 'application/json; charset=utf-8');
              res.end(JSON.stringify({ error: 'Payload 2 MB sınırını aştı.' }));
              req.destroy();
              return;
            }
            chunks.push(chunk);
          });

          req.on('end', () => {
            if (aborted) return;
            try {
              const bodyText = Buffer.concat(chunks).toString('utf8');
              const parsed = JSON.parse(bodyText) as LiveStatePayload;
              if (!parsed || typeof parsed !== 'object' || !parsed.issue) {
                res.statusCode = 400;
                res.setHeader('Content-Type', 'application/json; charset=utf-8');
                res.end(JSON.stringify({ error: 'Geçersiz tablo durumu verisi.' }));
                return;
              }
              latestState = parsed;
              fs.writeFileSync(STATE_FILE, JSON.stringify(parsed, null, 2), 'utf8');
              res.statusCode = 200;
              res.setHeader('Content-Type', 'application/json; charset=utf-8');
              res.end(JSON.stringify({ ok: true, syncedAt: parsed.syncedAt }));
            } catch {
              res.statusCode = 400;
              res.setHeader('Content-Type', 'application/json; charset=utf-8');
              res.end(JSON.stringify({ error: 'Geçersiz JSON gövdesi.' }));
            }
          });
          return;
        }

        if (req.method === 'GET') {
          if (!latestState) {
            latestState = readPersistedState();
          }
          if (!latestState) {
            res.statusCode = 404;
            res.setHeader('Content-Type', 'application/json; charset=utf-8');
            res.end(
              JSON.stringify({ error: 'Henüz tarayıcıdan tablo durumu alınmadı.' })
            );
            return;
          }

          if (urlPath === '/api/state/grid') {
            res.statusCode = 200;
            res.setHeader('Content-Type', 'text/plain; charset=utf-8');
            res.end(formatStateAsText(latestState));
            return;
          }

          res.statusCode = 200;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(JSON.stringify(latestState));
          return;
        }

        res.statusCode = 405;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.end(JSON.stringify({ error: 'Method Not Allowed' }));
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), liveStateApiPlugin()],
  server: {
    proxy: {
      '/api/health': process.env.API_PROXY_TARGET ?? 'http://127.0.0.1:3000',
      '/api/studio': process.env.API_PROXY_TARGET ?? 'http://127.0.0.1:3000',
      '/api/issues': process.env.API_PROXY_TARGET ?? 'http://127.0.0.1:3000',
      '/api/words': process.env.API_PROXY_TARGET ?? 'http://127.0.0.1:3000',
    },
    watch: {
      ignored: ['**/.live-state.json', '**/.live-patch.json'],
    },
  },
});
