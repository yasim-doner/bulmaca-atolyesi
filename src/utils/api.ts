import type { PuzzleIssue, WordScoreEntry } from '../types/crossword';

export interface StudioApiState {
  activeIssueId: string;
  issues: PuzzleIssue[];
  words: WordScoreEntry[];
}

export async function fetchStudioFromDb(): Promise<StudioApiState | null> {
  try {
    const res = await fetch('/api/studio', { cache: 'no-store' });
    if (!res.ok) return null;
    const data = (await res.json()) as Partial<StudioApiState>;
    if (!data || !Array.isArray(data.issues) || !Array.isArray(data.words)) {
      return null;
    }
    return {
      activeIssueId:
        typeof data.activeIssueId === 'string' ? data.activeIssueId : '',
      issues: data.issues,
      words: data.words,
    };
  } catch {
    return null;
  }
}

export async function saveIssueToDb(issue: PuzzleIssue): Promise<boolean> {
  try {
    const res = await fetch(`/api/issues/${encodeURIComponent(issue.id)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(issue),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function deleteIssueFromDb(id: string): Promise<boolean> {
  try {
    const res = await fetch(`/api/issues/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function setActiveIssueInDb(
  activeIssueId: string
): Promise<boolean> {
  try {
    const res = await fetch('/api/studio/active', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ activeIssueId }),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function fetchWordsFromDb(): Promise<WordScoreEntry[] | null> {
  try {
    const res = await fetch('/api/words', { cache: 'no-store' });
    if (!res.ok) return null;
    const data = (await res.json()) as unknown;
    return Array.isArray(data) ? (data as WordScoreEntry[]) : null;
  } catch {
    return null;
  }
}

export async function updateWordScoreInDb(
  word: string,
  score: number
): Promise<boolean> {
  try {
    const res = await fetch(`/api/words/${encodeURIComponent(word)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ score }),
    });
    return res.ok;
  } catch {
    return false;
  }
}
