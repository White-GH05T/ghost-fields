import * as D from './dates.js';
import { svg } from './icons.js';

const supportsPopover = typeof HTMLElement !== 'undefined' && 'popover' in HTMLElement.prototype;
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

/**
 * The date picker's calendar. It opens in the browser's top layer (Popover API), so modals, overflow and
 * z-index can't clip or cover it, but it stays inside the field in the page, so modal focus traps still work.
 */
export class Calendar {
  constructor(field) {
    this.f = field;
    this.isOpen = false;
    this.view = 'days';
    const pop = this.pop = document.createElement('div');
    pop.className = 'gf-pop';
    pop.id = `${field.id}-cal`;
    pop.dataset.gfTheme = field.options.theme;
    pop.setAttribute('role', 'dialog');
    pop.setAttribute('aria-label', field.labels.calendar);
    if (supportsPopover) pop.setAttribute('popover', 'manual'); else pop.hidden = true;
    field.wrap.append(pop);
    field.calBtn?.setAttribute('aria-controls', pop.id);
    pop.addEventListener('mousedown', e => { if (!e.target.closest('.gf-day, .gf-cell, .gf-cal-nav, .gf-cal-title, .gf-cal-foot button') || !this.keyboard) e.preventDefault(); });
    pop.addEventListener('click', e => this.onClick(e));
    pop.addEventListener('keydown', e => this.onKey(e));
    pop.addEventListener('pointerover', e => {
      const b = e.target.closest('.gf-day');
      if (b && this.f.mode === 'range' && this.f.startDay && !this.f.endDay) { this.hover = D.fromISO(b.dataset.day); this.paintRange(); }
    });
    pop.addEventListener('pointerleave', () => { if (this.hover) { this.hover = null; this.paintRange(); } });
    this.onOutside = e => { if (!this.f.wrap.contains(e.target)) this.close(false); };
    this.onMove = () => this.position();
  }

  get rtl() { return getComputedStyle(this.f.wrap).direction === 'rtl'; }

  selectedDay() { return this.f.mode === 'range' ? this.f.startDay : this.f.day; }

  open(keyboard = false) {
    const f = this.f;
    this.keyboard = keyboard;
    if (!this.isOpen) {
      const sel = this.selectedDay();
      let start = sel || D.today();
      if (!sel && f.dmin && D.cmp(start, f.dmin) < 0) start = f.dmin;
      if (!sel && f.dmax && D.cmp(start, f.dmax) > 0) start = f.dmax;
      this.cursor = start;
      this.view = 'days';
      this.render();
      if (supportsPopover) { try { this.pop.showPopover(); } catch { /* already open */ } } else this.pop.hidden = false;
      this.isOpen = true;
      f.wrap.classList.add('gf-open');
      f.calBtn?.setAttribute('aria-expanded', 'true');
      f.el.setAttribute('aria-expanded', 'true');
      this.position();
      document.addEventListener('pointerdown', this.onOutside, true);
      window.addEventListener('resize', this.onMove);
      window.addEventListener('scroll', this.onMove, true);
      f.emit('open', f);
    }
    if (keyboard) this.focusCursor();
  }

  close(focusInput = false) {
    if (!this.isOpen) return;
    const f = this.f;
    const hadFocus = this.pop.contains(document.activeElement);
    if (supportsPopover) { try { this.pop.hidePopover(); } catch { /* not open */ } } else this.pop.hidden = true;
    this.isOpen = false;
    this.hover = null;
    f.wrap.classList.remove('gf-open');
    f.calBtn?.setAttribute('aria-expanded', 'false');
    f.el.setAttribute('aria-expanded', 'false');
    document.removeEventListener('pointerdown', this.onOutside, true);
    window.removeEventListener('resize', this.onMove);
    window.removeEventListener('scroll', this.onMove, true);
    if (focusInput || hadFocus) f.el.focus({ preventScroll: true });
    f.emit('close', f);
  }

  destroy() { this.close(false); this.pop.remove(); }

  /** Keeps the view on the typed date while the calendar is open. */
  follow() {
    const d = this.selectedDay();
    if (d && this.view === 'days' && (d.y !== this.cursor.y || d.m !== this.cursor.m)) this.cursor = d;
    this.render();
  }

  position() {
    if (!this.isOpen) return;
    const pop = this.pop;
    const r = this.f.control.getBoundingClientRect();
    const vw = document.documentElement.clientWidth, vh = window.innerHeight;
    const w = pop.offsetWidth, h = pop.offsetHeight;
    const gap = 6;
    const below = vh - r.bottom - gap, above = r.top - gap;
    const up = below < h && above > below;
    let left = this.rtl ? r.right - w : r.left;
    left = Math.max(8, Math.min(left, vw - w - 8));
    let top = up ? r.top - gap - h : r.bottom + gap;
    pop.classList.toggle('gf-pop-up', up);
    if (!supportsPopover) { const wr = this.f.wrap.getBoundingClientRect(); left -= wr.left; top -= wr.top; }
    pop.style.left = `${Math.round(left)}px`;
    pop.style.top = `${Math.round(top)}px`;
  }

  /* ----- drawing ----- */

