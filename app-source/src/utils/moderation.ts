/**
 * Input sanitization and lightweight UGC safety filters (Apple Guideline 1.2).
 * All user-authored names, handles, bios, circle titles, and imported share codes
 * pass through these guards before hitting state or disk.
 */

const BLOCKED_TERMS = [
  'puta', 'puto', 'mierda', 'gilipollas', 'cabron', 'cabrón', 'maricon', 'maricón',
  'follar', 'verga', 'polla', 'pene', 'vagina', 'nazi', 'hitler', 'suicid',
  'fuck', 'shit', 'bitch', 'asshole', 'nigger', 'faggot', 'retard', 'cunt',
  'porn', 'nude', 'cocaine', 'heroin', 'meth',
];

const CONTROL_CHARS_RE = /[\u0000-\u001F\u007F]/g;

export function sanitizeProfileText(input: string, maxLen: number): string {
  return input
    .replace(CONTROL_CHARS_RE, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

export function sanitizeHandle(input: string): string {
  const clean = input
    .toLowerCase()
    .replace(/^@+/, '')
    .replace(/[^a-z0-9._-]/g, '')
    .slice(0, 20);
  return clean || 'pouch_user';
}

export function containsBlockedLanguage(text: string): boolean {
  const normalized = text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
  return BLOCKED_TERMS.some((term) => normalized.includes(term));
}

export function isSafeLocalImageUri(uri?: string | null): boolean {
  if (!uri || typeof uri !== 'string') return false;
  const trimmed = uri.trim();
  if (trimmed.length === 0 || trimmed.length > 600) return false;
  return /^(file|content|ph|assets-library):\/\//i.test(trimmed);
}
