// Browser tests: run the built package in Chromium with Playwright.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { extname, join, normalize } from 'node:path';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const root = new URL('..', import.meta.url).pathname;
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
let server, browser, base;

before(async () => {
  server = createServer(async (req, res) => {
    const url = new URL(req.url, 'http://x');
    const path = normalize(join(root, decodeURIComponent(url.pathname)));
    if (!path.startsWith(root)) { res.writeHead(403).end(); return; }
    let body;
    try { body = await readFile(path); } catch { res.writeHead(404).end(); return; }
    res.writeHead(200, { 'content-type': types[extname(path)] || 'application/octet-stream' }).end(body);
  });
  await new Promise(r => server.listen(0, r));
  base = `http://localhost:${server.address().port}`;
  browser = await chromium.launch();
});
after(async () => { await browser?.close(); server?.close(); });

async function open(page = 'fixture.html', viewport = { width: 760, height: 1000 }) {
  const p = await browser.newPage({ viewport });
  p.errors = [];
  p.on('pageerror', e => p.errors.push(e.message));
  await p.goto(`${base}/test/${page}`);
  await p.waitForFunction(() => window.ready === true);
  return p;
}
const val = (p, sel) => p.$eval(sel, e => e.value);
const msg = (p, sel) => p.$eval(sel, e => { const m = e.closest('.gf').querySelector('.gf-message'); return m.hidden ? '' : m.textContent; });
const blur = p => p.evaluate(() => document.activeElement?.blur());
/** Adds an input to #spare and enhances it. */
const spare = (p, html, opts = {}) => p.evaluate(([h, o]) => {
  const box = document.getElementById('spare');
  box.insertAdjacentHTML('beforeend', h);
  const input = box.lastElementChild.matches('input') ? box.lastElementChild : box.lastElementChild.querySelector('input');
  window.last = new GF(input, { ...GF.optionsFrom(input), ...o });
  return true;
}, [html, opts]);

test('detects each type from the input type and name, and adds its icon', async () => {
  const p = await open();
  const r = await p.evaluate(() => Object.fromEntries([...document.querySelectorAll('#form .gf')].map(w => {
    const f = w.ghostField;
    return [f.movedId || f.el.id, [f.type, f.mode || '', w.querySelector('.gf-icon') ? 'icon' : '', w.querySelector('.gf-eye') ? 'eye' : '',
      w.querySelector('.gf-stepper') ? 'stepper' : '', w.querySelector('.gf-cal') ? 'calendar' : '', String(w.querySelectorAll('.gf-select').length)].filter(Boolean).join(' ')];
  })));
  assert.deepEqual(r, {
    'first-name': 'name icon 0', fullName: 'name icon 0', username: 'text 0', email: 'email icon 0', password: 'password eye 0',
    confirm: 'password eye 0', phone: 'tel icon 0', qty: 'number stepper 0', price: 'number stepper 0', when: 'date single calendar 0',
    stay: 'date range calendar 0', dob: 'date split 3', notes: 'text 0',
  });
  const names = await p.evaluate(() => ['name', 'first-name', 'fName', 'full_name', 'lastName', 'last_name', 'surname', 'user[first_name]', 'customer_name', 'cardholderName',
    'username', 'user_name', 'filename', 'company_name', 'hostname', 'display_name', 'nickname', 'email', 'title'].filter(n => GF.isPersonName(n)));
  assert.deepEqual(names, ['name', 'first-name', 'fName', 'full_name', 'lastName', 'last_name', 'surname', 'user[first_name]', 'customer_name', 'cardholderName']);
  assert.deepEqual(p.errors, []);
  await p.close();
});

test('name fields: capitals while typing, tidied on leaving, letters only', async () => {
  const p = await open();
  await p.type('#first-name', 'abdul rahman');
  assert.equal(await val(p, '#first-name'), 'Abdul Rahman');
  // edit in the middle: the caret stays where you type
  await p.evaluate(() => document.querySelector('#first-name').setSelectionRange(5, 5));
  await p.keyboard.type(' k');
  assert.equal(await val(p, '#first-name'), 'Abdul K Rahman');
  assert.equal(await p.$eval('#first-name', e => e.selectionStart), 7);
  await p.fill('#fullName', '');
  await p.type('#fullName', 'ABDUL  RAHMAN ');
  await blur(p);
  assert.equal(await val(p, '#fullName'), 'Abdul Rahman');
  const cases = await p.evaluate(() => ['mcDonald', "o'brien", 'mary-jane smith', 'JOHN', 'عبد الرحمن', 'de la cruz'].map(GF.titleCase));
  assert.deepEqual(cases, ['McDonald', "O'Brien", 'Mary-Jane Smith', 'John', 'عبد الرحمن', 'De La Cruz']);
  // username is not a person's name
  await p.type('#username', 'abdul rahman');
  assert.equal(await val(p, '#username'), 'abdul rahman');
  await p.fill('#fullName', 'Abdul 3');
  await p.focus('#fullName');
  await blur(p);
  assert.equal(await msg(p, '#fullName'), 'Use letters only.');
  await p.fill('#fullName', 'عبد الرحمن');
  assert.equal(await msg(p, '#fullName'), '');
  assert.deepEqual(await p.$eval('#first-name', e => [e.autocomplete, e.getAttribute('autocapitalize')]), ['given-name', 'words']);
  await p.close();
});

