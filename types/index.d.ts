// Type definitions for @white_ghost/ghost-fields

export type FieldType = 'text' | 'name' | 'email' | 'password' | 'tel' | 'number' | 'date';
export type DateMode = 'single' | 'range' | 'split';
export type Theme = 'light' | 'dark' | 'auto' | 'paper' | 'ocean' | 'contrast' | 'minimal' | 'midnight' | (string & {});
export type DayInput = string | Date | { y: number; m: number; d: number } | null;

export interface PasswordRules {
  /** At least this many characters. */
  min?: number;
  upper?: boolean;
  lower?: boolean;
  number?: boolean;
  symbol?: boolean;
}

export interface GhostFieldOptions {
  /** Default: worked out from the input's type, name and autocomplete. 'split' and 'range' are short for a date in that mode. */
  type?: FieldType | 'split' | 'range' | null;
  theme?: Theme;
  size?: 'sm' | 'md' | 'lg';
  lang?: 'en' | 'ar' | (string & {});
  dir?: 'ltr' | 'rtl' | null;
  /** Replace any interface text. */
  labels?: Record<string, string | ((...args: any[]) => string)>;
  /** Replace any validation message, e.g. { required: 'Please fill this in' }. `{n}` is replaced by the limit. */
  messages?: Record<string, string | ((...args: any[]) => string)>;
  /** true: the type's icon; false: none; a built-in icon name or your own SVG markup. */
  icon?: boolean | string;
  /** When errors appear. They always appear on submit. */
  validateOn?: 'blur' | 'input' | 'submit';
  showValid?: boolean;
  /** Show "12 / 50" under inputs with a maxlength. */
  counter?: boolean;
  required?: boolean | null;
  minLength?: number | null;
  maxLength?: number | null;
  pattern?: string | RegExp | null;
  /** Your own check: return an error message, or nothing (or true) when valid. */
  validate?: ((value: any, field: GhostField) => string | boolean | void) | null;

  /** Name fields: 'title' makes "abdul rahman" into "Abdul Rahman". */
  nameCase?: 'title' | 'upper' | false;

  /** Email: lower case while typing. */
  lowercase?: boolean;
  /** Email: offer "Did you mean …@gmail.com?" for common typos. */
  suggest?: boolean;
  domains?: string[] | null;

  /** Password: the show/hide (eye) button. */
  toggle?: boolean;
  /** Password: strength meter. Default: on for autocomplete="new-password". */
  strength?: boolean | null;
  /** Password: rules shown as a checklist, as an object or "min:8,upper,number,symbol". */
  rules?: PasswordRules | string | null;
  /** Password confirmation: the other field, as a selector or element. */
  match?: string | HTMLInputElement | null;
  capsLock?: boolean;

  /** Phone: allow one + at the start. Default: digits only. */
  allowPlus?: boolean;
  /** Phone: text shown before the input, like "+971". It is not sent with the form. */
  prefix?: string | null;

  /** Number: + and − buttons at the end, on both sides, or none (then a # icon). */
  stepper?: 'end' | 'sides' | boolean;
  /** Number: show 1,250,000 while typing; the form still sends 1250000. */
  separators?: boolean;
  separator?: string;
  /** Number: decimal places allowed. Default: from step (step="0.01" allows 2; no step allows none). */
  decimals?: number | null;
  step?: number | null;
  min?: number | string | null;
  max?: number | string | null;

  /** Date: a calendar for one day or a range, or day/month/year selects. */
  mode?: DateMode;
  /** Date: tokens dd, d, mm, m, mmm, mmmm, yyyy, yy. */
  format?: string;
  /** Date: what the form sends. */
  valueFormat?: string;
  /** Date: 0 Sunday, 1 Monday, 6 Saturday. */
  weekStart?: number;
  rangeSeparator?: string;
  /** Date range: the two names it sends. Default: name[start] and name[end]. */
  rangeNames?: [string, string] | string | null;
  disabledDates?: string[] | ((iso: string, day: { y: number; m: number; d: number }) => boolean) | null;
  disabledWeekdays?: number[] | null;
  /** Split date: how months are listed. */
  monthNames?: 'long' | 'short' | false;
  /** Split date: the years listed, [from, to]. */
  years?: [number, number] | null;
  yearOrder?: 'desc' | 'asc' | null;

