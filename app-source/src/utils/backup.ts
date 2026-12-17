import type { Product } from '../data/catalog';
import type { ActiveTin, CravingLog, FinishedTinRecord, PouchLog, TaperPlan } from '../store/usePouchStore';
import { DEFAULT_THEME_PREFERENCE, type ThemePreference } from '../theme/brandThemes';

/**
 * Defensive sanitizers for user-supplied backups (Settings → Import JSON).
 * A pasted backup is untrusted input: every record is shape-checked, strings are
 * length-capped, numbers are clamped and malformed entries are dropped so a bad
 * file can never crash a screen or write unexpected paths/URLs.
 */

const MAX_BACKUP_CHARS = 5_000_000;
const MAX_LOGS = 50_000;
const MAX_TINS = 500;
const MAX_PRODUCTS = 1_000;
const MAX_SHORT_LIST = 200;

const HEX_RE = /^#[0-9a-fA-F]{6}$/;
const FLAVORS = new Set(['Menta', 'Frutal', 'Cítrico', 'Café/Cola', 'Picante', 'Tabaco']);
const FORMATS = new Set(['Slim', 'Mini', 'Large']);

export function isBackupTooLarge(raw: string): boolean {
  return raw.length > MAX_BACKUP_CHARS;
}

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);

export function cleanStr(v: unknown, max = 120): string | null {
  if (typeof v !== 'string') return null;
  const s = v.replace(/[\u0000-\u001F\u007F]/g, '').trim();
  return s ? s.slice(0, max) : null;
}

export function cleanNum(v: unknown, min: number, max: number): number | null {
  const n = typeof v === 'number' ? v : typeof v === 'string' ? parseFloat(v) : NaN;
  if (!Number.isFinite(n)) return null;
  return Math.min(max, Math.max(min, n));
}

const cleanIso = (v: unknown): string | null => {
  const s = cleanStr(v, 40);
  if (!s) return null;
  const t = Date.parse(s);
  return Number.isFinite(t) ? new Date(t).toISOString() : null;
};

const cleanHex = (v: unknown, fallback = '#00E5A0') => {
  const s = cleanStr(v, 9);
  return s && HEX_RE.test(s) ? s : fallback;
};

/** Only https URLs are allowed for remote images. */
export function cleanHttpsUrl(v: unknown): string | undefined {
  const s = cleanStr(v, 600);
  return s && /^https:\/\/[^\s]+$/i.test(s) ? s : undefined;
}

/** Ids end up in cache file paths; keep them to a safe charset. */
export function cleanId(v: unknown): string | null {
  const s = cleanStr(v, 120);
  if (!s) return null;
  const safe = s.replace(/[^a-zA-Z0-9_.-]/g, '-').replace(/\.{2,}/g, '-');
  return safe || null;
}

export function sanitizeProduct(v: unknown): Product | null {
  if (!isObj(v)) return null;
  const id = cleanId(v.id);
  const brandName = cleanStr(v.brandName, 60);
  const name = cleanStr(v.name, 80);
  if (!id || !brandName || !name) return null;
  const flavor = cleanStr(v.flavorFamily, 20);
  const format = cleanStr(v.format, 20);
  const weight = cleanNum(v.pouchWeightGrams, 0.1, 3) ?? 0.7;
  const mg = cleanNum(v.mgPerPouch, 0, 150) ?? 10;
  return {
    id,
    brandName,
    name,
    flavorFamily: (flavor && FLAVORS.has(flavor) ? flavor : 'Menta') as Product['flavorFamily'],
    format: (format && FORMATS.has(format) ? format : 'Slim') as Product['format'],
    mgPerPouch: mg,
    mgPerGram: cleanNum(v.mgPerGram, 0, 300) ?? Number((mg / weight).toFixed(2)),
    pouchWeightGrams: weight,
    defaultPouchCount: Math.round(cleanNum(v.defaultPouchCount, 1, 100) ?? 20),
    averagePriceEur: cleanNum(v.averagePriceEur, 0, 1000) ?? 5,
    accentHex: cleanHex(v.accentHex),
    imageUrl: cleanHttpsUrl(v.imageUrl),
  };
}

export function sanitizeActiveTin(v: unknown): ActiveTin | null {
  if (!isObj(v)) return null;
  const id = cleanId(v.id);
  const product = sanitizeProduct(v.product);
  if (!id || !product) return null;
  const total = Math.round(cleanNum(v.totalPouches, 1, 100) ?? product.defaultPouchCount);
  return {
    id,
    product,
    purchasePrice: cleanNum(v.purchasePrice, 0, 1000) ?? product.averagePriceEur,
    totalPouches: total,
    remainingPouches: Math.round(cleanNum(v.remainingPouches, 0, total) ?? total),
    openedAt: cleanIso(v.openedAt) ?? new Date().toISOString(),
    accentHex: cleanHex(v.accentHex, product.accentHex),
  };
}

