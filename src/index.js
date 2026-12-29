import { GhostField, DEFAULTS, CSS, fieldsIn, focusFirstError, isPersonName, titleCase, suggestEmail, passwordStrength, latinDigits } from './field.js';
import { LANGS } from './i18n.js';
import * as dates from './dates.js';

export const VERSION = '1.0.0';

const bool = v => v != null && v !== 'false';
const num = v => (v == null || v === '' || Number.isNaN(+v) ? undefined : +v);
const parseJson = s => {
  if (!s || !/^\s*\{/.test(s)) return {};
  try { return JSON.parse(s); } catch { return {}; }
};
const SKIP = new Set(['hidden', 'checkbox', 'radio', 'file', 'submit', 'button', 'reset', 'image', 'range', 'color']);

/** Options from data-* attributes on the input, on top of the container's. */
export function optionsFrom(el, base = {}) {
  const d = el.dataset;
  const o = { ...base, ...parseJson(d.ghostField) };
  const kind = d.ghostField && !/^\s*\{/.test(d.ghostField) ? d.ghostField.trim() : '';
  if (kind && kind !== 'true') o.type = kind;
  const str = { theme: 'theme', size: 'size', lang: 'lang', dir: 'dir', validateOn: 'validateOn', nameCase: 'nameCase', prefix: 'prefix',
    format: 'format', valueFormat: 'valueFormat', mode: 'mode', rangeSeparator: 'rangeSeparator', separator: 'separator', monthNames: 'monthNames', yearOrder: 'yearOrder', match: 'match', rules: 'rules' };
  for (const [k, opt] of Object.entries(str)) if (d[k] != null && d[k] !== '') o[opt] = d[k];
  if (d.monthNames === 'false') o.monthNames = false;
  if (d.icon != null) o.icon = d.icon === 'false' ? false : d.icon === '' || d.icon === 'true' ? true : d.icon;
  if (d.mode === 'range' || d.range != null && d.range !== 'false') o.mode = 'range';
  for (const k of ['showValid', 'counter', 'suggest', 'lowercase', 'toggle', 'capsLock', 'allowPlus', 'separators']) if (d[k] != null) o[k] = bool(d[k]);
  if (d.strength != null) o.strength = bool(d.strength);
  if (d.stepper != null) o.stepper = d.stepper === 'false' ? false : d.stepper || 'end';
  if (d.nameCase === 'false') o.nameCase = false;
  for (const k of ['decimals', 'weekStart', 'step']) if (num(d[k]) !== undefined) o[k] = num(d[k]);
  if (d.disabledWeekdays) o.disabledWeekdays = d.disabledWeekdays.split(',').map(Number);
  if (d.disabledDates) o.disabledDates = d.disabledDates.split(',').map(s => s.trim());
  if (d.years) o.years = d.years.split(/[:,]/).map(Number);
  if (d.min && o.type !== 'number') o.min = d.min;
  if (d.max && o.type !== 'number') o.max = d.max;
  return o;
}

/**
 * Enhances every input with data-ghost-field, and every suitable input inside an element with
 * data-ghost-fields (such as a form). Options on the container apply to all fields inside.
 */
export function init(root = document, base = {}) {
  const scope = typeof root === 'string' ? document.querySelector(root) : root;
  if (!scope) return [];
  const made = [];
  const inputs = new Set(scope.querySelectorAll('input[data-ghost-field]'));
  const groups = [...scope.querySelectorAll('[data-ghost-fields]')];
  if (scope.matches?.('[data-ghost-fields]')) groups.unshift(scope);
  for (const g of groups) {
    for (const input of g.querySelectorAll('input')) if (!SKIP.has(input.type) && input.dataset.ghostField !== 'false') inputs.add(input);
  }
  for (const input of inputs) {
    if (input.ghostField || input.dataset.ghostField === 'false' || SKIP.has(input.type) && input.dataset.ghostField == null) continue;
    const group = input.closest('[data-ghost-fields]');
    const shared = group ? optionsFrom(group) : {};
    delete shared.type;
    made.push(new GhostField(input, optionsFrom(input, { ...base, ...shared })));
  }
  return made;
}

/** Checks every field in a form (or any container) and shows the messages. Returns true when all are valid. */
export function validate(root) {
  const scope = typeof root === 'string' ? document.querySelector(root) : root;
  let ok = true;
  for (const f of fieldsIn(scope)) if (!f.validate()) ok = false;
  if (!ok) focusFirstError(scope);
  return ok;
}

/**
 * Shows server errors, such as Laravel's 422 response: { email: ['Taken'], 'dates.start': ['…'] }.
 * Each error clears when its field changes.
 */
export function showErrors(root, errors = {}) {
  const scope = typeof root === 'string' ? document.querySelector(root) : root;
  const fields = fieldsIn(scope);
  const nameOf = f => [f.el.name, f.carrier?.name, ...(f.carriers || []).map(h => h.name), f.saved.find(s => s.node === f.el && s.name === 'name')?.value].filter(Boolean);
  const dotted = n => n.replace(/\[(\w*)\]/g, '.$1').replace(/\.$/, '');
  for (const [key, list] of Object.entries(errors)) {
    const msg = Array.isArray(list) ? list[0] : list;
    const f = fields.find(x => nameOf(x).some(n => n === key || dotted(n) === key));
    f?.setError(msg);
  }
  focusFirstError(scope);
}

/** The field for an input, or for any element inside a field (a split date's id is on its first select). */
export const get = el => {
  const n = typeof el === 'string' ? document.querySelector(el) : el;
  return n?.ghostField || n?.closest?.('.gf')?.ghostField || null;
};

Object.assign(GhostField, { VERSION, DEFAULTS, LANGS, css: CSS, init, validate, showErrors, get, optionsFrom, dates,
  isPersonName, titleCase, suggestEmail, passwordStrength, latinDigits });

export { GhostField, GhostField as GhostFields, DEFAULTS, LANGS, CSS, isPersonName, titleCase, suggestEmail, passwordStrength, latinDigits, dates };
export default GhostField;
