import GhostFields from '/dist/ghost-fields.js';

const THEMES = [['light', '#fff'], ['dark', '#17191f'], ['auto', 'linear-gradient(90deg,#fff 50%,#17191f 50%)'], ['paper', '#fbf8f1'],
  ['ocean', '#e1f1f4'], ['contrast', '#000'], ['minimal', 'transparent'], ['midnight', '#0d1424']];

const KINDS = {
  name: { label: 'Full name', id: 'full-name', name: 'full_name', type: 'text', hint: 'Type “abdul rahman” or “ABDUL RAHMAN”, then leave the field.' },
  email: { label: 'Email', id: 'email', name: 'email', type: 'email', hint: 'Try “Abdul@GMIAL.com”, then leave the field.' },
  password: { label: 'Password', id: 'password', name: 'password', type: 'password', hint: 'Type a password. Turn on Caps Lock to see the warning.' },
  tel: { label: 'Mobile', id: 'mobile', name: 'mobile', type: 'tel', hint: 'Letters, spaces and dashes are dropped. Arabic digits like ٠٥٠ become 050.' },
  number: { label: 'Amount', id: 'amount', name: 'amount', type: 'number', hint: 'Use the buttons (hold to repeat), or ArrowUp and ArrowDown. Shift steps by 10.' },
  date: { label: 'Date', id: 'date', name: 'date', type: 'date', hint: 'Type 25122026, or click to pick a day. ArrowDown opens the calendar.' },
  range: { label: 'Stay', id: 'stay', name: 'stay', type: 'date', hint: 'Click a start day and an end day, or type both dates.' },
  split: { label: 'Date of birth', id: 'dob', name: 'dob', type: 'date', hint: 'It knows month lengths and leap years: try 29 February 2023.' },
  text: { label: 'Notes', id: 'notes', name: 'notes', type: 'text', hint: 'A plain text field, with an optional length limit and counter.' },
};

const opts = document.getElementById('pg-opts');
const stage = document.getElementById('pg-stage');
const holder = document.getElementById('pg-holder');
const pgForm = document.getElementById('pg-form');
const result = document.getElementById('pg-result');
const valueOut = document.getElementById('pg-value');
const log = document.getElementById('pg-log');
const codeOut = document.getElementById('pg-code');
let current = null;
let tab = 'html';

document.getElementById('pg-themes').innerHTML = THEMES.map(([t, c], i) =>
  `<label><input type="radio" name="theme" value="${t}"${i === 0 ? ' checked' : ''}><span><i style="background:${c}"></i>${t}</span></label>`).join('');

function readState() {
  const f = new FormData(opts);
  const on = n => f.get(n) === 'on';
  const num = n => (f.get(n) === '' || f.get(n) == null ? null : Number(f.get(n)));
  return {
    kind: f.get('kind'),
    nameCase: f.get('nameCase'), lowercase: on('lowercase'), suggest: on('suggest'),
    toggle: on('toggle'), strength: on('strength'), capsLock: on('capsLock'), rules: f.getAll('rule'),
    prefix: (f.get('prefix') || '').trim(), allowPlus: on('allowPlus'), telMin: num('telMin'), telMax: num('telMax'),
    stepper: f.get('stepper'), separators: on('separators'), decimals: num('decimals') ?? 0, nMin: num('nMin'), nMax: num('nMax'),
    format: f.get('format'), weekStart: Number(f.get('weekStart')), futureOnly: on('futureOnly'), noWeekend: on('noWeekend'),
    order: f.get('order'), monthNames: f.get('monthNames'), pastOnly: on('pastOnly'),
    minLength: num('minLength'), maxLength: num('maxLength'), counter: on('counter'),
    required: on('required'), validateOn: f.get('validateOn'), showValid: on('showValid'),
    theme: f.get('theme'), size: f.get('size'), lang: f.get('lang'), icon: on('icon'),
  };
}

const stepFor = d => (d > 0 ? `0.${'0'.repeat(d - 1)}1` : '1');

/** Attributes that belong on the input itself. */
function attrsFor(s) {
  const k = KINDS[s.kind];
  const a = { type: k.type, id: k.id, name: k.name };
  if (s.kind === 'password') a.autocomplete = 'new-password';
  if (['text', 'name', 'password'].includes(s.kind)) {
    if (s.minLength) a.minlength = s.minLength;
    if (s.maxLength) a.maxlength = s.maxLength;
  }
  if (s.kind === 'tel') {
    if (s.telMin) a.minlength = s.telMin;
    if (s.telMax) a.maxlength = s.telMax;
  }
  if (s.kind === 'number') {
    if (s.nMin !== null) a.min = s.nMin;
    if (s.nMax !== null) a.max = s.nMax;
    a.step = stepFor(s.decimals);
  }
  if ((s.kind === 'date' || s.kind === 'range') && s.futureOnly) a.min = 'today';
  if (s.kind === 'split' && s.pastOnly) a.max = 'today';
  if (s.required) a.required = true;
  return a;
}

