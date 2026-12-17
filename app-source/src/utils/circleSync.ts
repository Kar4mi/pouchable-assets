import { containsBlockedLanguage, sanitizeHandle, sanitizeProfileText } from './moderation';

export interface MemberProgressPayload {
  id: string;
  displayName: string;
  handle: string;
  bio: string;
  avatarColor: string;
  lastPouchAt: string | null;
  todayStatus: 'clean' | 'under_limit' | 'over_limit' | 'free_mode';
  todayPouches?: number;
  cravingsResistedToday: number;
  pouchessSolved: number;
  updatedAt: string;
}

const B64_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

function utf8ToBase64Url(str: string): string {
  const bytes: number[] = [];
  for (let i = 0; i < str.length; i++) {
    let code = str.charCodeAt(i);
    if (code < 0x80) {
      bytes.push(code);
    } else if (code < 0x800) {
      bytes.push(0xc0 | (code >> 6), 0x80 | (code & 0x3f));
    } else if (code >= 0xd800 && code <= 0xdbff && i + 1 < str.length) {
      const next = str.charCodeAt(++i);
      code = 0x10000 + (((code - 0xd800) << 10) | (next - 0xdc00));
      bytes.push(
        0xf0 | (code >> 18),
        0x80 | ((code >> 12) & 0x3f),
        0x80 | ((code >> 6) & 0x3f),
        0x80 | (code & 0x3f)
      );
    } else {
      bytes.push(0xe0 | (code >> 12), 0x80 | ((code >> 6) & 0x3f), 0x80 | (code & 0x3f));
    }
  }
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const b0 = bytes[i];
    const b1 = i + 1 < bytes.length ? bytes[i + 1] : 0;
    const b2 = i + 2 < bytes.length ? bytes[i + 2] : 0;
    out += B64_CHARS[b0 >> 2];
    out += B64_CHARS[((b0 & 3) << 4) | (b1 >> 4)];
    if (i + 1 < bytes.length) out += B64_CHARS[((b1 & 15) << 2) | (b2 >> 6)];
    if (i + 2 < bytes.length) out += B64_CHARS[b2 & 63];
  }
  return out;
}

function base64UrlToUtf8(b64: string): string | null {
  const clean = b64.replace(/=+$/, '');
  if (!/^[A-Za-z0-9\-_]+$/.test(clean) || clean.length > 4000) return null;
  const bytes: number[] = [];
  for (let i = 0; i < clean.length; i += 4) {
    const c0 = B64_CHARS.indexOf(clean[i]);
    const c1 = i + 1 < clean.length ? B64_CHARS.indexOf(clean[i + 1]) : -1;
    const c2 = i + 2 < clean.length ? B64_CHARS.indexOf(clean[i + 2]) : -1;
    const c3 = i + 3 < clean.length ? B64_CHARS.indexOf(clean[i + 3]) : -1;
    if (c0 < 0 || c1 < 0) return null;
    bytes.push((c0 << 2) | (c1 >> 4));
    if (c2 >= 0) bytes.push(((c1 & 15) << 4) | (c2 >> 2));
    if (c3 >= 0) bytes.push(((c2 & 3) << 6) | c3);
  }
  let out = '';
  for (let i = 0; i < bytes.length; ) {
    const b0 = bytes[i++];
    if (b0 < 0x80) {
      out += String.fromCharCode(b0);
    } else if ((b0 & 0xe0) === 0xc0 && i < bytes.length) {
      const b1 = bytes[i++];
      out += String.fromCharCode(((b0 & 0x1f) << 6) | (b1 & 0x3f));
    } else if ((b0 & 0xf0) === 0xe0 && i + 1 < bytes.length) {
      const b1 = bytes[i++];
      const b2 = bytes[i++];
      out += String.fromCharCode(((b0 & 0x0f) << 12) | ((b1 & 0x3f) << 6) | (b2 & 0x3f));
    } else if ((b0 & 0xf8) === 0xf0 && i + 2 < bytes.length) {
      const b1 = bytes[i++];
      const b2 = bytes[i++];
      const b3 = bytes[i++];
      const cp = (((b0 & 0x07) << 18) | ((b1 & 0x3f) << 12) | ((b2 & 0x3f) << 6) | (b3 & 0x3f)) - 0x10000;
      out += String.fromCharCode(0xd800 + (cp >> 10), 0xdc00 + (cp & 0x3ff));
    } else {
      return null;
    }
  }
  return out;
}