  render() {
    const f = this.f, L = f.labels, nm = f.nm;
    const c = this.cursor;
    const nav = (act, label, icon) => `<button type="button" class="gf-cal-nav" data-act="${act}" aria-label="${esc(label)}" title="${esc(label)}">${svg(icon)}</button>`;
    const [prevIcon, nextIcon] = this.rtl ? ['right', 'left'] : ['left', 'right'];
    let head, body;
    if (this.view === 'days') {
      head = `${nav('prev', L.prevMonth, prevIcon)}<button type="button" class="gf-cal-title" data-act="months" aria-label="${esc(L.chooseMonth)}">${esc(nm.long[c.m - 1])} ${c.y}</button>${nav('next', L.nextMonth, nextIcon)}`;
      body = this.days();
    } else if (this.view === 'months') {
      head = `${nav('prev', L.prevYear, prevIcon)}<button type="button" class="gf-cal-title" data-act="years" aria-label="${esc(L.chooseYear)}">${c.y}</button>${nav('next', L.nextYear, nextIcon)}`;
      body = `<div class="gf-cal-cells" role="group" aria-label="${esc(L.month)}">${nm.short.map((n, i) => {
        const first = { y: c.y, m: i + 1, d: 1 }, last = { y: c.y, m: i + 1, d: D.daysIn(c.y, i + 1) };
        const off = (f.dmin && D.cmp(last, f.dmin) < 0) || (f.dmax && D.cmp(first, f.dmax) > 0);
        const cur = i + 1 === c.m;
        return `<button type="button" class="gf-cell${cur ? ' gf-cur' : ''}" data-month="${i + 1}"${off ? ' disabled' : ''} tabindex="${cur ? 0 : -1}" aria-label="${esc(nm.long[i])} ${c.y}">${esc(n)}</button>`;
      }).join('')}</div>`;
    } else {
      const from = c.y - ((c.y % 12) + 12) % 12;
      head = `${nav('prev', L.prevYears, prevIcon)}<span class="gf-cal-title gf-cal-span">${from} – ${from + 11}</span>${nav('next', L.nextYears, nextIcon)}`;
      body = `<div class="gf-cal-cells" role="group" aria-label="${esc(L.year)}">${Array.from({ length: 12 }, (_, i) => {
        const y = from + i;
        const off = (f.dmin && y < f.dmin.y) || (f.dmax && y > f.dmax.y);
        const cur = y === c.y;
        return `<button type="button" class="gf-cell${cur ? ' gf-cur' : ''}" data-year="${y}"${off ? ' disabled' : ''} tabindex="${cur ? 0 : -1}">${y}</button>`;
      }).join('')}</div>`;
    }
    const foot = `<div class="gf-cal-foot"><button type="button" data-act="today">${esc(L.today)}</button><button type="button" data-act="clear">${esc(L.clear)}</button></div>`;
    this.rendering = true;
    this.pop.innerHTML = `<div class="gf-cal-head">${head}</div>${body}${foot}`;
    this.rendering = false;
    this.paintRange();
  }

  days() {
    const f = this.f, nm = f.nm, c = this.cursor;
    const ws = f.options.weekStart ?? 1;
    const first = { y: c.y, m: c.m, d: 1 };
    const lead = (D.weekday(first) - ws + 7) % 7;
    let day = D.addDays(first, -lead);
    const today = D.today();
    const ar = /^ar/.test(f.options.lang);
    const heads = Array.from({ length: 7 }, (_, i) => {
      const w = (ws + i) % 7;
      const short = ar ? nm.daysNarrow[w] : nm.daysShort[w].slice(0, 2);
      return `<th scope="col" abbr="${esc(nm.daysLong[w])}"><span aria-hidden="true">${esc(short)}</span><span class="gf-sr">${esc(nm.daysLong[w])}</span></th>`;
    }).join('');
    let rows = '';
    for (let r = 0; r < 6; r++) {
      rows += '<tr>';
      for (let i = 0; i < 7; i++) {
        const iso = D.toISO(day);
        const cls = ['gf-day'];
        if (day.m !== c.m) cls.push('gf-out');
        if (D.same(day, today)) cls.push('gf-today');
        const off = f.isDayDisabled(day);
        const isCur = D.same(day, c);
        const label = `${nm.daysLong[D.weekday(day)]}, ${day.d} ${nm.long[day.m - 1]} ${day.y}`;
        rows += `<td role="gridcell"><button type="button" class="${cls.join(' ')}" data-day="${iso}" tabindex="${isCur ? 0 : -1}"${off ? ' disabled aria-disabled="true"' : ''}${D.same(day, today) ? ' aria-current="date"' : ''} aria-label="${esc(label)}">${day.d}</button></td>`;
        day = D.addDays(day, 1);
      }
      rows += '</tr>';
    }
    return `<table class="gf-cal-grid" role="grid" aria-label="${esc(nm.long[c.m - 1])} ${c.y}"><thead><tr>${heads}</tr></thead><tbody>${rows}</tbody></table>`;
  }

