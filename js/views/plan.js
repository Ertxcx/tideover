import { html, money, day, bar, fullDay } from '../ui.js';
import { FREQS, catName, dayOf, daysInMonth, findHiddenBills, monthOf, spentByCat } from '../core.js';

const PER_YEAR = { weekly: 52, biweekly: 26, semimonthly: 24, monthly: 12, yearly: 1 };

export function view(s, today) {
  const month = monthOf(today), spent = spentByCat(s, month), pace = dayOf(today) / daysInMonth(month) * 100;
  const cats = Object.keys(s.budgets).sort((a, b) => (spent[b] || 0) / s.budgets[b] - (spent[a] || 0) / s.budgets[a]);
  const bills = [...s.bills].sort((a, b) => (a.next < b.next ? -1 : 1));
  const monthly = Math.round(bills.reduce((n, b) => n + b.amount * PER_YEAR[b.freq] / 12, 0));
  return html`<h1>Plan</h1>
  <section><div class="top"><h2>Bills</h2><button data-act="add-bill">Add bill</button></div>
    ${bills.length ? html`<p class="muted">About ${money(monthly, { round: true })} a month.</p><ul class="rows">${bills.map(b => html`<li><button class="row" data-act="edit-bill" data-id="${b.id}">
      <span class="grow"><strong>${b.name}</strong><small class="${b.next < today && 'late'}">${FREQS[b.freq]}, ${b.next < today ? 'was due' : 'next'} ${day(b.next)}</small></span><span class="num">${money(b.amount)}</span></button></li>`)}</ul>`
    : html`<p class="muted">Add rent, phone, subscriptions and debt payments. Tideover holds that money back so you don't spend it by accident.</p>`}
    ${findHiddenBills(s, today).map((b, i) => html`<div class="notice"><p>${b.name} charges you about ${money(b.amount)} every month. Track it as a bill? Next around ${fullDay(b.next)}.</p><button data-act="hidden-bill" data-id="${i}">Add ${b.name}</button></div>`)}
  </section>
  <section><div class="top"><h2>Budgets this month</h2><button data-act="budgets">${cats.length ? 'Edit budgets' : 'Set budgets'}</button></div>
    ${cats.length ? html`<p class="muted">The small line on each bar shows how far through the month you are.</p><ul class="meters">${cats.map(c => {
      const used = spent[c] || 0, left = s.budgets[c] - used;
      return html`<li><div><strong>${catName(c)}</strong><span class="num ${left < 0 && 'late'}">${left < 0 ? `${money(-left)} over` : `${money(left)} left`}</span></div>
        ${bar(used, s.budgets[c], `${money(used)} of ${money(s.budgets[c])} spent`, pace)}<small>${money(used)} of ${money(s.budgets[c])}</small></li>`;
    })}</ul>` : html`<p class="muted">Budgets are optional. Your daily amount works without them. Set one where money tends to disappear.</p>`}
  </section>`;
}
