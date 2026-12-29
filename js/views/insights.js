import { html, money, monthYear, shortMonth, $ } from '../ui.js';
import { columns } from '../chart.js';
import { addMonths, catName, dayOf, daysInMonth, monthOf, monthTotals, spentByCat } from '../core.js';

let month = null;

function facts(s, m, today) {
  const cur = spentByCat(s, m), prev = spentByCat(s, addMonths(m, -1)), t = monthTotals(s, m), out = [];
  const running = m === monthOf(today);
  const full = running ? daysInMonth(m) / dayOf(today) : 1;
  if (t.income > 0 && !running) out.push(t.income >= t.spent ? `You kept ${money(t.income - t.spent, { round: true })}, or ${Math.round((1 - t.spent / t.income) * 100)}% of what came in.` : `You spent ${money(t.spent - t.income, { round: true })} more than came in.`);
  const moves = Object.keys({ ...cur, ...prev }).map(c => [c, (cur[c] || 0) - (prev[c] || 0)]).sort((a, b) => b[1] - a[1]);
  if (Object.keys(prev).length && moves.length) {
    const [up, more] = moves[0], [down, less] = moves.at(-1);
    if (more > 0) out.push(`${catName(up)} is up ${money(more, { round: true })} on the month before.`);
    if (less < 0 && !running) out.push(`${catName(down)} is down ${money(-less, { round: true })}.`);
  }
  if (cur.eating > 0) out.push(`Eating out ${running ? 'is heading for' : 'came to'} ${money(cur.eating * full, { round: true })}. At that rate it's ${money(cur.eating * full * 12, { round: true })} a year.`);
  return out;
}

export function view(s, today) {
  const nowMonth = monthOf(today), first = s.tx.reduce((a, t) => (t.date < a ? t.date : a), today).slice(0, 7);
  if (!s.tx.length) return html`<h1>Insights</h1><p class="muted">Add or import some entries and this page shows where your money goes.</p>`;
  if (!month || month < first || month > nowMonth) month = nowMonth;
  const cur = spentByCat(s, month), prev = spentByCat(s, addMonths(month, -1)), t = monthTotals(s, month);
  const cats = Object.keys(cur).sort((a, b) => cur[b] - cur[a]), max = Math.max(1, ...Object.values(cur));
  const rows = [-5, -4, -3, -2, -1, 0].map(n => addMonths(month, n)).filter(m => m >= first).map(m => ({ ...monthTotals(s, m), label: shortMonth(m), full: monthYear(m) }));
  const list = facts(s, month, today);
  return html`<div class="top"><h1>${monthYear(month)}</h1><div class="buttons"><button data-step="-1" ${month <= first && 'disabled'}>Earlier</button><button data-step="1" ${month >= nowMonth && 'disabled'}>Later</button></div></div>
  <p class="lead">${money(t.income)} in, ${money(t.spent)} out.</p>
  ${list.length > 0 && html`<ul class="facts">${list.map(x => html`<li>${x}</li>`)}</ul>`}
  <section><h2>Where it went</h2>${cats.length ? html`<table class="where"><thead><tr><th>Category</th><th><span class="sr">Share</span></th><th>${shortMonth(month)}</th><th>${shortMonth(addMonths(month, -1))}</th></tr></thead><tbody>
    ${cats.map(c => html`<tr><td>${catName(c)}</td><td><div class="bar plain"><i style="width:${cur[c] / max * 100}%"></i></div></td><td>${money(cur[c])}</td><td class="muted">${prev[c] ? money(prev[c]) : '0'}</td></tr>`)}</tbody></table>` : html`<p class="muted">No spending in ${monthYear(month)}.</p>`}</section>
  <section><h2>In and out, month by month</h2><p class="legend"><span class="in">Money in</span><span class="out">Money out</span></p>${columns(rows)}
    <details><summary>See the numbers</summary><table><thead><tr><th>Month</th><th>In</th><th>Out</th></tr></thead><tbody>${rows.map(r => html`<tr><td>${r.full}</td><td>${money(r.income)}</td><td>${money(r.spent)}</td></tr>`)}</tbody></table></details>
    <p class="muted">Money moved to savings goals isn't counted as spent.</p></section>`;
}

export function mount(s, today, redraw) {
  document.querySelectorAll('[data-step]').forEach(b => { b.onclick = () => { month = addMonths(month, +b.dataset.step); redraw(); }; });
}