test('email: lower case as you type, strict checks and a typo hint', async () => {
  const p = await open();
  await p.type('#email', 'Abdul.Rahman @Example.COM');
  assert.equal(await val(p, '#email'), 'abdul.rahman@example.com');
  await p.evaluate(() => document.querySelector('#email').setSelectionRange(5, 5));
  await p.keyboard.type('X');
  assert.equal(await val(p, '#email'), 'abdulx.rahman@example.com');
  assert.equal(await p.$eval('#email', e => e.selectionStart), 6);
  const bad = ['abc', 'a@b', 'a@b.c', 'a..b@site.com', 'a@site..com', '.a@site.com', 'a@-site.com', 'a@site.c0m'];
  const good = ['abdul@site.ae', 'a.b+tag@mail.co.uk', 'x_y-z@sub.domain.io'];
  const r = await p.evaluate(([b, g]) => {
    const f = GF.get('#email');
    const t = v => { f.setValue(v, { silent: true }); return f.isValid(); };
    return { bad: b.filter(t), good: g.filter(v => !t(v)) };
  }, [bad, good]);
  assert.deepEqual(r, { bad: [], good: [] });
  await p.fill('#email', '');
  await p.type('#email', 'abdul@gmial.com');
  await blur(p);
  assert.equal(await p.textContent('#email-wrap-note, .gf-email .gf-note'), 'Did you mean abdul@gmail.com?');
  await p.click('.gf-email .gf-suggest');
  assert.equal(await val(p, '#email'), 'abdul@gmail.com');
  assert.equal(await p.$eval('.gf-email .gf-note', n => n.hidden), true);
  await p.fill('#email', 'abdul@site');
  await p.focus('#email');
  await blur(p);
  assert.equal(await msg(p, '#email'), 'Enter a valid email address, like name@example.com.');
  assert.deepEqual(await p.$eval('#email', e => [e.type, e.inputMode, e.autocomplete]), ['text', 'email', 'email']);
  await p.close();
});

test('password: show and hide, strength, rules, Caps Lock and matching', async () => {
  const p = await open();
  await p.type('#password', 'abc');
  const read = () => p.evaluate(() => {
    const w = document.querySelector('#password').closest('.gf');
    return { strength: w.querySelector('.gf-strength-label').textContent, ok: [...w.querySelectorAll('.gf-rule.gf-ok')].map(li => li.dataset.rule) };
  });
  assert.deepEqual(await read(), { strength: 'Too weak', ok: [] });
  await p.type('#password', 'Defgh1!');
  assert.deepEqual(await read(), { strength: 'Strong', ok: ['min', 'upper', 'number', 'symbol'] });
  // the eye shows the password and keeps the caret
  await p.click('#password');
  let r = await p.evaluate(() => {
    const e = document.querySelector('#password');
    const eye = e.parentElement.querySelector('.gf-eye');
    e.setSelectionRange(2, 2);
    const before = e.selectionStart;
    eye.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
    eye.click();
    return { type: e.type, caret: e.selectionStart, focused: document.activeElement === e, pressed: eye.getAttribute('aria-pressed'), label: eye.getAttribute('aria-label'), before };
  });
  assert.equal(r.before, 2, 'caret set before the switch');
  delete r.before;
  assert.deepEqual(r, { type: 'text', caret: 2, focused: true, pressed: 'true', label: 'Hide password' });
  await p.click('#password ~ .gf-end .gf-eye');
  assert.equal(await p.$eval('#password', e => e.type), 'password');
  // Caps Lock
  await p.evaluate(() => document.querySelector('#password').dispatchEvent(new KeyboardEvent('keydown', { key: 'A', modifierCapsLock: true, bubbles: true })));
  assert.equal(await p.textContent('.gf-password .gf-note'), 'Caps Lock is on');
  await p.evaluate(() => document.querySelector('#password').dispatchEvent(new KeyboardEvent('keyup', { key: 'a', bubbles: true })));
  assert.equal(await p.$eval('.gf-password .gf-note', n => n.hidden), true);
  // weak passwords fail the rules
  await p.fill('#password', 'abcdefgh');
  await blur(p);
  assert.equal(await msg(p, '#password'), 'The password doesn’t meet all the rules.');
  await p.fill('#password', 'Abcdefg1!');
  assert.equal(await msg(p, '#password'), '');
  // confirmation must match, and follows changes to the first field
  await p.type('#confirm', 'Abcdefg1?');
  await blur(p);
  assert.equal(await msg(p, '#confirm'), 'The passwords don’t match.');
  await p.fill('#confirm', 'Abcdefg1!');
  assert.equal(await msg(p, '#confirm'), '');
  await p.fill('#password', 'Abcdefg1!x');
  assert.equal(await msg(p, '#confirm'), 'The passwords don’t match.');
  await p.close();
});

