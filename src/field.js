import { labelsFor } from './i18n.js';
import { svg } from './icons.js';
import * as D from './dates.js';
import { Calendar } from './calendar.js';

/* global __GF_CSS__ */
export const CSS = typeof __GF_CSS__ !== 'undefined' ? __GF_CSS__ : '';
export const supportsPopover = typeof HTMLElement !== 'undefined' && 'popover' in HTMLElement.prototype;
let uid = 0;

export const DEFAULTS = {
  type: null,              // auto: from the input's type, name and autocomplete
  theme: 'light',          // light, dark, auto, paper, ocean, contrast, minimal, midnight
  size: 'md',              // sm, md, lg
  lang: 'en',              // 'en' or 'ar'
  dir: null,
  labels: {},              // replace any interface text
  messages: {},            // replace any validation message: { required: 'Please fill this in' }
  icon: true,              // true: the type's icon, false: none, an icon name or your own SVG
  validateOn: 'blur',      // when to show errors: 'blur', 'input' or 'submit' (always on submit)
  showValid: false,        // mark valid fields with a check
  counter: false,          // show "12 / 50" when the input has a maxlength
  required: null, minLength: null, maxLength: null, pattern: null,
  validate: null,          // (value, field) => error message, or nothing when valid
  // name
  nameCase: 'title',       // 'title' (Abdul Rahman), 'upper' or false
  // email
  lowercase: true, suggest: true, domains: null,
  // password
  toggle: true, strength: null, rules: null, match: null, capsLock: true,
  // tel
  allowPlus: false, prefix: null,
  // number
  stepper: 'end',          // 'end', 'sides' or false
  separators: false,       // 1,250,000 while typing; the form still sends 1250000
  separator: ',',
  decimals: null, step: null, min: null, max: null,
  // date
  mode: 'single',          // 'single', 'range' or 'split'
  format: 'dd/mm/yyyy',    // dd d mm m mmm mmmm yyyy yy
  valueFormat: 'yyyy-mm-dd',
  weekStart: 1,            // 0 Sunday, 1 Monday, 6 Saturday
  rangeSeparator: ' – ',
  rangeNames: null,        // names the range sends: ['from', 'to']; default name[start] and name[end]
  disabledDates: null,     // ['2026-12-25'] or (iso, day) => true
  disabledWeekdays: null,  // [5, 6]
  monthNames: 'long',      // split mode: 'long', 'short' or false for 01–12
  years: null,             // split mode: [from, to]
  yearOrder: null,         // split mode: 'desc' or 'asc'
  injectStyles: true, nonce: null, on: null,
};

const TYPES = ['text', 'name', 'email', 'password', 'tel', 'number', 'date'];

/* ---------- helpers ---------- */

// digits typed on Arabic and Persian keyboards become 0–9
export const latinDigits = s => String(s ?? '').replace(/[\u0660-\u0669\u06F0-\u06F9]/g, c => String(c.charCodeAt(0) & 0xF));

const NOT_PERSON = /(user|file|host|path|domain|tag|class|node|type|server|db|table|database|app|site|project|repo|branch|key|field|column|bucket|device|computer|machine|model|brand|product|company|business|org|organization|organisation|store|shop|team|group|channel|event|course|school|place|city|street|country|state|region|plan|package|module|image|video|template|theme|font|var|variable|method|function|attr|attribute|param|property|prop|label|list|category|item|service|account|bank|card|login|screen|nick|display|pet|ship|vessel|building|room|hotel|restaurant|role|job|title|plate|dir)name$/;

/** True for field names like name, first-name, fName, full_name, lastName, user[first_name]; not username or filename. */
export function isPersonName(key) {
  if (!key) return false;
  const last = /\[([^\]]*)\]$/.exec(key)?.[1] ?? key;
  const k = last.toLowerCase().replace(/[^a-z]/g, '');
  if (['fname', 'lname', 'mname', 'surname', 'forename', 'forenames'].includes(k)) return true;
  return k.endsWith('name') && !NOT_PERSON.test(k);
}

/** While typing: the first letter of each word becomes a capital. */
export const capitalizeWords = s => s.replace(/(^|[\s-])(\p{Ll})/gu, (m, a, b) => a + b.toUpperCase());

