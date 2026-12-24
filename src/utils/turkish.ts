const TURKISH_LETTER_RE = /[^A-ZÇĞİÖŞÜ]/g;

export function toTurkishUpper(input: string): string {
  return input
    .replace(/i/g, 'İ')
    .replace(/ı/g, 'I')
    .toLocaleUpperCase('tr-TR');
}

export function sanitizeTurkishWord(input: string): string {
  return toTurkishUpper(input).replace(TURKISH_LETTER_RE, '');
}

export function turkishCompare(a: string, b: string): number {
  return a.localeCompare(b, 'tr-TR');
}

export function matchesTurkishPattern(word: string, rawPattern: string): boolean {
  const normalizedWord = sanitizeTurkishWord(word);
  const cleaned = toTurkishUpper(rawPattern)
    .replace(/\s+/g, '')
    .replace(/[^A-ZÇĞİÖŞÜ_?.*]/g, '');

  if (!cleaned) return true;

  if (cleaned.includes('*')) {
    const escaped = cleaned
      .replace(/[.+^${}()|[\]\\]/g, '\\$&')
      .replace(/\*/g, '.*')
      .replace(/[_?]/g, '.');
    return new RegExp(`^${escaped}$`).test(normalizedWord);
  }

  const hasWildcard = /[_?.]/.test(cleaned);
  if (!hasWildcard) {
    return normalizedWord.includes(cleaned);
  }

  if (normalizedWord.length !== cleaned.length) return false;
  for (let i = 0; i < cleaned.length; i++) {
    const ch = cleaned[i];
    if (ch !== '_' && ch !== '?' && ch !== '.' && normalizedWord[i] !== ch) {
      return false;
    }
  }
  return true;
}

export function formatRelativeTimeTr(timestamp: number): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - timestamp) / 1000));
  if (diffSec < 15) return 'Az önce kaydedildi';
  if (diffSec < 60) return `${diffSec} saniye önce kaydedildi`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} dakika önce kaydedildi`;
  const diffHour = Math.floor(diffMin / 60);
  if (diffHour < 24) return `${diffHour} saat önce kaydedildi`;
  return new Intl.DateTimeFormat('tr-TR', {
    day: 'numeric',
    month: 'long',
  }).format(new Date(timestamp));
}

export function slugifyTr(input: string): string {
  const map: Record<string, string> = {
    ç: 'c',
    ğ: 'g',
    ı: 'i',
    i: 'i',
    ö: 'o',
    ş: 's',
    ü: 'u',
    Ç: 'c',
    Ğ: 'g',
    İ: 'i',
    I: 'i',
    Ö: 'o',
    Ş: 's',
    Ü: 'u',
  };
  return (
    input
      .split('')
      .map((ch) => map[ch] ?? ch)
      .join('')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'bulmaca'
  );
}

export function toPuzAscii(input: string): string {
  const map: Record<string, string> = {
    Ç: 'C',
    Ğ: 'G',
    İ: 'I',
    Ö: 'O',
    Ş: 'S',
    Ü: 'U',
    ç: 'c',
    ğ: 'g',
    ı: 'i',
    ö: 'o',
    ş: 's',
    ü: 'u',
  };
  return input
    .split('')
    .map((ch) => map[ch] ?? ch)
    .join('')
    .replace(/[^\x20-\x7E]/g, '');
}