test('phone: digits only, Arabic digits converted, lengths in digits', async () => {
  const p = await open();
  await p.type('#phone', '+971 50-123 4567abc');
  assert.equal(await val(p, '#phone'), '971501234567');
  await p.fill('#phone', '');
  await p.focus('#phone');
  await p.keyboard.insertText('٠٥٠١٢٣٤٥٦٧');
  assert.equal(await val(p, '#phone'), '0501234567');
  await p.fill('#phone', '12345');
  await p.focus('#phone');
  await blur(p);
  assert.equal(await msg(p, '#phone'), 'Enter at least 9 digits.');
  assert.deepEqual(await p.$eval('#phone', e => [e.inputMode, e.closest('.gf').querySelector('.gf-prefix').textContent]), ['numeric', '+971']);
  await spare(p, '<input id="tel2" type="tel">', { allowPlus: true });
  await p.type('#tel2', '+971 50 1+2');
  assert.equal(await val(p, '#tel2'), '+9715012');
  await p.close();
});

test('number: steppers, keys, limits and filtering', async () => {
  const p = await open();
  const up = '#qty ~ .gf-end .gf-up', down = '#qty ~ .gf-end .gf-down';
  await p.click(up);
  assert.equal(await val(p, '#qty'), '3');
  await p.click(down);
  await p.click(down);
  assert.equal(await val(p, '#qty'), '1');
  await p.focus('#qty');
  await p.keyboard.press('ArrowUp');
  assert.equal(await val(p, '#qty'), '2');
  await p.keyboard.press('Shift+ArrowUp');
  assert.equal(await val(p, '#qty'), '10');
  assert.equal(await p.$eval(up, b => b.disabled), true);
  // hold the button to keep stepping
  await p.fill('#qty', '0');
  const box = await p.locator(up).boundingBox();
  await p.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await p.mouse.down();
  await p.waitForTimeout(800);
  await p.mouse.up();
  assert.ok(+(await val(p, '#qty')) >= 4, 'holding steps repeatedly');
  // whole numbers, no minus when min is 0, letters dropped
  await p.fill('#qty', '');
  await p.type('#qty', '-1a.5');
  assert.equal(await val(p, '#qty'), '15');
  await blur(p);
  assert.equal(await msg(p, '#qty'), 'Enter 10 or less.');
  await p.fill('#qty', '007');
  await p.focus('#qty');
  await blur(p);
  assert.equal(await val(p, '#qty'), '7');
  assert.deepEqual(await p.$eval('#qty', e => [e.getAttribute('role'), e.getAttribute('aria-valuenow'), e.inputMode]), ['spinbutton', '7', 'numeric']);
  await spare(p, '<input id="sides" type="number" data-stepper="sides" value="1">');
  assert.deepEqual(await p.evaluate(() => [!!document.querySelector('#sides').closest('.gf').querySelector('.gf-start .gf-down'), !!document.querySelector('#sides').closest('.gf').querySelector('.gf-end .gf-up')]), [true, true]);
  await spare(p, '<input id="plain" type="number" data-stepper="false">');
  assert.equal(await p.evaluate(() => !!document.querySelector('#plain').closest('.gf').querySelector('.gf-icon')), true);
  await p.type('#plain', '١٢٣');
  assert.equal(await val(p, '#plain'), '123');
  await p.close();
});