/** Options that differ from the defaults, as an object. */
function optionsFor(s) {
  const o = {};
  if (s.kind === 'range') o.mode = 'range';
  if (s.kind === 'split') o.mode = 'split';
  if (s.kind === 'name' && s.nameCase !== 'title') o.nameCase = s.nameCase === 'false' ? false : s.nameCase;
  if (s.kind === 'email') { if (!s.lowercase) o.lowercase = false; if (!s.suggest) o.suggest = false; }
  if (s.kind === 'password') {
    if (!s.toggle) o.toggle = false;
    if (!s.strength) o.strength = false;
    if (!s.capsLock) o.capsLock = false;
    if (s.rules.length) o.rules = s.rules.map(r => (r === 'min' ? 'min:8' : r)).join(',');
  }
  if (s.kind === 'tel') { if (s.prefix) o.prefix = s.prefix; if (s.allowPlus) o.allowPlus = true; }
  if (s.kind === 'number') { if (s.stepper !== 'end') o.stepper = s.stepper === 'false' ? false : s.stepper; if (s.separators) o.separators = true; }
  if (s.kind === 'date' || s.kind === 'range') {
    if (s.format !== 'dd/mm/yyyy') o.format = s.format;
    if (s.weekStart !== 1) o.weekStart = s.weekStart;
    if (s.noWeekend) o.disabledWeekdays = [0, 6];
    if (s.kind === 'range') o.rangeNames = ['check_in', 'check_out'];
  }
  if (s.kind === 'split') { if (s.order !== 'dd/mm/yyyy') o.format = s.order; if (s.monthNames !== 'long') o.monthNames = s.monthNames === 'false' ? false : s.monthNames; }
  if (s.kind === 'text' && s.counter) o.counter = true;
  if (s.validateOn !== 'blur') o.validateOn = s.validateOn;
  if (s.showValid) o.showValid = true;
  if (!s.icon) o.icon = false;
  if (s.theme !== 'light') o.theme = s.theme;
  if (s.size !== 'md') o.size = s.size;
  if (s.lang !== 'en') o.lang = s.lang;
  return o;
}

function logEvent(name, detail = '') {
  const li = document.createElement('li');
  const b = document.createElement('b');
  b.textContent = name;
  li.append(b, detail);
  // typing fires input on every key: keep one line for it
  if (name === 'input' && log.firstElementChild?.firstElementChild?.textContent === 'input') log.firstElementChild.replaceWith(li);
  else log.prepend(li);
  while (log.children.length > 7) log.lastElementChild.remove();
}

function showValue() {
  if (!current) return;
  const sent = [...new FormData(pgForm).entries()].map(([k, v]) => `${k}=${v}`).join('&');
  valueOut.innerHTML = '';
  const a = document.createElement('div');
  a.textContent = `getValue(): ${JSON.stringify(current.getValue())}`;
  const b = document.createElement('div');
  b.className = 'pg-sent';
  b.textContent = `The form sends: ${sent || '(nothing)'}`;
  valueOut.append(a, b);
}

function build() {
  const s = readState();
  const k = KINDS[s.kind];
  const keep = current && current.kindKey === s.kind ? current.getValue() : null;
  if (current) current.destroy();
  holder.replaceChildren();
  result.textContent = '';

  const input = document.createElement('input');
  for (const [n, v] of Object.entries(attrsFor(s))) input.setAttribute(n, v === true ? '' : v);
  input.id = 'pg-field';
  holder.append(input);
  document.getElementById('pg-label').textContent = k.label;
  document.getElementById('pg-hint').textContent = k.hint;

  current = new GhostFields(input, optionsFor(s));
  current.kindKey = s.kind;
  if (keep !== null && keep !== '' && !(Array.isArray(keep) && !keep[0])) current.setValue(keep, { silent: true });
  current.on('input', v => { logEvent('input', JSON.stringify(v)); showValue(); });
  current.on('change', v => { logEvent('change', JSON.stringify(v)); showValue(); });
  current.on('invalid', m => logEvent('invalid', m));
  current.on('valid', () => logEvent('valid'));
  current.on('select', v => logEvent('select', JSON.stringify(v)));
  current.on('open', () => logEvent('open'));
  current.on('close', () => logEvent('close'));

  stage.dataset.stage = s.theme;
  stage.dir = s.lang === 'ar' ? 'rtl' : 'ltr';
  for (const fs of opts.querySelectorAll('[data-for]')) fs.hidden = !fs.dataset.for.split(' ').includes(s.kind);
  showValue();
  renderCode(s);
}

/* ---------- generated code ---------- */

