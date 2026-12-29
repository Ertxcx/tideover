import { html, money, day, $, options } from '../ui.js';
import { CATS, catName } from '../core.js';

let q = '', cat = '', limit = 100;

function list(s) {
  const words = q.toLowerCase();
  const found = s.tx.map((t, i) => [t, i]).filter(([t]) => (!cat || t.cat === cat) && (!words || t.note.toLowerCase().includes(words)))
    .sort((a, b) => (a[0].date < b[0].date ? 1 : a[0].date > b[0].date ? -1 : b[1] - a[1])).map(([t]) => t);
  if (!found.length) return html`<p class="muted">${s.tx.length ? 'No entries match. Try a shorter search or another category.' : 'No entries yet. Add one, or import a CSV file downloaded from your bank.'}</p>`;
  const days = Map.groupBy ? Map.groupBy(found.slice(0, limit), t => t.date) : found.slice(0, limit).reduce((m, t) => m.set(t.date, [...(m.get(t.date) || []), t]), new Map());
  return html`${(q || cat) && html`<p class="muted">${found.length} found, ${money(found.reduce((n, t) => n + t.amount, 0), { sign: true })} in total</p>`}
  ${[...days].map(([d, items]) => html`<section class="day"><h2>${day(d)}</h2><ul class="rows">${items.map(t => html`<li><button class="row" data-act="edit-tx" data-id="${t.id}">
    <span class="grow"><strong>${t.note}</strong><small>${catName(t.cat)}</small></span><span class="num">${money(t.amount, { sign: true })}</span></button></li>`)}</ul></section>`)}
  ${found.length > limit && html`<button data-more>Show more</button>`}`;
}

export const view = () => html`
  <div class="top"><h1>Activity</h1><div class="buttons"><button data-act="import">Import CSV</button><button data-act="export-csv">Export CSV</button></div></div>
  <div class="filters"><input type="search" id="q" placeholder="Search descriptions" aria-label="Search descriptions" value="${q}">
  <select id="cat" aria-label="Category">${options([['', 'All categories'], ...Object.keys(CATS).map(c => [c, catName(c)])], cat)}</select></div>
  <div id="list"></div>`;

export function mount(s) {
  const el = $('#list');
  const draw = () => { el.innerHTML = list(s); };
  $('#q').oninput = e => { q = e.target.value.trim(); limit = 100; draw(); };
  $('#cat').onchange = e => { cat = e.target.value; limit = 100; draw(); };
  el.onclick = e => { if (e.target.closest('[data-more]')) { limit += 200; draw(); } };
  draw();
}