test('number: thousands separators while the form sends the plain number', async () => {
  const p = await open();
  assert.equal(await val(p, '#price'), '1,250,000.5');
  await p.fill('#price', '');
  await p.type('#price', '98765432.109');
  assert.equal(await val(p, '#price'), '98,765,432.10');
  // the visible input has no name; a hidden one carries the number
  const r = await p.evaluate(() => {
    const vis = document.querySelector('#price');
    const fd = new FormData(document.getElementById('form'));
    return { visName: vis.name, sent: fd.getAll('price'), value: GF.get(vis).getValue() };
  });
  assert.deepEqual(r, { visName: '', sent: ['98765432.10'], value: 98765432.1 });
  // typing in the middle keeps the caret next to the same digit
  await p.fill('#price', '1234567');
  await p.evaluate(() => document.querySelector('#price').setSelectionRange(1, 1));
  await p.keyboard.type('9');
  assert.equal(await val(p, '#price'), '19,234,567');
  assert.equal(await p.$eval('#price', e => e.selectionStart), 2);
  await p.close();
});

test('date picker: typing with a mask, the calendar, limits and keyboard', async () => {
  const p = await open();
  const sent = () => p.evaluate(() => new FormData(document.getElementById('form')).get('when'));
  assert.equal(await val(p, '#when'), '05/12/2026');
  assert.equal(await sent(), '2026-12-05');
  await p.fill('#when', '');
  await p.type('#when', '25122026');
  assert.equal(await val(p, '#when'), '25/12/2026');
  assert.equal(await sent(), '2026-12-25');
  await p.keyboard.press('Escape');
  await p.fill('#when', '');
  await p.type('#when', '1/2/2027');
  assert.equal(await val(p, '#when'), '01/02/2027');
  await p.keyboard.press('Escape');
  await p.fill('#when', '31/02/2026');
  await p.focus('#when');
  await p.keyboard.press('Escape');
  await blur(p);
  assert.equal(await msg(p, '#when'), 'Enter a date as dd/mm/yyyy.');
  await p.fill('#when', '05/12/2025');
  assert.equal(await msg(p, '#when'), 'Choose 01/01/2026 or later.');
  await p.fill('#when', '05/12/2026');
  // open with a click and pick a day
  await p.click('#when');
  const pop = '#when ~ .gf-end, .gf-date-single .gf-pop';
  let r = await p.evaluate(() => {
    const pop = document.querySelector('.gf-date-single .gf-pop');
    return { open: pop.matches(':popover-open'), title: pop.querySelector('.gf-cal-title').textContent, focus: document.activeElement.id, sel: pop.querySelector('.gf-sel')?.dataset.day };
  });
  assert.deepEqual(r, { open: true, title: 'December 2026', focus: 'when', sel: '2026-12-05' });
  await p.click('.gf-date-single .gf-day[data-day="2026-12-10"]');
  r = await p.evaluate(() => ({ v: document.querySelector('#when').value, open: document.querySelector('.gf-date-single .gf-pop').matches(':popover-open'), focus: document.activeElement.id }));
  assert.deepEqual(r, { v: '10/12/2026', open: false, focus: 'when' });
  assert.equal(await sent(), '2026-12-10');
  // keyboard: ArrowDown opens and focuses the day, arrows move, Enter picks
  await p.keyboard.press('ArrowDown');
  assert.equal(await p.evaluate(() => document.activeElement.dataset.day), '2026-12-10');
  await p.keyboard.press('ArrowRight');
  await p.keyboard.press('ArrowDown');
  await p.keyboard.press('PageDown');
  assert.equal(await p.evaluate(() => document.activeElement.dataset.day), '2027-01-18');
  await p.keyboard.press('Enter');
  assert.equal(await val(p, '#when'), '18/01/2027');
  // month and year views, and days outside min/max are disabled
  await p.click('#when');
  await p.click('.gf-date-single .gf-cal-title');
  await p.click('.gf-date-single .gf-cal-title');
  r = await p.evaluate(() => [...document.querySelectorAll('.gf-date-single .gf-cell')].filter(b => !b.disabled).map(b => b.textContent));
  assert.deepEqual(r, ['2026', '2027']);
  await p.click('.gf-date-single .gf-cell[data-year="2026"]');
  await p.click('.gf-date-single .gf-cell[data-month="1"]');
  r = await p.evaluate(() => [...document.querySelectorAll('.gf-date-single .gf-day:disabled')].map(b => b.dataset.day));
  assert.ok(r.length > 0 && r.every(d => d < '2026-01-01'), 'days before min are disabled');
  await p.keyboard.press('Escape');
  assert.equal(await p.evaluate(() => document.querySelector('.gf-date-single .gf-pop').matches(':popover-open')), false);
  assert.deepEqual(p.errors, []);
  await p.close();
});