const attr = v => String(v).replace(/"/g, '&quot;');

function htmlCode(s) {
  const k = KINDS[s.kind];
  const a = attrsFor(s);
  const o = optionsFor(s);
  const parts = [`type="${a.type}"`, `name="${a.name}"`, `id="${a.id}"`];
  if (s.kind !== 'password') parts.push(`value="{{ old('${a.name}') }}"`);
  for (const n of ['autocomplete', 'minlength', 'maxlength', 'min', 'max', 'step']) if (a[n] !== undefined && !(n === 'step' && a.step === '1')) parts.push(`${n}="${a[n]}"`);
  if (a.required) parts.push('required');
  const data = [];
  const map = { mode: 'mode', nameCase: 'name-case', prefix: 'prefix', stepper: 'stepper', format: 'format', weekStart: 'week-start', monthNames: 'month-names', validateOn: 'validate-on', theme: 'theme', size: 'size', lang: 'lang', rules: 'rules' };
  for (const [key, name] of Object.entries(map)) if (key in o) data.push(`data-${name}="${attr(o[key])}"`);
  for (const [key, name] of Object.entries({ lowercase: 'lowercase', suggest: 'suggest', toggle: 'toggle', strength: 'strength', capsLock: 'caps-lock', icon: 'icon' })) if (o[key] === false) data.push(`data-${name}="false"`);
  for (const [key, name] of Object.entries({ allowPlus: 'allow-plus', separators: 'separators', counter: 'counter', showValid: 'show-valid' })) if (o[key]) data.push(`data-${name}`);
  if (o.disabledWeekdays) data.push(`data-disabled-weekdays="${o.disabledWeekdays.join(',')}"`);
  if (o.rangeNames) data.push(`data-range-names="${o.rangeNames.join(',')}"`);
  data.push(`data-error="{{ $errors->first('${s.kind === 'range' ? 'check_in' : a.name}') }}"`);
  const all = [...parts, ...data];
  const lines = [];
  for (let i = 0; i < all.length; i += 3) lines.push(all.slice(i, i + 3).join(' '));
  return `<script src="https://cdn.jsdelivr.net/npm/@white_ghost/ghost-fields@1/dist/ghost-fields.min.js"></script>

<form method="POST" data-ghost-fields>
  @csrf
  <label for="${a.id}">${k.label}</label>
  <input ${lines.join('\n         ')}>
</form>`;
}

function jsCode(s) {
  const a = attrsFor(s);
  const o = optionsFor(s);
  const tag = `<input ${Object.entries(a).map(([n, v]) => (v === true ? n : `${n}="${v}"`)).filter(x => !x.startsWith('step="1"')).join(' ')}>`;
  const lines = Object.entries(o).map(([key, v]) => `  ${key}: ${JSON.stringify(v).replace(/"/g, "'")},`);
  return `// ${tag}
import GhostFields from '@white_ghost/ghost-fields';

const field = new GhostFields('#${a.id}'${lines.length ? `, {\n${lines.join('\n')}\n}` : ''});

field.on('change', value => console.log(value));
field.validate();   // true or false, and shows the message`;
}

function renderCode(s = readState()) {
  codeOut.textContent = tab === 'js' ? jsCode(s) : htmlCode(s);
  codeOut.setAttribute('aria-labelledby', `tab-${tab}`);
}

for (const t of ['html', 'js']) {
  document.getElementById(`tab-${t}`).addEventListener('click', () => {
    tab = t;
    for (const x of ['html', 'js']) document.getElementById(`tab-${x}`).setAttribute('aria-selected', String(x === t));
    renderCode();
  });
}
document.getElementById('pg-copy').addEventListener('click', async e => {
  try { await navigator.clipboard.writeText(codeOut.textContent); e.target.textContent = 'Copied'; } catch { e.target.textContent = 'Press Ctrl+C'; }
  setTimeout(() => { e.target.textContent = 'Copy'; }, 1600);
});

let timer = 0;
opts.addEventListener('input', e => {
  clearTimeout(timer);
  timer = setTimeout(build, e.target.type === 'text' || e.target.type === 'number' ? 350 : 0);
});
opts.addEventListener('reset', () => setTimeout(() => { log.replaceChildren(); current = null; build(); }));

pgForm.addEventListener('submit', e => {
  e.preventDefault();
  const sent = [...new FormData(pgForm).entries()].map(([k, v]) => `${k}=${v}`).join('&');
  result.textContent = `Valid. The form sends: ${sent || '(nothing)'}`;
});
document.getElementById('pg-clear').addEventListener('click', () => {
  if (!current) return;
  const k = readState().kind;
  current.setValue(k === 'range' ? ['', ''] : '');
  current.clearError();
  showValue();
});

build();

/* ---------- the sign-up form and the modal ---------- */

GhostFields.init();
const signup = document.getElementById('signup');
const out = document.getElementById('signup-out');
signup.addEventListener('submit', e => {
  e.preventDefault();
  out.hidden = false;
  out.textContent = [...new FormData(signup).entries()].map(([k, v]) => `${k}: ${k.startsWith('password') ? '•'.repeat(v.length) : v}`).join('\n');
});
signup.addEventListener('reset', () => { out.hidden = true; });
const modal = document.getElementById('modal');
document.getElementById('open-modal').addEventListener('click', () => modal.showModal());
document.getElementById('close-modal').addEventListener('click', () => modal.close());
