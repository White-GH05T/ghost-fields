# ghostFields

[![test](https://github.com/White-GH05T/ghost-fields/actions/workflows/test.yml/badge.svg)](https://github.com/White-GH05T/ghost-fields/actions/workflows/test.yml)
[![npm](https://img.shields.io/npm/v/@white_ghost/ghost-fields.svg)](https://www.npmjs.com/package/@white_ghost/ghost-fields)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

Form inputs that fix what people type and check it. Add `data-ghost-fields` to a form, and each input gets the right behaviour, an icon at the end, and clear error messages.

| Field | What it does |
| --- | --- |
| **Name** | Text inputs named like `name`, `first-name`, `fName`, `full_name` or `lastName` get capitals as you type, and "abdul  RAHMAN" becomes "Abdul Rahman" when you leave. Letters only. `username`, `filename` and similar are left alone. |
| **Email** | Lower case as you type, spaces removed, a strict check, and "Did you mean abdul@gmail.com?" for common typos. |
| **Password** | A show/hide (eye) button, a strength meter, a rules checklist, a Caps Lock warning, and a confirmation field that must match. |
| **Phone** | Digits only, with Arabic digits (٠٥٠) turned into 050. Lengths are counted in digits. Optional prefix, like +971. |
| **Number** | + and − buttons (hold to repeat) at the end or on both sides, arrow keys, min/max/step/decimals, and thousands separators (1,250,000) while the form still sends 1250000. |
| **Date** | A calendar for one day or a range, typing with a mask (25122026 becomes 25/12/2026), any format (`dd/mm/yyyy`, `dd mmm yyyy`…), min and max including `today`, and disabled days. |
| **Split date** | Separate day, month and year selects that know month lengths and leap years. |

- **No dependencies.** About 22 KB gzipped, CSS included.
- **Forms keep working.** Values are sent the way servers expect: dates as `yyyy-mm-dd`, numbers without separators, ranges as two fields. `required`, `minlength`, `pattern`, `min` and `max` are read from the input, and messages replace the browser's bubbles.
- **Modals just work.** The calendar opens in the browser's top layer, above Bootstrap modals, `<dialog>` and backdrops, and isn't clipped by `overflow: hidden`. Escape closes only the calendar.
- **Any CSS framework.** Every class starts with `gf-`, and classes like `.form-control` or Tailwind utilities on your inputs can't break the field. The stylesheet is added for you when it isn't loaded.
- **8 themes and 3 sizes,** matching [ghostSelect](https://github.com/White-GH05T/ghost-select). English and Arabic with right-to-left support. Keyboard and screen reader support.
- **Laravel and Livewire friendly.** Show server errors with `data-error`, or send a 422 response straight to `showErrors()`. `wire:model` keeps working.

**Live playground:** [ghost-fields.vercel.app](https://ghost-fields.vercel.app)

## Install

### npm

```bash
npm install @white_ghost/ghost-fields
```

```js
import GhostFields from '@white_ghost/ghost-fields';
import '@white_ghost/ghost-fields/css';   // optional: it adds its CSS itself when missing

GhostFields.init();                       // every [data-ghost-fields] form and [data-ghost-field] input
const email = new GhostFields('#email');  // or one input
email.on('change', value => console.log(value));
```

### Script tag

```html
<script src="https://cdn.jsdelivr.net/npm/@white_ghost/ghost-fields@1/dist/ghost-fields.min.js"></script>

<form data-ghost-fields>
  <input name="full_name" required>
  <input type="email" name="email" required>
  <input type="password" name="password" autocomplete="new-password" data-rules="min:8,upper,number">
  <input type="tel" name="mobile" data-prefix="+971" minlength="9">
  <input type="number" name="price" step="0.01" data-separators>
  <input type="date" name="stay" data-mode="range">
  <input type="date" name="dob" data-mode="split" max="today">
</form>
```

Inside a `data-ghost-fields` form, every text, email, password, tel, number and date input is enhanced when the page loads. Leave one out with `data-ghost-field="false"`. Outside a form, add `data-ghost-field` to an input. Options set as `data-*` on the form apply to all its fields.

### Laravel

```blade
<form method="POST" action="{{ route('register') }}" data-ghost-fields>
    @csrf
    <input name="first_name" value="{{ old('first_name') }}" required
           data-error="{{ $errors->first('first_name') }}">
    <input type="email" name="email" value="{{ old('email') }}" required
           data-error="{{ $errors->first('email') }}">
    <input type="date" name="dob" value="{{ old('dob') }}" data-mode="split" max="today">
    <input type="date" name="stay" data-mode="range" data-range-names="check_in,check_out" min="today">
</form>
```

```php
$request->validate([
    'first_name' => 'required|string|max:50',
    'email'      => 'required|email:rfc,dns',
    'dob'        => 'nullable|date|before:today',
    'check_in'   => 'required|date|after_or_equal:today',
    'check_out'  => 'required|date|after:check_in',
]);
```

For a form sent with `fetch` or axios, show Laravel's 422 errors on the fields:

```js
const res = await fetch(form.action, { method: 'POST', body: new FormData(form), headers: { Accept: 'application/json' } });
if (res.status === 422) GhostFields.showErrors(form, (await res.json()).errors);
```

Livewire: a date or number input with `wire:model` hands it to the hidden input that carries the plain value, so Livewire gets `2026-12-05` and `1250000`. Wrap fields in `wire:ignore` so Livewire doesn't redraw them.

## Options

Pass options to `new GhostFields(input, options)`, or as `data-*` attributes (camelCase becomes dash-case: `validateOn` is `data-validate-on`).

### All fields

```js
{
  type: null,             // auto; or 'text', 'name', 'email', 'password', 'tel', 'number', 'date'
  theme: 'light',         // light, dark, auto, paper, ocean, contrast, minimal, midnight
  size: 'md',             // sm, md, lg
  lang: 'en',             // 'en' or 'ar'
  labels: {},             // replace any interface text
  messages: {},           // replace any message: { required: 'Please fill this in', tooShort: 'At least {n}' }
  icon: true,             // false, a built-in name (user, mail, phone, lock, hash, calendar, text) or your SVG
  validateOn: 'blur',     // when errors appear: 'blur', 'input' or 'submit'. Always on submit.
  showValid: false,       // a green border on valid fields
  counter: false,         // "12 / 50" under inputs with a maxlength
  required: null, minLength: null, maxLength: null, pattern: null,   // default: the input's attributes
  validate: null,         // (value, field) => 'Error message' or nothing
}
```

Messages can also be set per input: `data-msg-required="Enter your code"`.

### Name

| Option | Default | |
| --- | --- | --- |
| `nameCase` | `'title'` | `'title'` (Abdul Rahman), `'upper'` (ABDUL RAHMAN) or `false` |

### Email

| Option | Default | |
| --- | --- | --- |
| `lowercase` | `true` | Lower case while typing |
| `suggest` | `true` | Offer fixes for typos like gmial.com, hotmial.com, yahoo.con |
| `domains` | common providers | The domains to suggest |

### Password

| Option | Default | |
| --- | --- | --- |
| `toggle` | `true` | The show/hide button |
| `strength` | on for `autocomplete="new-password"` | Strength meter: too weak, weak, fair, good, strong |
| `rules` | `null` | `{ min: 8, upper: true, lower: true, number: true, symbol: true }` or `"min:8,upper,number"` |
| `match` | `null` | For a confirmation field: `'#password'` |
| `capsLock` | `true` | Warn when Caps Lock is on |

### Phone

| Option | Default | |
| --- | --- | --- |
| `allowPlus` | `false` | Allow one + at the start |
| `prefix` | `null` | Shown before the input, like `'+971'`. Not sent with the form. |

`minlength` and `maxlength` count digits.

### Number

| Option | Default | |
| --- | --- | --- |
| `stepper` | `'end'` | `'end'`, `'sides'` (− 2 +) or `false` |
| `separators` | `false` | Show 1,250,000; the form sends 1250000 |
| `separator` | `','` | Or `' '` |
| `decimals` | from `step` | Decimal places allowed. `step="0.01"` allows 2; no step allows none, as in browsers. |

`min`, `max` and `step` come from the input. Up and down arrow keys step; Shift steps by 10.

### Date

| Option | Default | |
| --- | --- | --- |
| `mode` | `'single'` | `'single'`, `'range'` or `'split'` |
| `format` | `'dd/mm/yyyy'` | What people see and type: `dd d mm m mmm mmmm yyyy yy`, e.g. `'dd mmm yyyy'` |
| `valueFormat` | `'yyyy-mm-dd'` | What the form sends |
| `weekStart` | `1` | 0 Sunday, 1 Monday, 6 Saturday |
| `rangeNames` | `name[start]`, `name[end]` | The two names a range sends, e.g. `['check_in', 'check_out']` |
| `rangeSeparator` | `' – '` | |
| `disabledDates` | `null` | `['2026-12-25']` or `(iso, day) => boolean` |
| `disabledWeekdays` | `null` | `[0, 6]` for no weekends |
| `monthNames` | `'long'` | Split dates: `'long'`, `'short'` or `false` for 01–12 |
| `years` | 100 years back to 10 ahead | Split dates: `[1950, 2030]`, or from `min` and `max` |

`min` and `max` accept `yyyy-mm-dd` or `today`. The order of the split selects follows `format`.

## Methods and events

| Method | |
| --- | --- |
| `getValue()` | text: the text. number: a number or `null`. date: `'yyyy-mm-dd'`. range: `[start, end]`. |
| `setValue(value, { silent })` | Set the value; fires `change` unless silent |
| `validate()` | Check and show the message; returns `true` when valid |
| `isValid()` | Check without showing anything |
| `setError(message)`, `clearError()` | Show your own error; it clears when the value changes |
| `stepBy(1 or -1, times)` | Number fields |
| `focus()`, `enable()`, `disable()`, `setTheme(t)`, `setSize(s)` | |
| `destroy()` | Puts the original input back with its value |

Events (`field.on(name, fn)`): `ready`, `input`, `change`, `blur`, `valid`, `invalid`, `select` (date picked), `open`, `close`, `destroy`.

Static helpers: `GhostFields.init(root, options)`, `GhostFields.validate(form)`, `GhostFields.showErrors(form, errors)`, `GhostFields.get(el)`, `GhostFields.css`.

## Keyboard

| Field | Keys |
| --- | --- |
| Date | ↓ opens the calendar. Arrows move by day and week, PageUp/PageDown by month (Shift: year), Home/End to the start and end of the week, Enter picks, Escape closes. |
| Number | ↑ ↓ step, Shift for ×10 |

## Themes

Each theme is a set of CSS variables, so you can adjust one or write your own:

```css
.gf[data-gf-theme="brand"] {
  --gf-bg: #fff; --gf-fg: #1b1b1b; --gf-border: #ddd; --gf-hover: #fdf0ec;
  --gf-accent: #e4572e; --gf-focus: #e4572e; --gf-danger: #b42318;
  --gf-radius: 4px; --gf-height: 44px;
}
```

You can find every variable at the top of `dist/ghost-fields.css`.

## Use with AI assistants

- **Skill:** `npx skills add White-GH05T/ghost-fields` installs a skill that tells Claude Code, Cursor and other coding agents when and how to use ghostFields.
- **In your project:** the package ships an `AGENTS.md`, so agents read the real API from `node_modules/@white_ghost/ghost-fields/AGENTS.md` instead of guessing.
- **Docs for AI tools:** [ghost-fields.vercel.app/llms.txt](https://ghost-fields.vercel.app/llms.txt).

## Development

```bash
npm install
npm run build      # dist/
npm test           # browser tests with Playwright, including modals and CSS framework resets
npm run site       # demo site in www/
```

## License

MIT © [Abdul Rahman M](https://www.abdrahman.in)
