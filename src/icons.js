// 16px line icons drawn for ghostFields. They use currentColor, so they follow the theme.
const P = {
  user: '<circle cx="8" cy="5.4" r="2.7"/><path d="M2.8 14c.6-2.8 2.7-4.3 5.2-4.3s4.6 1.5 5.2 4.3"/>',
  mail: '<rect x="1.8" y="3.2" width="12.4" height="9.6" rx="1.6"/><path d="M2.3 4.3 8 8.7l5.7-4.4"/>',
  phone: '<path d="M5.6 1.8H3.3c-.9 0-1.6.7-1.5 1.6.4 5.9 5.2 10.7 11.1 11.1.9.1 1.6-.6 1.6-1.5v-2.3c0-.4-.3-.7-.7-.8l-2.4-.4a.8.8 0 0 0-.7.2l-1.1 1.2a9.4 9.4 0 0 1-4.3-4.3l1.2-1.1a.8.8 0 0 0 .2-.7l-.4-2.4a.8.8 0 0 0-.8-.6Z"/>',
  eye: '<path d="M1.5 8S4 3.3 8 3.3 14.5 8 14.5 8 12 12.7 8 12.7 1.5 8 1.5 8Z"/><circle cx="8" cy="8" r="2.1"/>',
  eyeOff: '<path d="M6.4 3.5A7 7 0 0 1 8 3.3c4 0 6.5 4.7 6.5 4.7a12 12 0 0 1-1.7 2.3M9.5 9.5a2.1 2.1 0 0 1-3-3M4.1 4.6C2.4 5.8 1.5 8 1.5 8S4 12.7 8 12.7a6.6 6.6 0 0 0 3.2-.8M2 2l12 12"/>',
  calendar: '<rect x="2" y="3" width="12" height="11" rx="1.6"/><path d="M2 6.5h12M5.3 1.8v2.4M10.7 1.8v2.4"/>',
  hash: '<path d="M3 6h10.5M2.5 10H13M6.6 2.2 5.3 13.8M10.8 2.2 9.5 13.8"/>',
  text: '<path d="M10.8 2.7 13.3 5.2 5.5 13H3v-2.5z"/>',
  lock: '<rect x="2.8" y="7" width="10.4" height="7" rx="1.6"/><path d="M5.2 7V5a2.8 2.8 0 0 1 5.6 0v2"/>',
  plus: '<path d="M8 3.5v9M3.5 8h9"/>',
  minus: '<path d="M3.5 8h9"/>',
  up: '<path d="m4.5 9.8 3.5-3.5 3.5 3.5"/>',
  down: '<path d="m4.5 6.2 3.5 3.5 3.5-3.5"/>',
  left: '<path d="M10 4.5 6.5 8l3.5 3.5"/>',
  right: '<path d="m6 4.5 3.5 3.5L6 11.5"/>',
  alert: '<circle cx="8" cy="8" r="6.2"/><path d="M8 4.8v3.7M8 11h0"/>',
  check: '<path d="m3.5 8.3 2.8 2.7 6.2-6.4"/>',
  dot: '<circle cx="8" cy="8" r="1.6" fill="currentColor" stroke="none"/>',
};

export const ICON_NAMES = Object.keys(P);

/** An icon as SVG markup: a built-in name, or your own SVG string passed through. */
export function svg(name, size = 16) {
  if (typeof name === 'string' && name.trim().startsWith('<')) return name;
  const body = P[name];
  if (!body) return '';
  return `<svg viewBox="0 0 16 16" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${body}</svg>`;
}
