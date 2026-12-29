// Calendar-day helpers on plain { y, m, d } objects (m is 1–12). No times and no time zones.
export const pad = (n, w = 2) => String(n).padStart(w, '0');
export const daysIn = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate();
export const isValid = (y, m, d) => Number.isInteger(y) && Number.isInteger(m) && Number.isInteger(d)
  && y >= 1 && y <= 9999 && m >= 1 && m <= 12 && d >= 1 && d <= daysIn(y, m);
export const cmp = (a, b) => (a.y - b.y) || (a.m - b.m) || (a.d - b.d);
export const same = (a, b) => !!a && !!b && cmp(a, b) === 0;
export const toISO = dt => (dt ? `${pad(dt.y, 4)}-${pad(dt.m)}-${pad(dt.d)}` : '');
export function fromISO(s) {
  const r = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(String(s ?? '').trim());
  if (!r) return null;
  const dt = { y: +r[1], m: +r[2], d: +r[3] };
  return isValid(dt.y, dt.m, dt.d) ? dt : null;
}
export function today() {
  const n = new Date();
  return { y: n.getFullYear(), m: n.getMonth() + 1, d: n.getDate() };
}
export function addDays(dt, n) {
  const x = new Date(Date.UTC(dt.y, dt.m - 1, dt.d + n));
  return { y: x.getUTCFullYear(), m: x.getUTCMonth() + 1, d: x.getUTCDate() };
}
export function addMonths(dt, n) {
  const t = dt.y * 12 + (dt.m - 1) + n;
  const y = Math.floor(t / 12), m = t - y * 12 + 1;
  return { y, m, d: Math.min(dt.d, daysIn(y, m)) };
}
export const weekday = dt => new Date(Date.UTC(dt.y, dt.m - 1, dt.d)).getUTCDay();   // 0 is Sunday

/** Accepts an ISO string, 'today', a Date or { y, m, d }. */
export function toDay(v) {
  if (!v) return null;
  if (v === 'today') return today();
  if (v instanceof Date) return isNaN(v) ? null : { y: v.getFullYear(), m: v.getMonth() + 1, d: v.getDate() };
  if (typeof v === 'object' && 'y' in v) return isValid(v.y, v.m, v.d) ? { y: v.y, m: v.m, d: v.d } : null;
  return fromISO(v);
}

const nameCache = {};
/** Month and weekday names from the browser, for the field's language. */
export function names(lang = 'en') {
  if (nameCache[lang]) return nameCache[lang];
  const fmt = o => new Intl.DateTimeFormat(lang, { ...o, timeZone: 'UTC' });
  const months = style => Array.from({ length: 12 }, (_, i) => fmt({ month: style }).format(new Date(Date.UTC(2021, i, 1))));
  const days = style => Array.from({ length: 7 }, (_, i) => fmt({ weekday: style }).format(new Date(Date.UTC(2021, 0, 3 + i))));
  return (nameCache[lang] = { long: months('long'), short: months('short'), daysLong: days('long'), daysShort: days('short'), daysNarrow: days('narrow') });
}

const TOKENS = /yyyy|yy|mmmm|mmm|mm|m|dd|d/gi;

/** Formats a day: tokens dd, d, mm, m, mmm (short month name), mmmm (month name), yyyy, yy. Case doesn't matter. */
export function format(dt, fmt, nm) {
  if (!dt) return '';
  return fmt.replace(TOKENS, t => ({
    yyyy: pad(dt.y, 4), yy: pad(dt.y % 100), mmmm: nm.long[dt.m - 1], mmm: nm.short[dt.m - 1],
    mm: pad(dt.m), m: String(dt.m), dd: pad(dt.d), d: String(dt.d),
  })[t.toLowerCase()]);
}

const fold = s => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/\./g, '');

/** Reads a day written in the format. Separators are forgiving: 1-2-2026 reads as 1/2/2026. */
export function parse(str, fmt, nm) {
  const s = String(str ?? '').trim();
  if (!s) return null;
  const order = [];
  let re = '';
  let last = 0;
  fmt.replace(TOKENS, (t, i) => {
    const lit = fmt.slice(last, i);
    re += lit ? (/^[\s/.\-,–]+$/.test(lit) ? '[\\s/.\\-,–]+' : lit.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')) : '';
    const k = t.toLowerCase();
    order.push(k);
    re += k === 'yyyy' ? '(\\d{4})' : k === 'yy' ? '(\\d{2})' : k.startsWith('mmm') ? '([\\p{L}.]+)' : '(\\d{1,2})';
    last = i + t.length;
    return t;
  });
  const tail = fmt.slice(last);
  re += tail ? (/^[\s/.\-,–]+$/.test(tail) ? '[\\s/.\\-,–]*' : tail.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')) : '';
  const r = new RegExp(`^${re}$`, 'iu').exec(s);
  if (!r) return null;
  let y, m, d;
  order.forEach((k, i) => {
    const v = r[i + 1];
    if (k === 'yyyy') y = +v;
    else if (k === 'yy') { const n = +v; const now = new Date().getFullYear() % 100; y = (n <= now + 20 ? 2000 : 1900) + n; }
    else if (k.startsWith('mmm')) {
      const f = fold(v);
      const i2 = nm.long.findIndex(x => fold(x) === f);
      const i3 = i2 >= 0 ? i2 : nm.short.findIndex(x => fold(x) === f);
      m = i3 >= 0 ? i3 + 1 : NaN;
    } else if (k.startsWith('m')) m = +v;
    else d = +v;
  });
  return isValid(y, m, d) ? { y, m, d } : null;
}

/** True when the format only has fixed-width numbers (dd, mm, yyyy, yy), so typing can be masked. */
export const maskable = fmt => !/mmm|(^|[^d])d([^d]|$)|(^|[^m])m([^m]|$)/i.test(fmt);

/** Splits a format into digit slots and separators for the typing mask. */
export function maskParts(fmt) {
  const parts = [];
  let last = 0;
  fmt.replace(TOKENS, (t, i) => {
    if (i > last) parts.push({ lit: fmt.slice(last, i) });
    parts.push({ w: t.length === 4 ? 4 : 2 });
    last = i + t.length;
    return t;
  });
  if (last < fmt.length) parts.push({ lit: fmt.slice(last) });
  return parts;
}

/**
 * Types digits into the slots and adds the separators. A separator typed after a single digit
 * pads it, so "1/2/2026" becomes 01/02/2026.
 */
export function applyMask(raw, parts) {
  let out = '';
  let pi = 0;
  let buf = '';
  const flush = () => { out += buf; buf = ''; pi++; };
  for (const ch of String(raw)) {
    while (pi < parts.length && parts[pi].lit !== undefined && /\d/.test(ch)) { out += parts[pi].lit; pi++; }
    const part = parts[pi];
    if (!part) break;
    if (/\d/.test(ch)) {
      buf += ch;
      if (buf.length === part.w) flush();
    } else if (buf.length && part.w === 2 && buf.length === 1) {
      buf = `0${buf}`;
      flush();
    }
  }
  return out + buf;
}
