// Small helpers shared by every screen.
import { get, undo } from './store.js';
import { CATS, SPEND_CATS } from './core.js';

export const $ = (q, el = document) => el.querySelector(q);

// Every value placed in html`` is escaped unless it is itself html``.
class Html { constructor(s) { this.s = s; } toString() { return this.s; } }
const esc = s => s.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const out = v => (v instanceof Html ? v.s : Array.isArray(v) ? v.map(out).join('') : v == null || v === false ? '' : esc(String(v)));
export const html = (parts, ...vals) => new Html(parts.reduce((a, p, i) => a + p + (i < vals.length ? out(vals[i]) : ''), ''));

const cache = {};
export function money(n, { sign = false, round = false } = {}) {
  const cur = get().currency, key = cur + sign + round;
  cache[key] ||= new Intl.NumberFormat(undefined, {
    style: 'currency', currency: cur, currencyDisplay: 'narrowSymbol', signDisplay: sign ? 'exceptZero' : 'negative',
    ...(round ? { maximumFractionDigits: 0, minimumFractionDigits: 0 } : { trailingZeroDisplay: 'stripIfInteger' }),
  });
  return cache[key].format(n / 100);
}
/** For filling an input: plain number, no symbol. */
export const plain = n => (n ? (n / 100).toFixed(2).replace(/\.00$/, '') : '');

const fmt = o => { const f = new Intl.DateTimeFormat(undefined, { ...o, timeZone: 'UTC' }); return d => f.format(new Date(d.length === 7 ? d + '-01' : d)); };
export const day = fmt({ weekday: 'short', day: 'numeric', month: 'short' });
export const shortDay = fmt({ day: 'numeric', month: 'short' });
export const fullDay = fmt({ day: 'numeric', month: 'short', year: 'numeric' });
export const monthYear = fmt({ month: 'long', year: 'numeric' });
export const shortMonth = fmt({ month: 'short' });
export const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

export const field = (label, control, hint) => html`<label class="field"><span>${label}</span>${control}${hint && html`<small>${hint}</small>`}</label>`;
export const moneyInput = (name, value, { required = true, ...o } = {}) =>
  html`<input name="${name}" data-money inputmode="decimal" autocomplete="off" value="${plain(value)}" placeholder="0" ${required && 'required'} ${o.focus && 'autofocus'}>`;
export const options = (entries, chosen) => entries.map(([v, label]) => html`<option value="${v}" ${v === chosen && 'selected'}>${label}</option>`);
export const catOptions = chosen => options([...SPEND_CATS, ...(chosen === 'income' || chosen === 'savings' ? [chosen] : [])].map(c => [c, CATS[c][0]]), chosen);

export const bar = (value, max, label, mark) => html`
  <div class="bar ${value > max && 'over'}" role="img" aria-label="${label}">
    <i style="width:${max ? Math.min(100, value / max * 100) : value ? 100 : 0}%"></i>${mark != null && html`<b style="left:${mark}%"></b>`}
  </div>`;

let timer;
export function toast(text, canUndo = false) {
  const el = $('#toast');
  el.innerHTML = html`<span>${text}</span>${canUndo && html`<button type="button">Undo</button>`}`;
  el.classList.add('show');
  const btn = $('button', el);
  if (btn) btn.onclick = () => { undo(); toast('Undone'); };
  clearTimeout(timer);
  timer = setTimeout(() => { el.classList.remove('show'); el.textContent = ''; }, canUndo ? 8000 : 3500);
}

export function download(name, text, type) {
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([text], { type })), download: name });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