test('date picker: other formats', async () => {
  const p = await open();
  await spare(p, '<input id="d-mmm" type="date" data-format="dd mmm yyyy">');
  await p.evaluate(() => GF.get('#d-mmm').setValue('2026-03-09'));
  assert.equal(await val(p, '#d-mmm'), '09 Mar 2026');
  await p.fill('#d-mmm', '9 march 2026');
  await p.focus('#d-mmm');
  await p.keyboard.press('Escape');
  await blur(p);
  assert.equal(await val(p, '#d-mmm'), '09 Mar 2026');
  await spare(p, '<input id="d-iso" type="date" data-format="yyyy-mm-dd">');
  await p.type('#d-iso', '20261209');
  assert.equal(await val(p, '#d-iso'), '2026-12-09');
  await spare(p, '<input id="d-us" type="date" data-format="mm/dd/yyyy" value="2026-12-25">');
  assert.equal(await val(p, '#d-us'), '12/25/2026');
  await p.close();
});

test('date range: two clicks, hover preview, names it sends, an end date is required', async () => {
  const p = await open();
  await p.click('#stay');
  const day = d => `.gf-date-range .gf-day[data-day="${d}"]`;
  const first = await p.evaluate(() => document.querySelector('.gf-date-range .gf-cal-title').textContent);
  const [mname, y] = first.split(' ');
  const m = String(new Date(`${mname} 1, ${y}`).getMonth() + 1).padStart(2, '0');
  const d1 = `${y}-${m}-03`, d2 = `${y}-${m}-08`;
  await p.click(day(d1));
  assert.equal(await p.evaluate(() => document.querySelector('.gf-date-range .gf-pop').matches(':popover-open')), true);
  assert.equal(await val(p, '#stay'), `${d1.split('-').reverse().join('/')} – `, 'waits for the end date');
  await p.hover(day(`${y}-${m}-06`));
  assert.equal(await p.evaluate(() => document.querySelectorAll('.gf-date-range .gf-preview').length), 3);
  await p.click(day(d2));
  const fmt = iso => iso.split('-').reverse().join('/');
  assert.equal(await val(p, '#stay'), `${fmt(d1)} – ${fmt(d2)}`);
  const r = await p.evaluate(() => {
    const fd = new FormData(document.getElementById('form'));
    return { inn: fd.get('check_in'), out: fd.get('check_out'), open: document.querySelector('.gf-date-range .gf-pop').matches(':popover-open'), value: GF.get('#stay').getValue() };
  });
  assert.deepEqual(r, { inn: d1, out: d2, open: false, value: [d1, d2] });
  // typed: the mask adds the separator, reversed dates are put in order
  await p.fill('#stay', '');
  await p.type('#stay', '1012202605122026');
  assert.equal(await val(p, '#stay'), '10/12/2026 – 05/12/2026');
  await p.keyboard.press('Escape');
  await blur(p);
  assert.equal(await val(p, '#stay'), '05/12/2026 – 10/12/2026');
  await p.fill('#stay', '05/12/2026');
  await p.focus('#stay');
  await p.keyboard.press('Escape');
  await blur(p);
  assert.equal(await msg(p, '#stay'), 'Choose an end date.');
  await p.close();
});

test('split date: day, month and year selects', async () => {
  const p = await open();
  const r = await p.evaluate(() => {
    const w = document.querySelector('.gf-date-split');
    const s = [...w.querySelectorAll('select')];
    return { order: s.map(x => x.dataset.part), labelFor: document.querySelector('label[for="dob"]').control === s[0], firstYear: s[2].options[1].value, now: String(new Date().getFullYear()) };
  });
  assert.deepEqual(r.order, ['d', 'm', 'y']);
  assert.equal(r.labelFor, true);
  assert.equal(r.firstYear, r.now, 'max="today" lists the years newest first');
  await p.selectOption('#dob', '29');
  await p.selectOption('.gf-select-m', '2');
  await p.selectOption('.gf-select-y', '2024');
  const days = () => p.$eval('#dob', s => s.options.length - 1);
  assert.equal(await days(), 29);
  assert.equal(await p.evaluate(() => new FormData(document.getElementById('form')).get('dob')), '2024-02-29');
  await p.selectOption('.gf-select-y', '2023');
  assert.equal(await days(), 28);
  assert.equal(await val(p, '#dob'), '', 'the 29th is cleared for February 2023');
  assert.equal(await p.evaluate(() => new FormData(document.getElementById('form')).get('dob')), '');
  assert.equal(await msg(p, '#dob'), 'Choose the day, month and year.');
  await p.selectOption('#dob', '1');
  assert.equal(await msg(p, '#dob'), '');
  await spare(p, '<input id="iso-split" type="date" data-mode="split" data-format="yyyy-mm-dd" value="2020-05-17">');
  assert.deepEqual(await p.evaluate(() => [...document.querySelector('#iso-split').closest('.gf').querySelectorAll('select')].map(s => s.value)), ['2020', '5', '17']);
  await p.close();
});