  /** Add the stylesheet automatically when it isn't loaded. */
  injectStyles?: boolean;
  /** Nonce for the added <style>, for a Content Security Policy. */
  nonce?: string | null;
  on?: Partial<{ [K in keyof FieldEvents]: (payload: FieldEvents[K], field: GhostField) => void }> | null;
}

export interface FieldEvents {
  ready: GhostField;
  input: any;
  change: any;
  blur: any;
  valid: any;
  invalid: string;
  select: any;
  open: GhostField;
  close: GhostField;
  destroy: GhostField;
}

export declare class GhostField {
  constructor(input: string | HTMLInputElement, options?: GhostFieldOptions);
  readonly el: HTMLInputElement;
  readonly wrap: HTMLDivElement;
  readonly control: HTMLDivElement;
  readonly type: FieldType;
  readonly mode?: DateMode;
  readonly options: Required<GhostFieldOptions>;
  /** The current error message, or ''. */
  readonly error: string;

  /**
   * text, name, email, password, tel: the text. number: a number or null.
   * date: 'yyyy-mm-dd' or ''. range: [start, end]. split: the sent value or ''.
   */
  getValue(): any;
  setValue(value: any, options?: { silent?: boolean }): this;
  /** Checks and shows the message. Returns true when valid. */
  validate(): boolean;
  /** Checks without showing anything. */
  isValid(): boolean;
  /** Show your own error, such as one from the server. It clears when the value changes. */
  setError(message: string): this;
  clearError(): this;
  /** Number fields: step up (1) or down (-1). */
  stepBy(direction: 1 | -1, multiplier?: number): this;
  focus(): this;
  enable(): this;
  disable(): this;
  setTheme(theme: Theme): this;
  setSize(size: 'sm' | 'md' | 'lg'): this;
  reset(): void;
  on<K extends keyof FieldEvents>(event: K, fn: (payload: FieldEvents[K], field: GhostField) => void): this;
  off<K extends keyof FieldEvents>(event: K, fn: (payload: FieldEvents[K], field: GhostField) => void): this;
  /** Puts the original input back, with its current value. */
  destroy(): void;

  static VERSION: string;
  static DEFAULTS: GhostFieldOptions;
  static LANGS: Record<string, Record<string, unknown>>;
  /** The stylesheet as a string. */
  static css: string;
  /** Enhances [data-ghost-field] inputs and the inputs inside [data-ghost-fields] containers. */
  static init(root?: string | Element | Document, options?: GhostFieldOptions): GhostField[];
  /** Checks every field inside and shows the messages. Returns true when all are valid. */
  static validate(root: string | Element): boolean;
  /** Shows server errors, such as Laravel's 422 response: { email: ['Taken'] }. */
  static showErrors(root: string | Element, errors: Record<string, string | string[]>): void;
  static get(el: string | Element): GhostField | null;
  static optionsFrom(el: HTMLElement, base?: GhostFieldOptions): GhostFieldOptions;
  static isPersonName(name: string): boolean;
  static titleCase(text: string): string;
  static suggestEmail(email: string, domains?: string[]): string | null;
  static passwordStrength(password: string): 0 | 1 | 2 | 3 | 4;
  static latinDigits(text: string): string;
}

export declare function init(root?: string | Element | Document, options?: GhostFieldOptions): GhostField[];
export declare function validate(root: string | Element): boolean;
export declare function showErrors(root: string | Element, errors: Record<string, string | string[]>): void;
export declare function get(el: string | Element): GhostField | null;
export declare function optionsFrom(el: HTMLElement, base?: GhostFieldOptions): GhostFieldOptions;
export declare function isPersonName(name: string): boolean;
export declare function titleCase(text: string): string;
export declare function suggestEmail(email: string, domains?: string[]): string | null;
export declare function passwordStrength(password: string): 0 | 1 | 2 | 3 | 4;
export declare function latinDigits(text: string): string;
export declare const DEFAULTS: GhostFieldOptions;
export declare const LANGS: Record<string, Record<string, unknown>>;
export declare const CSS: string;
export declare const VERSION: string;

declare global {
  interface Window {
    GhostFields: typeof GhostField;
    GhostField: typeof GhostField;
  }
  interface HTMLInputElement {
    ghostField?: GhostField;
  }
}

export { GhostField as GhostFields };
export default GhostField;