const VALID_STATUS = new Set(['clean', 'under_limit', 'over_limit', 'free_mode']);
const HEX_RE = /^#[0-9a-fA-F]{6}$/;

export function encodeMemberShareCode(payload: MemberProgressPayload): string {
  const json = JSON.stringify({
    v: 1,
    id: payload.id,
    n: payload.displayName,
    h: payload.handle,
    b: payload.bio,
    c: payload.avatarColor,
    lp: payload.lastPouchAt,
    ts: payload.todayStatus,
    ...(typeof payload.todayPouches === 'number' ? { tp: payload.todayPouches } : {}),
    cr: payload.cravingsResistedToday,
    pc: payload.pouchessSolved,
    up: payload.updatedAt,
  });
  return `PCH1-${utf8ToBase64Url(json)}`;
}

export function decodeMemberShareCode(raw: string): MemberProgressPayload | null {
  const trimmed = raw.trim();
  const match = trimmed.match(/PCH1-([A-Za-z0-9\-_]+)/);
  if (!match) return null;
  const jsonStr = base64UrlToUtf8(match[1]);
  if (!jsonStr) return null;
  try {
    const obj = JSON.parse(jsonStr) as Record<string, unknown>;
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return null;
    const displayName = sanitizeProfileText(String(obj.n ?? ''), 28);
    const bio = sanitizeProfileText(String(obj.b ?? ''), 90);
    if (!displayName || containsBlockedLanguage(displayName) || containsBlockedLanguage(bio)) {
      return null;
    }
    const handle = sanitizeHandle(String(obj.h ?? displayName));
    const avatarColor = typeof obj.c === 'string' && HEX_RE.test(obj.c) ? obj.c : '#00E5A0';
    const lpRaw = typeof obj.lp === 'string' ? Date.parse(obj.lp) : NaN;
    const lastPouchAt = Number.isFinite(lpRaw) ? new Date(lpRaw).toISOString() : null;
    const upRaw = typeof obj.up === 'string' ? Date.parse(obj.up) : NaN;
    const updatedAt = Number.isFinite(upRaw) ? new Date(upRaw).toISOString() : new Date().toISOString();
    const status = typeof obj.ts === 'string' && VALID_STATUS.has(obj.ts)
      ? (obj.ts as MemberProgressPayload['todayStatus'])
      : 'free_mode';

    const clampInt = (v: unknown, max: number) =>
      typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(max, Math.round(v))) : 0;

    const id = sanitizeHandle(String(obj.id ?? handle)) || handle;

    return {
      id,
      displayName,
      handle,
      bio,
      avatarColor,
      lastPouchAt,
      todayStatus: status,
      ...(typeof obj.tp === 'number' && Number.isFinite(obj.tp)
        ? { todayPouches: Math.max(0, Math.min(99, Math.round(obj.tp))) }
        : {}),
      cravingsResistedToday: clampInt(obj.cr, 200),
      pouchessSolved: clampInt(obj.pc, 9999),
      updatedAt,
    };
  } catch {
    return null;
  }
}

export function formatCleanDuration(lastPouchAt: string | null, nowMs = Date.now()): string {
  if (!lastPouchAt) return 'Sin tomas';
  const diffMs = Math.max(0, nowMs - new Date(lastPouchAt).getTime());
  if (!Number.isFinite(diffMs)) return 'Sin tomas';
  const totalMins = Math.floor(diffMs / 60000);
  if (totalMins < 60) return `${Math.max(1, totalMins)}m limpio`;
  const hours = Math.floor(totalMins / 60);
  const mins = totalMins % 60;
  if (hours < 24) return mins > 0 ? `${hours}h ${mins}m` : `${hours}h limpio`;
  const days = Math.floor(hours / 24);
  const remH = hours % 24;
  return remH > 0 ? `${days}d ${remH}h` : `${days}d limpio`;
}