test('submitting: our messages instead of browser bubbles, focus on the first error', async () => {
  const p = await open();
  await p.evaluate(() => {
    window.bubbles = [];
    for (const i of document.querySelectorAll('#form input, #form select')) i.addEventListener('invalid', e => { if (!e.defaultPrevented) window.bubbles.push(e.target.id); });
  });
  await p.click('#send');
  let r = await p.evaluate(() => ({
    submitted: window.submitted.length, bubbles: window.bubbles,
    errors: [...document.querySelectorAll('#form .gf-invalid')].map(w => w.ghostField.movedId || w.ghostField.el.id), focus: document.activeElement.id,
  }));
  assert.deepEqual(r, { submitted: 0, bubbles: [], errors: ['first-name', 'email', 'password', 'confirm'], focus: 'first-name' });
  await p.type('#first-name', 'abdul');
  await p.type('#email', 'Abdul@Site.AE');
  await p.type('#password', 'Secret#2026');
  await p.type('#confirm', 'Secret#2026');
  await p.click('#send');
  r = await p.evaluate(() => Object.fromEntries(window.submitted[0] || []));
  assert.equal(r.first_name, 'Abdul');
  assert.equal(r.email, 'abdul@site.ae');
  assert.equal(r.qty, '2');
  assert.equal(r.price, '1250000.5');
  assert.equal(r.when, '2026-12-05');
  assert.equal(r.check_in, '');
  assert.ok(!('stay' in r) && !('' in r), 'visible date inputs send nothing themselves');
  // a novalidate form is still checked by ghostFields
  await spare(p, '<form id="nv" novalidate><input id="nv-email" type="email" name="e" required><button id="nv-send">Go</button></form>');
  await p.evaluate(() => { window.nvSent = 0; document.getElementById('nv').addEventListener('submit', e => { e.preventDefault(); window.nvSent++; }); });
  await p.click('#nv-send');
  assert.deepEqual(await p.evaluate(() => [window.nvSent, document.activeElement.id]), [0, 'nv-email']);
  assert.equal(await msg(p, '#nv-email'), 'This field is required.');
  await p.close();
});

test('server errors from data-error and showErrors(), cleared by typing', async () => {
  const p = await open();
  await spare(p, '<input id="srv" name="code" data-error="This code has expired.">');
  assert.equal(await msg(p, '#srv'), 'This code has expired.');
  await p.evaluate(() => GF.showErrors('#form', { email: ['The email has already been taken.'], 'stay.start': ['Pick a later date.'] }));
  assert.equal(await msg(p, '#email'), 'The email has already been taken.');
  assert.equal(await msg(p, '#stay'), '');
  await p.evaluate(() => GF.showErrors('#form', { check_in: ['Pick a later date.'] }));
  assert.equal(await msg(p, '#stay'), 'Pick a later date.');
  assert.equal(await p.evaluate(() => document.activeElement.id), 'email');
  await p.fill('#email', 'new@site.ae');
  assert.equal(await msg(p, '#email'), '');
  await p.close();
});

test('form reset restores values and clears messages', async () => {
  const p = await open();
  await p.fill('#qty', '9');
  await p.fill('#when', '01/01/2027');
  await p.selectOption('.gf-select-y', '2000');
  await p.click('#send');
  await p.click('#reset');
  await p.waitForTimeout(50);
  const r = await p.evaluate(() => ({
    qty: document.querySelector('#qty').value, when: document.querySelector('#when').value,
    sentWhen: new FormData(document.getElementById('form')).get('when'), year: document.querySelector('.gf-select-y').value,
    errors: document.querySelectorAll('#form .gf-invalid').length,
  }));
  assert.deepEqual(r, { qty: '2', when: '05/12/2026', sentWhen: '2026-12-05', year: '', errors: 0 });
  await p.close();
});