  /** Marks the chosen day, or the range and its hover preview. */
  paintRange() {
    const f = this.f;
    const a = f.mode === 'range' ? f.startDay : f.day;
    let b = f.mode === 'range' ? f.endDay : null;
    const preview = f.mode === 'range' && a && !b && this.hover && D.cmp(this.hover, a) >= 0;
    if (preview) b = this.hover;
    for (const btn of this.pop.querySelectorAll('.gf-day')) {
      const d = D.fromISO(btn.dataset.day);
      const start = D.same(d, a), end = b && D.same(d, b);
      const inside = a && b && D.cmp(d, a) > 0 && D.cmp(d, b) < 0;
      btn.classList.toggle('gf-sel', !!(start || (end && !preview)));
      btn.classList.toggle('gf-start', !!(f.mode === 'range' && start && b));
      btn.classList.toggle('gf-end', !!(f.mode === 'range' && end));
      btn.classList.toggle('gf-in', !!inside);
      btn.classList.toggle('gf-preview', !!(preview && (inside || end)));
      btn.parentElement.setAttribute('aria-selected', String(!!(start || (end && !preview) || (inside && !preview))));
    }
  }

  focusCursor() {
    const sel = this.view === 'days' ? `.gf-day[data-day="${D.toISO(this.cursor)}"]` : '.gf-cell.gf-cur';
    (this.pop.querySelector(sel) || this.pop.querySelector('.gf-cal-title'))?.focus({ preventScroll: true });
  }

  /* ----- interaction ----- */

  onClick(e) {
    const b = e.target.closest('button');
    if (!b || b.disabled) return;
    const f = this.f, c = this.cursor;
    const act = b.dataset.act;
    const keep = this.pop.contains(document.activeElement);
    if (b.dataset.day) { f.pick(D.fromISO(b.dataset.day)); return; }
    if (b.dataset.month) { this.cursor = { y: c.y, m: +b.dataset.month, d: Math.min(c.d, D.daysIn(c.y, +b.dataset.month)) }; this.view = 'days'; }
    else if (b.dataset.year) { this.cursor = { y: +b.dataset.year, m: c.m, d: Math.min(c.d, D.daysIn(+b.dataset.year, c.m)) }; this.view = 'months'; }
    else if (act === 'prev' || act === 'next') {
      const dir = act === 'prev' ? -1 : 1;
      this.cursor = this.view === 'days' ? D.addMonths(c, dir) : this.view === 'months' ? D.addMonths(c, 12 * dir) : D.addMonths(c, 144 * dir);
    } else if (act === 'months') this.view = 'months';
    else if (act === 'years') this.view = 'years';
    else if (act === 'today') {
      const t = D.today();
      this.cursor = t;
      this.view = 'days';
      if (f.mode === 'single' && !f.isDayDisabled(t)) { f.pick(t); return; }
    } else if (act === 'clear') { f.clearDates(); this.render(); f.el.focus(); return; }
    this.render();
    if (keep || this.keyboard) {
      const again = act ? this.pop.querySelector(`[data-act="${act}"]`) : null;
      if (again && (act === 'prev' || act === 'next')) again.focus(); else this.focusCursor();
    }
  }

  onKey(e) {
    const k = e.key;
    if (k === 'Escape') { e.preventDefault(); e.stopPropagation(); this.close(true); return; }
    if (k === 'Tab') return;
    this.keyboard = true;
    const day = e.target.closest('.gf-day');
    const cell = e.target.closest('.gf-cell');
    const rtl = this.rtl;
    if (day) {
      const ws = this.f.options.weekStart ?? 1;
      const c = this.cursor;
      const pos = (D.weekday(c) - ws + 7) % 7;
      const moves = { ArrowLeft: rtl ? 1 : -1, ArrowRight: rtl ? -1 : 1, ArrowUp: -7, ArrowDown: 7 };
      let next = null;
      if (k in moves) next = D.addDays(c, moves[k]);
      else if (k === 'PageUp') next = D.addMonths(c, e.shiftKey ? -12 : -1);
      else if (k === 'PageDown') next = D.addMonths(c, e.shiftKey ? 12 : 1);
      else if (k === 'Home') next = D.addDays(c, -pos);
      else if (k === 'End') next = D.addDays(c, 6 - pos);
      else if (k === 'Enter' || k === ' ') {
        e.preventDefault();
        if (!this.f.isDayDisabled(c)) this.f.pick(c);
        return;
      }
      if (next) {
        e.preventDefault();
        this.cursor = next;
        if (this.f.mode === 'range' && this.f.startDay && !this.f.endDay) this.hover = next;
        this.render();
        this.focusCursor();
      }
    } else if (cell) {
      const cells = [...this.pop.querySelectorAll('.gf-cell')];
      const i = cells.indexOf(cell);
      const moves = { ArrowLeft: rtl ? 1 : -1, ArrowRight: rtl ? -1 : 1, ArrowUp: -3, ArrowDown: 3 };
      if (k in moves) {
        e.preventDefault();
        const n = cells[Math.max(0, Math.min(cells.length - 1, i + moves[k]))];
        cells.forEach(x => x.setAttribute('tabindex', '-1'));
        n.setAttribute('tabindex', '0');
        n.focus();
      }
    }
  }
}
