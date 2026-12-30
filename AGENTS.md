# AGENTS.md: ghostFields

Notes for AI coding agents. If you are working in a project that uses `@white_ghost/ghost-fields`, read "Using ghostFields". If you are working on this repository, read "Working on this repo".

## Using ghostFields

Form inputs that fix what people type and check it: name, email, password, phone, number and date (calendar, range, or day/month/year selects). No dependencies. Full reference: `README.md` in this package; types: `types/index.d.ts`.

```js
import GhostFields from '@white_ghost/ghost-fields';
GhostFields.init();                      // every [data-ghost-fields] form and [data-ghost-field] input
const f = new GhostFields('#email');     // or one input
f.on('change', value => {});
```

Or, without a build step, load `dist/ghost-fields.min.js` and put `data-ghost-fields` on the form.

Rules of thumb:

- Use the right input type (`email`, `password`, `tel`, `number`, `date`) and native attributes (`required`, `minlength`, `min`, `max`, `step`); ghostFields reads them. Name fields are detected from the input's name.
- Don't add your own masks, date pickers, eye buttons or error elements: the field has them.
- The server receives `yyyy-mm-dd` dates and plain numbers. A date range sends two fields (`rangeNames`, default `name[start]` and `name[end]`).
- Show server errors with `data-error` or `GhostFields.showErrors(form, errors)`, not by injecting HTML.
- Check a form with `GhostFields.validate(form)` before sending it with fetch.
- Theme with `theme` or the `--gf-*` CSS variables, not by overriding internal classes.

## Working on this repo

- `npm install`, then `npm run build` (writes `dist/`), `npm test` (Playwright browser tests), `npm run site` (demo site in `www/`).
- Source: `src/field.js` (all field types), `src/calendar.js`, `src/dates.js`, `src/ghost-fields.css`, `src/i18n.js`, `src/index.js` (init, data attributes, showErrors), `types/index.d.ts`.
- Add a test in `test/fields.test.mjs` for every behaviour change, and keep the types and README in step.