test('modals: the calendar shows above a Bootstrap-like modal and a <dialog>', async () => {
  const p = await open('modal.html', { width: 800, height: 700 });
  await p.click('#m1');
  const r = await p.evaluate(() => {
    const day = document.querySelector('#modal .gf-day[data-day="2026-12-24"]');
    const b = day.getBoundingClientRect();
    return { open: document.querySelector('#modal .gf-pop').matches(':popover-open'), hit: document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2) === day, focusInModal: document.getElementById('modal').contains(document.activeElement) };
  });
  assert.deepEqual(r, { open: true, hit: true, focusInModal: true });
  await p.keyboard.press('ArrowDown');
  assert.equal(await p.evaluate(() => document.activeElement.classList.contains('gf-day')), true, 'the focus trap leaves the calendar alone');
  await p.keyboard.press('Escape');
  assert.deepEqual(await p.evaluate(() => [document.querySelector('#modal .gf-pop').matches(':popover-open'), window.modalClosed]), [false, false]);
  await p.click('#modal .gf-day, #m1', { force: true }).catch(() => {});
  await p.evaluate(() => { document.getElementById('dlg').showModal(); });
  await p.click('#d1');
  const r2 = await p.evaluate(() => {
    const day = document.querySelectorAll('#dlg .gf-day:not(.gf-out)')[20];
    const b = day.getBoundingClientRect();
    return document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2) === day;
  });
  assert.equal(r2, true);
  assert.deepEqual(p.errors, []);
  await p.close();
});

test('CSS frameworks: resets and classes on the input do not leak in', async () => {
  const p = await open('frameworks.html', { width: 600, height: 800 });
  const r = await p.evaluate(() => {
    const cs = s => getComputedStyle(document.querySelector(s));
    const ctl = document.querySelector('#fw-email').closest('.gf-control').getBoundingClientRect();
    const input = cs('#fw-email');
    const date = cs('#fw-date');
    const svg = document.querySelector('#fw-email').closest('.gf').querySelector('.gf-icon svg').getBoundingClientRect();
    return {
      height: ctl.height, inputBorder: input.borderTopWidth, inputPad: input.paddingLeft, inputBg: input.backgroundImage, inputShadow: input.boxShadow,
      dateBorder: date.borderTopWidth, datePad: date.paddingLeft, dateShadow: date.boxShadow, icon: [svg.width, svg.height],
      selectPad: cs('.gf-select-d').paddingLeft,
    };
  });
  assert.deepEqual(r, { height: 40, inputBorder: '0px', inputPad: '12px', inputBg: 'none', inputShadow: 'none', dateBorder: '0px', datePad: '12px', dateShadow: 'none', icon: [16, 16], selectPad: '12px' });
  await p.click('#fw-date');
  const pop = await p.evaluate(() => { const c = getComputedStyle(document.querySelector('.gf-pop')); const th = getComputedStyle(document.querySelector('.gf-cal-grid th')); return [c.borderTopWidth, c.paddingTop, th.textAlign, getComputedStyle(document.querySelector('.gf-cal-foot button')).textTransform]; });
  assert.deepEqual(pop, ['1px', '10px', 'center', 'none']);
  await p.close();
  const q = await open('nocss.html');
  const n = await q.evaluate(() => ({
    injected: !!document.getElementById('ghost-fields-css'), fields: document.querySelectorAll('.gf').length,
    border: getComputedStyle(document.querySelector('.gf-control')).borderTopWidth, bg: getComputedStyle(document.querySelector('.gf-control')).backgroundColor,
  }));
  assert.deepEqual(n, { injected: true, fields: 2, border: '1px', bg: 'rgb(23, 25, 31)' });
  await q.close();
});

test('Arabic: messages, month names, right to left and Arabic digits', async () => {
  const p = await open();
  await spare(p, '<input id="ar-date" type="date" data-lang="ar" required>');
  await spare(p, '<input id="ar-email" type="email" data-lang="ar">');
  await p.focus('#ar-date');
  await p.keyboard.insertText('٢٥١٢٢٠٢٦');
  assert.equal(await val(p, '#ar-date'), '25/12/2026');
  await p.click('#ar-date');
  const r = await p.evaluate(() => {
    const w = document.querySelector('#ar-date').closest('.gf');
    return { dir: getComputedStyle(w).direction, title: w.querySelector('.gf-cal-title').textContent, heads: [...w.querySelectorAll('.gf-cal-grid th [aria-hidden]')].map(t => t.textContent).join('') };
  });
  assert.equal(r.dir, 'rtl');
  assert.equal(r.title, 'ديسمبر 2026');
  assert.equal(r.heads.length, 7);
  await p.keyboard.press('ArrowDown');
  await p.keyboard.press('ArrowLeft');
  assert.equal(await p.evaluate(() => document.activeElement.dataset.day), '2026-12-26', 'ArrowLeft moves forward in right-to-left');
  await p.keyboard.press('Escape');
  await p.fill('#ar-email', 'x@y');
  await p.focus('#ar-email');
  await blur(p);
  assert.equal(await msg(p, '#ar-email'), 'أدخل بريدًا إلكترونيًا صحيحًا، مثل name@example.com.');
  await p.close();
});