/** On leaving the field: "abdul  RAHMAN" becomes "Abdul Rahman"; McDonald and O'Brien keep their capitals. */
export function titleCase(s) {
  return s.replace(/\s+/g, ' ').trim().replace(/[\p{L}\p{M}'’]+/gu, w => {
    const letters = w.replace(/[^\p{L}]/gu, '');
    const shouting = letters.length > 1 && letters === letters.toUpperCase() && letters !== letters.toLowerCase();
    let x = shouting ? w.toLowerCase() : w;
    x = x.replace(/^(['’]?)(\p{L})/u, (m, q, c) => q + c.toUpperCase());
    return x.replace(/^(\p{L})(['’])(\p{Ll})/u, (m, a, q, c) => a + q + c.toUpperCase());
  });
}

export const EMAIL = /^(?=.{3,254}$)(?=[^@]{1,64}@)[a-z0-9!#$%&'*+/=?^_`{|}~-]+(?:\.[a-z0-9!#$%&'*+/=?^_`{|}~-]+)*@(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,24}$/i;
const DOMAINS = ['gmail.com', 'yahoo.com', 'hotmail.com', 'outlook.com', 'icloud.com', 'live.com', 'aol.com', 'msn.com', 'me.com',
  'mail.com', 'gmx.com', 'proton.me', 'protonmail.com', 'zoho.com', 'ymail.com', 'googlemail.com', 'yahoo.co.uk', 'hotmail.co.uk', 'emirates.net.ae'];

// edit distance where swapping two letters counts as one edit
function distance(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const c = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + c);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  }
  return d[a.length][b.length];
}

/** "abdul@gmial.com" suggests "abdul@gmail.com". */
export function suggestEmail(value, domains = DOMAINS) {
  const at = value.lastIndexOf('@');
  if (at < 1) return null;
  const dom = value.slice(at + 1).toLowerCase();
  if (!dom || domains.includes(dom)) return null;
  let best = null, bestD = 3;
  for (const x of domains) {
    const k = distance(dom, x);
    if (k < bestD && k <= Math.max(1, Math.floor(x.length / 4))) { best = x; bestD = k; }
  }
  if (!best) {
    const t = /\.(con|cmo|ocm|comm|cm|vom|xom|om)$/.exec(dom);
    if (t && t[1] !== 'om') best = `${dom.slice(0, -t[0].length)}.com`;
  }
  return best && best !== dom ? `${value.slice(0, at)}@${best}` : null;
}

const COMMON = ['password', 'password1', '12345678', '123456789', '1234567890', 'qwerty123', 'qwertyuiop', '11111111', 'iloveyou', 'admin123', 'welcome1', 'abc12345'];
/** 0 (too weak) to 4 (strong). */
export function passwordStrength(pw) {
  if (!pw) return 0;
  let s = 0;
  if (pw.length >= 8) s++;
  if (pw.length >= 12) s++;
  if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) s++;
  if (/\d/.test(pw)) s++;
  if (/[^A-Za-z0-9]/.test(pw)) s++;
  if (pw.length < 8) s = Math.min(s, 1);
  if (/^(.)\1+$/.test(pw) || COMMON.includes(pw.toLowerCase())) s = 0;
  return Math.min(4, s);
}

export function parseRules(r) {
  if (!r) return null;
  if (typeof r === 'object') return r;
  const out = {};
  for (const part of String(r).split(/[,\s]+/).filter(Boolean)) {
    const [k, v] = part.split(':');
    out[k] = v === undefined ? true : (Number.isNaN(+v) ? v : +v);
  }
  return out;
}
const RULES = {
  min: (v, n) => [...v].length >= n,
  upper: v => /\p{Lu}/u.test(v),
  lower: v => /\p{Ll}/u.test(v),
  number: v => /\d/.test(v),
  symbol: v => /[^\p{L}\p{N}\s]/u.test(v),
};

const attrNum = (el, name) => {
  const v = el.getAttribute(name);
  return v === null || v === '' || Number.isNaN(Number(v)) ? null : Number(v);
};
const decimalsOf = n => { const s = String(n); return s.includes('e-') ? +s.split('e-')[1] : (s.split('.')[1] || '').length; };
const el = (tag, cls, attrs = {}) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  for (const [k, v] of Object.entries(attrs)) if (v != null) n.setAttribute(k, v);
  return n;
};

function detectType(input, o) {
  let t = o.type;
  if (t === 'split' || t === 'range') { o.mode = t; t = 'date'; }
  if (t && TYPES.includes(t)) return t;
  const it = (input.getAttribute('type') || 'text').toLowerCase();
  if (it === 'date') return 'date';
  if (['email', 'password', 'tel', 'number'].includes(it)) return it;
  const ac = (input.getAttribute('autocomplete') || '').toLowerCase();
  if (['name', 'given-name', 'family-name', 'additional-name'].includes(ac)) return 'name';
  return isPersonName(input.name) || isPersonName(input.id) ? 'name' : 'text';
}

let styled = false;
function ensureStyles(o) {
  if (styled || !o.injectStyles || typeof document === 'undefined' || !CSS) return;
  styled = true;
  if (document.getElementById('ghost-fields-css')) return;
  const probe = el('div', 'gf');
  probe.style.display = 'none';
  document.documentElement.append(probe);
  const loaded = getComputedStyle(probe).getPropertyValue('--gf-loaded').trim();
  probe.remove();
  if (loaded) return;
  const style = el('style', null, { id: 'ghost-fields-css' });
  if (o.nonce) style.nonce = o.nonce;
  style.textContent = CSS;
  (document.head || document.documentElement).prepend(style);
}

/* ---------- forms: messages instead of browser bubbles, focus the first error, reset ---------- */

const hooked = new WeakSet();
const fieldOf = node => node?.closest?.('.gf')?.ghostField || null;
export const fieldsIn = root => [...root.querySelectorAll('.gf')].map(w => w.ghostField).filter(Boolean);

export function focusFirstError(root) {
  const a = document.activeElement;
  if (a && (a.closest?.('.gf-invalid') || a.matches?.(':invalid'))) return;
  const first = root.querySelector('.gf.gf-invalid');
  first?.ghostField?.focus();
}

function hookForm(form) {
  if (!form || hooked.has(form)) return;
  hooked.add(form);
  let queued = false;
  // after the browser has fired invalid at each field, in page order
  const later = () => { if (queued) return; queued = true; queueMicrotask(() => { queued = false; focusFirstError(form); }); };
  form.addEventListener('invalid', e => {
    const f = fieldOf(e.target);
    if (!f) return;
    e.preventDefault();                      // our message, not the browser bubble
    f.show(f.check() || e.target.validationMessage);
    f.emit('invalid', f.error);
    later();
  }, true);
  form.addEventListener('submit', e => {
    if (!form.noValidate || e.submitter?.formNoValidate) return;   // otherwise the browser has checked already
    let ok = true;
    for (const f of fieldsIn(form)) if (!f.validate()) ok = false;
    if (!ok) { e.preventDefault(); e.stopImmediatePropagation(); later(); }
  }, true);
  form.addEventListener('reset', () => setTimeout(() => fieldsIn(form).forEach(f => f.reset())));
}

/* ---------- the field ---------- */

export class GhostField {
  constructor(target, options = {}) {
    const input = typeof target === 'string' ? document.querySelector(target) : target;
    if (!input || input.tagName !== 'INPUT') throw new TypeError('GhostField needs an <input> element or a selector for one.');
    if (input.ghostField) return input.ghostField;
    const o = this.options = { ...DEFAULTS, ...options };
    ensureStyles(o);
    this.el = input;
    this.id = `gf-${++uid}`;
    this.saved = [];
    this.listeners = {};
    this.type = detectType(input, o);
    this.labels = labelsFor(o.lang, o.labels);
    this.nm = D.names(o.lang);
    this.messages = { ...o.messages };
    for (const [k, v] of Object.entries(input.dataset)) {
      if (/^msg[A-Z]/.test(k)) this.messages[k[3].toLowerCase() + k.slice(4)] = v;
    }
    this.error = '';
    this.custom = '';
    this.dirty = false;
    this.shown = false;
    this.build();
    this[`setup_${this.type}`]?.();
    if (o.counter && input.maxLength > 0) this.counter = this.wrap.appendChild(el('div', 'gf-counter', { 'aria-hidden': 'true' }));
    input.ghostField = this;
    this.wrap.ghostField = this;
    hookForm(input.form);
    this.syncState();
    this.afterValue();
    this.check();
    if (input.dataset.error) this.setError(input.dataset.error);
    if (o.on) for (const [k, fn] of Object.entries(o.on)) this.on(k, fn);
    this.observer = new MutationObserver(() => this.syncState());
    this.observer.observe(input, { attributes: true, attributeFilter: ['disabled', 'readonly', 'required'] });
    this.emit('ready', this);
  }

  /* ----- structure ----- */

  setAttr(node, name, value) {
    if (!this.saved.some(s => s.node === node && s.name === name)) this.saved.push({ node, name, value: node.getAttribute(name) });
    if (value == null || value === false) node.removeAttribute(name);
    else node.setAttribute(name, value === true ? '' : String(value));
  }

  build() {
    const o = this.options, input = this.el;
    const wrap = this.wrap = el('div', `gf gf-${this.type}`);
    wrap.dataset.gfTheme = o.theme;
    wrap.dataset.gfSize = o.size;
    const dir = o.dir || (o.lang === 'ar' ? 'rtl' : null);
    if (dir) wrap.dir = dir;
    this.control = el('div', 'gf-control');
    this.start = el('span', 'gf-start');
    this.end = el('span', 'gf-end');
    input.before(wrap);
    this.control.append(this.start, input, this.end);
    input.classList.add('gf-input');
    this.msg = el('div', 'gf-message', { id: `${this.id}-msg`, 'aria-live': 'polite' });
    this.msg.hidden = true;
    this.note = el('div', 'gf-note', { id: `${this.id}-note`, 'aria-live': 'polite' });
    this.note.hidden = true;
    wrap.append(this.control, this.msg, this.note);
    this.describe(input);

    this.control.addEventListener('mousedown', e => {
      if (e.target === this.control || e.target.closest('.gf-icon, .gf-prefix, .gf-start, .gf-end') && !e.target.closest('button, select')) {
        e.preventDefault();
        this.focus();
      }
    });
    wrap.addEventListener('input', e => this.onInput(e), true);
    wrap.addEventListener('focusin', () => wrap.classList.add('gf-focused'));
    wrap.addEventListener('focusout', e => {
      // redrawing the calendar removes the focused day; that isn't leaving the field
      if (wrap.contains(e.relatedTarget) || this.calendar?.rendering) return;
      wrap.classList.remove('gf-focused');
      this.onBlur();
    });
    input.addEventListener('compositionstart', () => { this.composing = true; });
    input.addEventListener('compositionend', () => { this.composing = false; input.dispatchEvent(new Event('input', { bubbles: true })); });
  }

  describe(node) {
    const ids = new Set((node.getAttribute('aria-describedby') || '').split(/\s+/).filter(Boolean));
    ids.add(this.msg.id);
    ids.add(this.note.id);
    this.setAttr(node, 'aria-describedby', [...ids].join(' '));
  }

  /** The type's icon, unless options.icon turns it off or picks another. */
  addIcon(fallback) {
    const o = this.options.icon;
    const name = o === true ? fallback : o;
    if (!name) return null;
    const span = el('span', 'gf-icon', { 'aria-hidden': 'true' });
    span.innerHTML = svg(name);
    this.end.append(span);
    return span;
  }

  button(cls, label, icon, slot = this.end) {
    const b = el('button', `gf-btn ${cls}`, { type: 'button', tabindex: '-1', 'aria-label': label, title: label });
    b.innerHTML = svg(icon);
    b.addEventListener('mousedown', e => e.preventDefault());   // keep the caret in the input
    slot.append(b);
    return b;
  }

  /* ----- typing ----- */

  transform(v) { return v; }
  significant() { return true; }

  mapCaret(before, caret, after) {
    if (caret >= before.length) return after.length;   // typing at the end stays at the end
    let count = 0;
    for (let i = 0; i < caret; i++) if (this.significant(before[i])) count++;
    let pos = 0, seen = 0;
    while (pos < after.length && seen < count) { if (this.significant(after[pos])) seen++; pos++; }
    return pos;
  }

  onInput(e) {
    if (e.target !== this.el || this.composing || this.syncing) return;
    const input = this.el;
    if (!input.readOnly) {
      const before = input.value;
      const after = this.transform(before);
      if (after !== before) {
        const caret = input.selectionStart ?? before.length;
        input.value = after;
        if (document.activeElement === input) {
          const p = this.mapCaret(latinDigits(before), caret, after);
          try { input.setSelectionRange(p, p); } catch { /* inputs without a caret */ }
        }
      }
    }
    this.custom = '';
    this.dirty = true;
    this.changed('input');
  }

  changed(kind) {
    this.afterValue();
    if (this.shown || this.options.validateOn === 'input') this.validate();
    else this.check();
    this.emit(kind, this.getValue());
  }

  onBlur() {
    const input = this.el;
    if (this.normalize && !input.readOnly && input.type !== 'hidden') {
      const before = input.value;
      const after = this.normalize(before);
      if (after !== before) {
        input.value = after;
        input.dispatchEvent(new Event('input', { bubbles: true }));
        input.dispatchEvent(new Event('change', { bubbles: true }));
      }
    }
    this.onLeave?.();
    if (this.options.validateOn !== 'submit' && (this.dirty || this.shown)) this.validate();
    this.emit('blur', this.getValue());
  }

  /** Runs after any value change: keeps hidden inputs, meters and buttons in step. */
  afterValue() {
    this.wrap.classList.toggle('gf-filled', !this.isEmpty());
    this.sync?.();
    if (this.counter) this.counter.textContent = `${[...this.el.value].length} / ${this.el.maxLength}`;
  }

  /** Copies wire:model, x-model and v-model to the element that now carries the value. */
  moveModel(from, to) {
    for (const a of [...from.attributes]) {
      if (/^(wire:model|x-model|v-model)/.test(a.name)) { to.setAttribute(a.name, a.value); this.setAttr(from, a.name, null); }
    }
  }

  hidden(name) {
    const h = el('input', 'gf-value', { type: 'hidden', name });
    h.disabled = this.el.disabled;
    this.wrap.append(h);
    return h;
  }

  setHidden(h, value) {
    if (!h || h.value === value) return;
    h.value = value;
    h.dispatchEvent(new Event('input', { bubbles: true }));
    h.dispatchEvent(new Event('change', { bubbles: true }));
  }

  setNote(content, kind = '') {
    const n = this.note;
    n.className = `gf-note${kind ? ` gf-note-${kind}` : ''}`;
    n.replaceChildren();
    if (content) n.append(content);
    n.hidden = !content;
  }

  /* ----- validation ----- */

  isRequired() { return this.options.required ?? this.el.required; }
  isEmpty() { return this.el.value.trim() === ''; }
  get isDisabled() { return this.el.disabled; }

  message(key, ...args) {
    const base = key === 'pattern' && !this.messages.pattern && this.el.title ? this.el.title : this.messages[key] ?? this.labels[key] ?? key;
    return typeof base === 'function' ? base(...args) : String(base).replace(/\{\w+\}/g, () => args[0] ?? '');
  }

  lengthError(v) {
    const o = this.options;
    const min = o.minLength ?? attrNum(this.el, 'minlength');
    const max = o.maxLength ?? attrNum(this.el, 'maxlength');
    const n = [...v].length;
    if (min != null && n < min) return this.message('tooShort', min);
    if (max != null && n > max) return this.message('tooLong', max);
    return '';
  }

  computeError() {
    if (this.custom) return this.custom;
    if (this.isEmpty()) return this.isRequired() ? this.message('required') : '';
    const v = this.el.value;
    const typed = this.typeError ? this.typeError(v) : this.lengthError(v);
    if (typed) return typed;
    const p = this.options.pattern ?? this.el.getAttribute('pattern');
    if (p && this.type !== 'date' && this.type !== 'number') {
      let re = null;
      try { re = p instanceof RegExp ? p : new RegExp(`^(?:${p})$`, 'u'); } catch { /* an invalid pattern is ignored, as browsers do */ }
      if (re && !re.test(v)) return this.message('pattern');
    }
    const fn = this.options.validate;
    if (typeof fn === 'function') {
      const r = fn(this.getValue(), this);
      if (typeof r === 'string' && r) return r;
      if (r === false) return this.message('pattern');
    }
    return '';
  }

  /** Works out the error and tells the browser (setCustomValidity), without showing anything. */
  check() {
    const msg = this.isDisabled ? '' : this.computeError();
    this.error = msg;
    (this.validityEl || this.el).setCustomValidity?.(msg);
    return msg;
  }

  /** Checks and shows the message. Returns true when valid. */
  validate() {
    const msg = this.check();
    this.show(msg);
    this.emit(msg ? 'invalid' : 'valid', msg || this.getValue());
    return !msg;
  }

  isValid() { return !this.check(); }

  show(msg) {
    const w = this.wrap;
    this.shown = !!msg;
    w.classList.toggle('gf-invalid', !!msg);
    w.classList.toggle('gf-valid', !msg && this.options.showValid && !this.isEmpty());
    for (const n of this.focusables()) n.setAttribute('aria-invalid', msg ? 'true' : 'false');
    this.msg.hidden = !msg;
    this.msg.innerHTML = msg ? `${svg('alert', 14)}<span></span>` : '';
    if (msg) this.msg.lastChild.textContent = msg;
  }

  /** Show your own error, such as one from the server. It clears when the value changes. */
  setError(msg) {
    this.custom = msg || '';
    this.check();
    this.show(this.custom);
    return this;
  }

  clearError() {
    this.custom = '';
    this.check();
    this.show('');
    return this;
  }

  /* ----- state ----- */

  focusables() { return this.selects?.length ? this.selects : [this.el]; }

  syncState() {
    const input = this.el;
    const dis = input.disabled;
    this.wrap.classList.toggle('gf-disabled', dis);
    this.wrap.classList.toggle('gf-readonly', input.readOnly);
    for (const b of this.wrap.querySelectorAll('.gf-btn')) b.disabled = dis || (input.readOnly && !b.classList.contains('gf-eye'));
    for (const h of this.wrap.querySelectorAll('input.gf-value')) h.disabled = dis;
    for (const s of this.selects || []) s.disabled = dis || input.readOnly;
    if (dis) { this.calendar?.close(); this.show(''); }
    this.sync?.();
  }

  enable() { this.el.disabled = false; this.syncState(); this.check(); return this; }
  disable() { this.el.disabled = true; this.syncState(); this.check(); return this; }

  setTheme(theme) { this.options.theme = theme; this.wrap.dataset.gfTheme = theme; if (this.calendar) this.calendar.pop.dataset.gfTheme = theme; return this; }
  setSize(size) { this.options.size = size; this.wrap.dataset.gfSize = size; return this; }

  focus() { (this.selects?.[0] || this.el).focus(); return this; }

  getValue() { return this.el.value; }

  setValue(value, { silent = false } = {}) {
    this.writeValue(value);
    this.custom = '';
    this.afterValue();
    if (this.shown) this.validate(); else this.check();
    if (!silent) {
      this.el.dispatchEvent(new Event('change', { bubbles: true }));
      this.emit('change', this.getValue());
    }
    return this;
  }

  writeValue(value) {
    this.syncing = true;
    this.el.value = this.transform(String(value ?? ''));
    this.syncing = false;
  }

  /** After a form reset. */
  reset() {
    this.custom = '';
    this.dirty = false;
    this.resetValue?.();
    if (!this.resetValue) this.el.value = this.transform(this.el.value);
    this.afterValue();
    this.check();
    this.show('');
    this.setNote('');
  }

  on(ev, fn) { (this.listeners[ev] ||= []).push(fn); return this; }
  off(ev, fn) { this.listeners[ev] = (this.listeners[ev] || []).filter(f => f !== fn); return this; }
  emit(ev, payload) {
    for (const fn of this.listeners[ev] || []) {
      try { fn(payload, this); } catch (err) { setTimeout(() => { throw err; }); }
    }
  }

  /** Puts the original input back as it was, with its current value. */
  destroy() {
    const input = this.el;
    const plain = this.plainValue ? this.plainValue() : input.value;
    this.calendar?.destroy();
    this.observer?.disconnect();
    this.cleanup?.();
    this.wrap.before(input);
    input.classList.remove('gf-input');
    for (const s of this.saved.reverse()) {
      if (s.value === null) s.node.removeAttribute(s.name); else s.node.setAttribute(s.name, s.value);
    }
    if (this.selects?.length && this.movedId) input.id = this.movedId;
    input.value = plain;
    input.setCustomValidity?.('');
    this.wrap.remove();
    delete input.ghostField;
    this.emit('destroy', this);
    this.listeners = {};
  }

  /* =================== types =================== */

  setup_text() {
    if (this.options.icon !== true) this.addIcon(null);
  }

  setup_name() {
    const o = this.options, input = this.el;
    this.setAttr(input, 'autocapitalize', o.nameCase === 'upper' ? 'characters' : 'words');
    this.setAttr(input, 'spellcheck', 'false');
    if (!input.getAttribute('autocomplete')) {
      const k = `${input.name} ${input.id}`.toLowerCase().replace(/[^a-z ]/g, '');
      this.setAttr(input, 'autocomplete', /first|fname|given|fore/.test(k) ? 'given-name' : /last|lname|sur|family/.test(k) ? 'family-name' : /middle|mname/.test(k) ? 'additional-name' : 'name');
    }
    this.addIcon('user');
    this.transform = v => (o.nameCase === 'upper' ? v.toUpperCase() : o.nameCase ? capitalizeWords(v) : v);
    this.normalize = v => (o.nameCase === 'upper' ? v.replace(/\s+/g, ' ').trim().toUpperCase() : o.nameCase ? titleCase(v) : v.replace(/\s+/g, ' ').trim());
    this.typeError = v => (/^[\p{L}\p{M}][\p{L}\p{M}'’. -]*$/u.test(v.trim()) ? this.lengthError(v) : this.message('name'));
  }

  setup_email() {
    const o = this.options, input = this.el;
    this.setAttr(input, 'type', 'text');       // email inputs have no caret position, so live lower-casing would jump
    this.setAttr(input, 'inputmode', 'email');
    this.setAttr(input, 'autocapitalize', 'off');
    this.setAttr(input, 'spellcheck', 'false');
    if (!input.getAttribute('autocomplete')) this.setAttr(input, 'autocomplete', 'email');
    this.addIcon('mail');
    this.transform = v => { const s = v.replace(/\s+/g, ''); return o.lowercase ? s.toLowerCase() : s; };
    this.significant = ch => !/\s/.test(ch);
    this.typeError = v => {
      const list = input.multiple ? v.split(',').map(s => s.trim()).filter(Boolean) : [v.trim()];
      if (!list.length || list.some(x => !EMAIL.test(x))) return this.message('email');
      return this.lengthError(v);
    };
    this.onLeave = () => {
      if (!o.suggest || input.multiple) return;
      const s = !this.isEmpty() && suggestEmail(input.value, o.domains || undefined);
      if (!s) return;
      const b = el('button', 'gf-suggest', { type: 'button' });
      b.textContent = this.message('suggest', s);
      b.addEventListener('click', () => { this.setValue(s); this.setNote(''); this.validate(); input.focus(); });
      this.setNote(b, 'suggest');
    };
    input.addEventListener('input', () => { if (this.note.classList.contains('gf-note-suggest')) this.setNote(''); });
  }

  setup_password() {
    const o = this.options, input = this.el;
    const L = this.labels;
    if (o.toggle) {
      this.setAttr(input, 'type', 'password');   // remembered, so destroy() puts it back as a password
      const eye = this.eye = this.button('gf-eye', L.showPassword, 'eye');
      eye.setAttribute('aria-pressed', 'false');
      if (input.id) eye.setAttribute('aria-controls', input.id);
      eye.addEventListener('click', () => {
        const show = input.type === 'password';
        const s = input.selectionStart, e = input.selectionEnd;
        input.type = show ? 'text' : 'password';
        eye.setAttribute('aria-pressed', String(show));
        eye.setAttribute('aria-label', show ? L.hidePassword : L.showPassword);
        eye.title = eye.getAttribute('aria-label');
        eye.innerHTML = svg(show ? 'eyeOff' : 'eye');
        // switching the type can reset the caret, so put it back (and the focus, if it was in the field)
        if (this.wrap.contains(document.activeElement)) input.focus({ preventScroll: true });
        try { input.setSelectionRange(s, e); } catch { /* no caret */ }
      });
    } else this.addIcon('lock');

    if (o.capsLock) {
      const caps = e => {
        const on = e.getModifierState?.('CapsLock');
        if (on && document.activeElement === input) this.setNote(L.capsLock, 'caps');
        else if (this.note.classList.contains('gf-note-caps')) this.setNote('');
      };
      input.addEventListener('keydown', caps);
      input.addEventListener('keyup', caps);
    }

    const rules = this.rules = parseRules(o.rules ?? input.dataset.rules);
    if (rules) {
      const ul = this.ruleList = el('ul', 'gf-rules', { 'aria-label': 'Password rules' });
      for (const [k, v] of Object.entries(rules)) {
        if (!RULES[k] || v === false) continue;
        const li = el('li', 'gf-rule');
        li.dataset.rule = k;
        const text = k === 'min' ? L.ruleMin(v) : L[`rule${k[0].toUpperCase()}${k.slice(1)}`];
        li.innerHTML = `${svg('dot', 14)}<span></span>`;
        li.lastChild.textContent = text;
        ul.append(li);
      }
      this.wrap.append(ul);
    }
    const strength = o.strength ?? input.getAttribute('autocomplete') === 'new-password';
    if (strength) {
      const m = this.meter = el('div', 'gf-strength', { 'aria-live': 'polite' });
      m.innerHTML = '<span class="gf-bars" aria-hidden="true"><i></i><i></i><i></i><i></i></span><span class="gf-strength-label"></span>';
      this.wrap.append(m);
    }
    const matchSel = o.match ?? input.dataset.match;
    if (matchSel) {
      const other = this.matchEl = typeof matchSel === 'string' ? (input.form?.querySelector(matchSel) || document.querySelector(matchSel)) : matchSel;
      other?.addEventListener('input', () => { if (input.value && (this.dirty || this.shown)) this.validate(); else this.check(); });
    }

    this.sync = () => {
      const v = input.value;
      if (this.ruleList) {
        for (const li of this.ruleList.children) {
          const ok = RULES[li.dataset.rule](v, rules[li.dataset.rule]);
          if (li.classList.contains('gf-ok') !== ok) {
            li.classList.toggle('gf-ok', ok);
            li.firstElementChild.outerHTML = svg(ok ? 'check' : 'dot', 14);
          }
        }
      }
      if (this.meter) {
        const s = passwordStrength(v);
        this.meter.dataset.score = v ? s : '';
        this.meter.lastChild.textContent = v ? L.strength[s] : '';
      }
    };
    this.typeError = v => {
      if (rules && Object.entries(rules).some(([k, n]) => RULES[k] && n !== false && !RULES[k](v, n))) return this.message('passwordRules');
      const len = this.lengthError(v);
      if (len) return len;
      if (this.matchEl && v !== this.matchEl.value) return this.message('matchPassword');
      return '';
    };
  }

  setup_tel() {
    const o = this.options, input = this.el;
    this.setAttr(input, 'inputmode', o.allowPlus ? 'tel' : 'numeric');
    if (!input.getAttribute('autocomplete')) this.setAttr(input, 'autocomplete', 'tel');
    if (o.prefix) {
      const p = el('span', 'gf-prefix', { id: `${this.id}-prefix` });
      p.textContent = o.prefix;
      this.start.append(p);
      const ids = `${input.getAttribute('aria-describedby') || ''} ${p.id}`.trim();
      this.setAttr(input, 'aria-describedby', ids);
    }
    this.addIcon('phone');
    this.transform = v => {
      let s = latinDigits(v);
      if (o.allowPlus) s = s.replace(/[^\d+]/g, '').replace(/(?!^)\+/g, '');
      else s = s.replace(/\D/g, '');
      return s;
    };
    this.significant = ch => /[\d+\u0660-\u0669\u06F0-\u06F9]/.test(ch);
    this.typeError = v => {
      const n = v.replace(/\D/g, '').length;
      const min = o.minLength ?? attrNum(input, 'minlength');
      const max = o.maxLength ?? attrNum(input, 'maxlength');
      if (min != null && n < min) return this.message('telShort', min);
      if (max != null && n > max) return this.message('telLong', max);
      return '';
    };
  }

  setup_number() {
    const o = this.options, input = this.el, L = this.labels;
    const stepAttr = input.getAttribute('step');
    this.anyStep = o.step == null && stepAttr === 'any';
    const step = Number(o.step ?? (stepAttr && stepAttr !== 'any' ? stepAttr : 1));
    this.step = step > 0 ? step : 1;
    this.nmin = o.min ?? attrNum(input, 'min');
    this.nmax = o.max ?? attrNum(input, 'max');
    this.decimals = o.decimals ?? (this.anyStep ? null : decimalsOf(this.step));
    this.negative = this.nmin == null || this.nmin < 0;
    this.sep = o.separators ? (o.separator === '.' ? ',' : o.separator || ',') : '';
    const initial = input.value;
    this.setAttr(input, 'type', 'text');
    this.setAttr(input, 'inputmode', this.nmin != null && this.nmin < 0 ? 'text' : this.decimals === 0 ? 'numeric' : 'decimal');
    this.setAttr(input, 'autocomplete', input.getAttribute('autocomplete') || 'off');
    this.setAttr(input, 'role', 'spinbutton');
    if (this.nmin != null) this.setAttr(input, 'aria-valuemin', this.nmin);
    if (this.nmax != null) this.setAttr(input, 'aria-valuemax', this.nmax);
    for (const a of ['min', 'max', 'step']) this.setAttr(input, a, null);
    if (this.sep && input.name) {
      this.carrier = this.hidden(input.name);
      this.moveModel(input, this.carrier);
      this.setAttr(input, 'name', null);
    }
    const stepper = o.stepper === true ? 'end' : o.stepper;
    if (stepper === 'sides') {
      this.wrap.classList.add('gf-stepper-sides');
      this.down = this.button('gf-step gf-down', L.decrease, 'minus', this.start);
      this.up = this.button('gf-step gf-up', L.increase, 'plus', this.end);
    } else if (stepper) {
      const box = el('span', 'gf-stepper');
      this.end.append(box);
      this.up = this.button('gf-step gf-up', L.increase, 'up', box);
      this.down = this.button('gf-step gf-down', L.decrease, 'down', box);
    } else this.addIcon('hash');
    for (const [b, dir] of [[this.up, 1], [this.down, -1]]) if (b) this.hold(b, dir);

    this.transform = v => {
      let s = latinDigits(v).replace(/[٫]/g, '.');
      if (this.sep) s = s.split(this.sep).join('');
      s = s.replace(/[^\d.-]/g, '');
      const neg = this.negative && s.startsWith('-');
      s = s.replace(/-/g, '');
      const [int, ...rest] = s.split('.');
      let frac = rest.join('');
      const dot = rest.length > 0 && this.decimals !== 0;
      if (this.decimals != null) frac = frac.slice(0, this.decimals);
      const body = this.sep ? int.replace(/\B(?=(\d{3})+(?!\d))/g, this.sep) : int;
      return (neg ? '-' : '') + body + (dot ? `.${frac}` : '');
    };
    this.significant = ch => /[\d.\-\u0660-\u0669\u06F0-\u06F9٫]/.test(ch);
    this.normalize = v => {
      let raw = this.raw(v);
      if (raw === '-' || raw === '.' || raw === '-.') raw = '';
      raw = raw.replace(/\.$/, '').replace(/^(-?)0+(?=\d)/, '$1').replace(/^-0$/, '0').replace(/^(-?)\./, '$10.');
      return this.transform(raw);
    };
    input.addEventListener('keydown', e => {
      if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
        e.preventDefault();
        this.stepBy(e.key === 'ArrowUp' ? 1 : -1, e.shiftKey ? 10 : 1);
        input.dispatchEvent(new Event('change', { bubbles: true }));
      }
    });
    this.writeValue(this.normalize(initial));
    this.sync = () => {
      const n = this.getValue();
      if (this.carrier) this.setHidden(this.carrier, this.raw(input.value));
      if (n == null) input.removeAttribute('aria-valuenow'); else input.setAttribute('aria-valuenow', n);
      const ro = input.readOnly || input.disabled;
      if (this.up) this.up.disabled = ro || (n != null && this.nmax != null && n >= this.nmax);
      if (this.down) this.down.disabled = ro || (n != null && this.nmin != null && n <= this.nmin);
    };
    this.typeError = () => {
      const raw = this.raw(input.value);
      const n = Number(raw);
      if (!/^-?(\d+\.?\d*|\.\d+)$/.test(raw) || !Number.isFinite(n)) return this.message('number');
      if (this.nmin != null && n < this.nmin) return this.message('min', this.formatNumber(this.nmin));
      if (this.nmax != null && n > this.nmax) return this.message('max', this.formatNumber(this.nmax));
      const frac = (raw.split('.')[1] || '').length;
      if (this.decimals != null && frac > this.decimals) return this.message('decimals', this.decimals);
      if (!this.anyStep) {
        const q = (n - (this.nmin ?? 0)) / this.step;
        if (Math.abs(q - Math.round(q)) > 1e-9) return this.message('step', this.formatNumber(this.step));
      }
      return '';
    };
    this.plainValue = () => this.raw(input.value);
    this.cleanup = () => { this.carrier?.remove(); };
  }

  raw(v = this.el.value) { return this.sep ? String(v).split(this.sep).join('') : String(v); }

  formatNumber(n) {
    const s = String(n);
    if (!this.sep) return s;
    const [i, f] = s.split('.');
    return i.replace(/\B(?=(\d{3})+(?!\d))/g, this.sep) + (f ? `.${f}` : '');
  }

  stepBy(dir, mult = 1) {
    const input = this.el;
    if (input.disabled || input.readOnly || this.type !== 'number') return this;
    const cur = this.getValue();
    let next = cur == null ? (this.nmin != null && this.nmin > 0 ? this.nmin : 0) : cur + dir * this.step * mult;
    const prec = Math.max(decimalsOf(this.step), cur == null ? 0 : decimalsOf(cur));
    next = Number(next.toFixed(Math.min(prec, 12)));
    if (this.nmax != null && next > this.nmax) next = this.nmax;
    if (this.nmin != null && next < this.nmin) next = this.nmin;
    if (next === cur) return this;
    input.value = this.transform(String(next));
    input.dispatchEvent(new Event('input', { bubbles: true }));
    return this;
  }

  hold(btn, dir) {
    let wait = 0, repeat = 0, moved = false;
    const stop = () => {
      clearTimeout(wait);
      clearInterval(repeat);
      if (moved) { moved = false; this.el.dispatchEvent(new Event('change', { bubbles: true })); }
    };
    btn.addEventListener('pointerdown', e => {
      if (e.button !== 0 || btn.disabled) return;
      moved = true;
      this.stepBy(dir);
      wait = setTimeout(() => { repeat = setInterval(() => (btn.disabled ? stop() : this.stepBy(dir)), 70); }, 450);
    });
    for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) btn.addEventListener(ev, stop);
    btn.addEventListener('click', e => { if (e.detail === 0) { this.stepBy(dir); this.el.dispatchEvent(new Event('change', { bubbles: true })); } });
  }

  /* ----- dates ----- */

  setup_date() {
    const o = this.options, input = this.el;
    this.mode = ['range', 'split'].includes(o.mode) ? o.mode : 'single';
    this.wrap.classList.add(`gf-date-${this.mode}`);
    this.dmin = D.toDay(o.min ?? input.getAttribute('min'));
    this.dmax = D.toDay(o.max ?? input.getAttribute('max'));
    if (this.mode === 'split') { this.setupSplit(); return; }

    const fmt = o.format;
    const initial = input.value;
    this.masked = D.maskable(fmt);
    const one = D.maskParts(fmt);
    this.parts = this.mode === 'range' ? [...one, { lit: o.rangeSeparator }, ...one] : one;
    this.setAttr(input, 'type', 'text');
    this.setAttr(input, 'autocomplete', 'off');
    if (this.masked) this.setAttr(input, 'inputmode', 'numeric');
    if (!input.placeholder) this.setAttr(input, 'placeholder', this.mode === 'range' ? `${fmt}${o.rangeSeparator}${fmt}` : fmt);
    for (const a of ['min', 'max', 'step']) this.setAttr(input, a, null);
    if (input.name) {
      if (this.mode === 'range') {
        let names = o.rangeNames ?? input.dataset.rangeNames;
        if (typeof names === 'string') names = names.split(',').map(s => s.trim());
        names = names?.length === 2 ? names : [`${input.name}[start]`, `${input.name}[end]`];
        this.carriers = names.map(n => this.hidden(n));
      } else {
        this.carriers = [this.hidden(input.name)];
        this.moveModel(input, this.carriers[0]);
      }
      this.setAttr(input, 'name', null);
    }
    const btn = this.calBtn = this.button('gf-cal', this.labels.chooseDate, 'calendar');
    btn.setAttribute('aria-haspopup', 'dialog');
    btn.setAttribute('aria-expanded', 'false');
    this.setAttr(input, 'aria-haspopup', 'dialog');
    this.setAttr(input, 'aria-expanded', 'false');
    this.calendar = new Calendar(this);
    btn.addEventListener('click', () => (this.calendar.isOpen ? this.calendar.close(true) : this.calendar.open(false)));
    input.addEventListener('click', () => { if (!input.readOnly && !input.disabled) this.calendar.open(false); });
    input.addEventListener('keydown', e => {
      if (e.key === 'ArrowDown') {
        if (input.readOnly || input.disabled) return;
        e.preventDefault();
        this.calendar.open(true);
      } else if (e.key === 'Escape' && this.calendar.isOpen) {
        e.preventDefault();
        e.stopPropagation();
        this.calendar.close(false);
      } else if (e.key === 'Enter' && this.calendar.isOpen) {
        this.calendar.close(false);
      }
    });

    this.transform = v => (this.masked ? D.applyMask(latinDigits(v), this.parts) : v);
    this.significant = ch => /[\d\u0660-\u0669\u06F0-\u06F9]/.test(ch);
    this.readText(initial, true);
    this.normalize = v => (this.readText(v) ? this.displayText() : v);
    this.sync = () => {
      this.readText(input.value);
      const iso = this.mode === 'range' ? [D.toISO(this.startDay), D.toISO(this.endDay)] : [D.toISO(this.day)];
      const fmtOut = d => (d ? D.format(d, o.valueFormat, this.nm) : '');
      if (this.carriers) {
        const days = this.mode === 'range' ? [this.startDay, this.endDay] : [this.day];
        this.carriers.forEach((h, i) => this.setHidden(h, fmtOut(days[i])));
      }
      this.isoValue = iso;
      if (this.calendar?.isOpen) this.calendar.follow();
    };
    this.isEmpty = () => input.value.trim() === '';
    this.typeError = () => {
      if (this.mode === 'single') {
        if (!this.day) return this.message('date', fmt);
        return this.dayError(this.day);
      }
      if (!this.startDay) return this.message('date', fmt);
      if (!this.endDay) {
        const rest = input.value.split(this.rangeSplit)[1];
        return rest && rest.trim() ? this.message('date', fmt) : this.message('rangeEnd');
      }
      return this.dayError(this.startDay) || this.dayError(this.endDay);
    };
    this.plainValue = () => (this.mode === 'range' ? [D.toISO(this.startDay), D.toISO(this.endDay)].filter(Boolean).join(',') : D.toISO(this.day));
    this.resetValue = () => { this.readText(input.value, true); };
    this.onLeave = () => this.calendar.close(false);
    this.cleanup = () => { this.carriers?.forEach(h => h.remove()); };
  }

  get rangeSplit() { return /\s*[–—~]\s*|\s+-\s+|\s+to\s+/; }

  /** Reads the visible text into this.day (or startDay/endDay). With rewrite, the text is redrawn in the format. */
  readText(text, rewrite = false) {
    const fmt = this.options.format;
    const read = s => D.parse(s, fmt, this.nm) || D.fromISO(s);
    const t = String(text ?? '').trim();
    if (this.mode === 'range') {
      const [a, b] = t ? t.split(this.rangeSplit) : [];
      const s1 = a ? read(a.trim()) : null;
      const s2 = b ? read(b.trim()) : null;
      this.startDay = s1;
      this.endDay = s1 && s2 ? (D.cmp(s2, s1) < 0 ? s1 : s2) : null;
      if (s1 && s2 && D.cmp(s2, s1) < 0) this.startDay = s2;
    } else {
      this.day = t ? read(t) : null;
    }
    const ok = this.mode === 'range' ? !!this.startDay : !!this.day;
    if (rewrite && ok) { this.syncing = true; this.el.value = this.displayText(); this.syncing = false; }
    return ok;
  }

  displayText() {
    const f = d => D.format(d, this.options.format, this.nm);
    if (this.mode === 'range') return this.startDay ? `${f(this.startDay)}${this.options.rangeSeparator}${this.endDay ? f(this.endDay) : ''}` : '';
    return f(this.day);
  }

  isDayDisabled(day) {
    const o = this.options;
    if (this.dmin && D.cmp(day, this.dmin) < 0) return true;
    if (this.dmax && D.cmp(day, this.dmax) > 0) return true;
    if (o.disabledWeekdays?.includes(D.weekday(day))) return true;
    const dd = o.disabledDates;
    if (Array.isArray(dd)) return dd.includes(D.toISO(day));
    if (typeof dd === 'function') return !!dd(D.toISO(day), day);
    return false;
  }

  dayError(day) {
    const f = d => D.format(d, this.options.format, this.nm);
    if (this.dmin && D.cmp(day, this.dmin) < 0) return this.message('dateMin', f(this.dmin));
    if (this.dmax && D.cmp(day, this.dmax) > 0) return this.message('dateMax', f(this.dmax));
    if (this.isDayDisabled(day)) return this.message('dateDisabled');
    return '';
  }

  /** Called by the calendar. */
  pick(day) {
    if (this.isDayDisabled(day)) return;
    if (this.mode === 'range') {
      if (!this.startDay || this.endDay || D.cmp(day, this.startDay) < 0) { this.startDay = day; this.endDay = null; }
      else this.endDay = day;
    } else this.day = day;
    this.commitText();
    this.emit('select', this.getValue());
    const done = this.mode === 'single' || (this.startDay && this.endDay);
    if (done) this.calendar.close(true);
    else this.calendar.render();
  }

  commitText() {
    const input = this.el;
    input.value = this.displayText();   // a range waiting for its end shows "09/12/2026 – "
    this.dirty = true;
    this.custom = '';
    this.syncing = true;                // tell frameworks, without our typing mask trimming the text
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
    this.syncing = false;
    this.changed('change');
  }

  clearDates() {
    this.day = this.startDay = this.endDay = null;
    this.commitText();
  }

  /* ----- split date: dd / mm / yyyy selects ----- */

  setupSplit() {
    const o = this.options, input = this.el, L = this.labels;
    const initial = D.fromISO(input.value) || D.parse(input.value, o.valueFormat, this.nm);
    this.defaultValue = input.value;
    this.setAttr(input, 'type', 'hidden');
    for (const a of ['min', 'max', 'step', 'placeholder']) this.setAttr(input, a, null);
    const order = [];
    o.format.replace(/y+|m+|d+/gi, t => { const k = t[0].toLowerCase(); if (!order.includes(k)) order.push(k); return t; });
    for (const k of ['d', 'm', 'y']) if (!order.includes(k)) order.push(k);
    const box = el('span', 'gf-split');
    const now = D.today().y;
    let [y1, y2] = o.years ?? (input.dataset.years ? input.dataset.years.split(/[:,-]/).map(Number) : []);
    y1 = y1 || this.dmin?.y || now - 100;
    y2 = y2 || this.dmax?.y || now + 10;
    const desc = (o.yearOrder ?? (y2 <= now + 1 ? 'desc' : 'asc')) === 'desc';
    this.selects = order.map((k, i) => {
      const s = el('select', `gf-select gf-select-${k}`, { 'aria-label': L[{ d: 'day', m: 'month', y: 'year' }[k]] });
      s.dataset.part = k;
      s.append(new Option(L[{ d: 'day', m: 'month', y: 'year' }[k]], ''));
      if (k === 'm') {
        for (let m = 1; m <= 12; m++) s.append(new Option(o.monthNames === false ? D.pad(m) : this.nm[o.monthNames === 'short' ? 'short' : 'long'][m - 1], String(m)));
      }
      if (k === 'y') {
        const ys = [];
        for (let y = y1; y <= y2; y++) ys.push(y);
        if (desc) ys.reverse();
        for (const y of ys) s.append(new Option(String(y), String(y)));
      }
      if (i > 0) box.append(el('span', 'gf-split-sep', { 'aria-hidden': 'true' }));
      box.append(s);
      s.addEventListener('change', () => this.onSplitChange());
      return s;
    });
    this.part = k => this.selects.find(s => s.dataset.part === k);
    if (input.id) { this.movedId = input.id; this.setAttr(input, 'id', null); this.selects[0].id = this.movedId; }
    this.validityEl = this.selects[0];
    for (const s of this.selects) this.describe(s);
    this.control.insertBefore(box, input);
    this.fillDays();
    if (initial) this.setSplit(initial);

    this.isEmpty = () => this.selects.every(s => !s.value);
    this.getValue = () => input.value;
    this.typeError = () => {
      const [d, m, y] = ['d', 'm', 'y'].map(k => +this.part(k).value);
      if (!d || !m || !y) return this.message('dateIncomplete');
      return this.dayError({ y, m, d });
    };
    this.writeValue = v => {
      const day = D.toDay(v);
      this.setSplit(day);
      input.value = day ? D.format(day, o.valueFormat, this.nm) : '';
    };
    this.resetValue = () => { input.value = this.defaultValue; this.setSplit(D.fromISO(input.value) || D.parse(input.value, o.valueFormat, this.nm)); };
  }

  fillDays() {
    const ds = this.part('d');
    const m = +this.part('m').value, y = +this.part('y').value;
    const n = m ? D.daysIn(y || 2000, m) : 31;   // with no year yet, February offers the 29th
    const keep = ds.value;
    while (ds.options.length - 1 > n) ds.remove(ds.options.length - 1);
    for (let d = ds.options.length; d <= n; d++) ds.append(new Option(D.pad(d), String(d)));
    ds.value = keep && +keep <= n ? keep : '';
  }

  setSplit(day) {
    this.part('y').value = day ? String(day.y) : '';
    this.part('m').value = day ? String(day.m) : '';
    this.fillDays();
    this.part('d').value = day ? String(day.d) : '';
  }

  onSplitChange() {
    this.fillDays();
    const [d, m, y] = ['d', 'm', 'y'].map(k => +this.part(k).value);
    const v = d && m && y ? D.format({ y, m, d }, this.options.valueFormat, this.nm) : '';
    const input = this.el;
    this.dirty = true;
    this.custom = '';
    if (input.value !== v) {
      input.value = v;
      this.syncing = true;
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.dispatchEvent(new Event('change', { bubbles: true }));
      this.syncing = false;
    }
    this.afterValue();
    // show the error once all three have been chosen, or when one is shown already
    const complete = !!(d && m && y);
    if (this.shown || complete || this.wasComplete || this.options.validateOn === 'input') this.validate(); else this.check();
    this.wasComplete ||= complete;
    this.emit('change', this.getValue());
  }
}

/* ----- values per type ----- */

const baseGet = GhostField.prototype.getValue;
GhostField.prototype.getValue = function getValue() {
  if (this.type === 'number') {
    const raw = this.raw(this.el.value);
    const n = Number(raw);
    return raw === '' || raw === '-' || raw === '.' || !Number.isFinite(n) ? null : n;
  }
  if (this.type === 'date' && this.mode !== 'split') {
    if (this.mode === 'range') return [D.toISO(this.startDay), D.toISO(this.endDay)];
    return D.toISO(this.day);
  }
  return baseGet.call(this);
};

const baseWrite = GhostField.prototype.writeValue;
GhostField.prototype.writeValue = function writeValue(value) {
  if (this.type === 'date' && this.mode !== 'split') {
    if (this.mode === 'range') {
      const [a, b] = Array.isArray(value) ? value : String(value ?? '').split(',');
      this.startDay = D.toDay(a?.trim?.() ?? a);
      this.endDay = this.startDay ? D.toDay(b?.trim?.() ?? b) : null;
    } else this.day = D.toDay(value);
    this.syncing = true;
    this.el.value = this.displayText();
    this.syncing = false;
    return;
  }
  if (this.type === 'number' && typeof value === 'number') value = String(value);
  baseWrite.call(this, value);
};