export function sanitizeFinishedTin(v: unknown): FinishedTinRecord | null {
  if (!isObj(v)) return null;
  const id = cleanId(v.id);
  const product = sanitizeProduct(v.product);
  if (!id || !product) return null;
  const now = new Date().toISOString();
  return {
    id,
    product,
    purchasePrice: cleanNum(v.purchasePrice, 0, 1000) ?? product.averagePriceEur,
    totalPouches: Math.round(cleanNum(v.totalPouches, 1, 100) ?? product.defaultPouchCount),
    pouchesConsumedByUser: Math.round(cleanNum(v.pouchesConsumedByUser, 0, 100) ?? 0),
    pouchesSharedOrLost: Math.round(cleanNum(v.pouchesSharedOrLost, 0, 100) ?? 0),
    openedAt: cleanIso(v.openedAt) ?? now,
    finishedAt: cleanIso(v.finishedAt) ?? now,
  };
}

export function sanitizeLog(v: unknown): PouchLog | null {
  if (!isObj(v)) return null;
  const id = cleanId(v.id);
  const consumedAt = cleanIso(v.consumedAt);
  const mg = cleanNum(v.mgConsumed, 0, 150);
  if (!id || !consumedAt || mg === null) return null;
  const trigger = cleanStr(v.trigger, 40);
  return {
    id,
    tinId: cleanId(v.tinId) ?? 'unknown',
    productName: cleanStr(v.productName, 80) ?? '—',
    brandName: cleanStr(v.brandName, 60) ?? '—',
    flavorFamily: cleanStr(v.flavorFamily, 20) ?? 'Otro',
    mgConsumed: mg,
    costImputed: cleanNum(v.costImputed, 0, 100) ?? 0,
    consumedAt,
    accentHex: cleanHex(v.accentHex),
    ...(trigger ? { trigger } : {}),
  };
}

export function sanitizeCravingLog(v: unknown): CravingLog | null {
  if (!isObj(v)) return null;
  const id = cleanId(v.id);
  const resistedAt = cleanIso(v.resistedAt);
  if (!id || !resistedAt) return null;
  const trigger = cleanStr(v.trigger, 40);
  return { id, resistedAt, ...(trigger ? { trigger } : {}) };
}

export function sanitizeTaperPlan(v: unknown): TaperPlan | null {
  if (!isObj(v)) return null;
  const startedAt = cleanIso(v.startedAt);
  const startMg = cleanNum(v.startMg, 0, 500);
  const targetMg = cleanNum(v.targetMg, 0, 500);
  const weeks = cleanNum(v.weeks, 1, 52);
  if (!startedAt || startMg === null || targetMg === null || weeks === null) return null;
  return { startMg, targetMg: Math.min(targetMg, startMg), weeks: Math.round(weeks), startedAt, autoApplyLimit: v.autoApplyLimit === true };
}

export function sanitizeThemePreference(v: unknown): ThemePreference | null {
  if (!isObj(v)) return null;
  const mode = cleanStr(v.mode, 20);
  const presetId = cleanStr(v.presetId, 30);
  const atmosphere = cleanStr(v.atmosphere, 20);
  if (!mode || !presetId || !atmosphere) return null;
  const brandName = cleanStr(v.brandName, 60);
  const subBrand = cleanStr(v.subBrand, 60);
  const flavorAccent = cleanStr(v.flavorAccent, 9);
  return {
    ...DEFAULT_THEME_PREFERENCE,
    mode: mode as ThemePreference['mode'],
    presetId: presetId as ThemePreference['presetId'],
    atmosphere: atmosphere as ThemePreference['atmosphere'],
    ...(brandName ? { brandName } : {}),
    ...(subBrand ? { subBrand } : {}),
    ...(flavorAccent && HEX_RE.test(flavorAccent) ? { flavorAccent } : {}),
  };
}

export function sanitizeList<T>(v: unknown, fn: (x: unknown) => T | null, max: number): T[] | null {
  if (!Array.isArray(v)) return null;
  const out: T[] = [];
  const seen = new Set<string>();
  for (const item of v) {
    if (out.length >= max) break;
    const clean = fn(item);
    if (!clean) continue;
    const key = (clean as { id?: string }).id;
    if (key) {
      if (seen.has(key)) continue;
      seen.add(key);
    }
    out.push(clean);
  }
  return out;
}

export const sanitizeStringList = (v: unknown, maxLen = 60) =>
  Array.isArray(v)
    ? Array.from(new Set(v.map((x) => cleanStr(x, maxLen)).filter((x): x is string => !!x))).slice(0, MAX_SHORT_LIST)
    : null;

export function sanitizeCravingsByDay(v: unknown): Record<string, number> | null {
  if (!isObj(v)) return null;
  const out: Record<string, number> = {};
  for (const [k, val] of Object.entries(v).slice(0, 5000)) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(k)) continue;
    const n = cleanNum(val, 0, 1000);
    if (n !== null) out[k] = Math.round(n);
  }
  return out;
}

export const BACKUP_LIMITS = { MAX_LOGS, MAX_TINS, MAX_PRODUCTS };

/** Neutralise spreadsheet formula injection (=, +, -, @, tab, CR) in CSV cells. */
export function csvCell(value: string | number): string {
  const s = String(value);
  const guarded = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return `"${guarded.replace(/"/g, '""')}"`;
}