test('API: values, events, custom messages and rules, enable and disable, destroy', async () => {
  const p = await open();
  const r = await p.evaluate(() => {
    const out = {};
    const events = [];
    const qty = GF.get('#qty');
    qty.on('change', v => events.push(['change', v]));
    qty.setValue(4);
    out.qty = [qty.getValue(), document.querySelector('#qty').value];
    out.events = events;
    const when = GF.get('#when');
    when.setValue('2027-03-01', { silent: true });
    out.when = [when.getValue(), document.querySelector('#when').value];
    GF.get('#stay').setValue(['2026-12-01', '2026-12-04']);
    out.stay = document.querySelector('#stay').value;
    GF.get('#dob').setValue('1990-07-15');
    out.dob = [GF.get('#dob').getValue(), [...document.querySelectorAll('.gf-date-split select')].map(s => s.value)];
    // custom message and rule
    const box = document.getElementById('spare');
    box.insertAdjacentHTML('beforeend', '<input id="code" name="code" required data-msg-required="Enter your code.">');
    const code = new GF('#code', { validate: v => (v.startsWith('GH') ? '' : 'Codes start with GH.') });
    out.required = code.validate() ? '' : code.error;
    code.setValue('XX1');
    out.custom = code.validate() ? '' : code.error;
    code.setValue('GH1');
    out.ok = code.validate();
    // disable clears the error and stops stepping
    qty.disable();
    out.disabled = [document.querySelector('#qty').disabled, qty.wrap.classList.contains('gf-disabled'), qty.up.disabled];
    qty.enable();
    // destroy puts the original inputs back
    for (const id of ['#price', '#when', '#email', '#password']) GF.get(id).destroy();
    GF.get('#dob').destroy();
    const pick = s => { const e = document.querySelector(s); return [e.type, e.name, e.value, e.parentElement.id || e.parentElement.tagName]; };
    out.destroyed = [pick('#price'), pick('#when'), pick('#email'), pick('#password'), pick('#dob')];
    out.left = document.querySelectorAll('input.gf-value').length;
    return out;
  });
  assert.deepEqual(r.qty, [4, '4']);
  assert.deepEqual(r.events, [['change', 4]]);
  assert.deepEqual(r.when, ['2027-03-01', '01/03/2027']);
  assert.equal(r.stay, '01/12/2026 – 04/12/2026');
  assert.deepEqual(r.dob, ['1990-07-15', ['15', '7', '1990']]);
  assert.equal(r.required, 'Enter your code.');
  assert.equal(r.custom, 'Codes start with GH.');
  assert.equal(r.ok, true);
  assert.deepEqual(r.disabled, [true, true, true]);
  assert.deepEqual(r.destroyed, [
    ['number', 'price', '1250000.5', 'form'], ['date', 'when', '2027-03-01', 'form'], ['email', 'email', '', 'form'],
    ['password', 'password', '', 'form'], ['date', 'dob', '1990-07-15', 'form'],
  ]);
  assert.equal(r.left, 2, 'only the range field still has its two hidden inputs');
  assert.deepEqual(p.errors, []);
  await p.close();
});

test('frameworks listening on the input see the changed value (Livewire, Alpine)', async () => {
  const p = await open();
  await p.evaluate(() => {
    const box = document.getElementById('spare');
    box.insertAdjacentHTML('beforeend', '<input id="lw" type="email" wire:model.live="email"><input id="lw-date" type="date" name="d" wire:model="date">');
    window.seen = [];
    document.querySelector('#lw').addEventListener('input', e => window.seen.push(e.target.value));
    new GF('#lw');
    new GF('#lw-date');
  });
  await p.type('#lw', 'AB');
  const r = await p.evaluate(() => {
    const w = document.querySelector('#lw-date').closest('.gf');
    const hidden = w.querySelector('input.gf-value');
    return { seen: window.seen, model: hidden.getAttribute('wire:model'), visible: document.querySelector('#lw-date').hasAttribute('wire:model') };
  });
  assert.deepEqual(r, { seen: ['a', 'ab'], model: 'date', visible: false });
  await p.close();
});
