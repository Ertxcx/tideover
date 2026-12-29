import { html, money, bar, monthYear, plural, $, field, moneyInput } from '../ui.js';
import { addMonths, goalSaved, monthOf, nextPayday, parseMoney, payoff, shift } from '../core.js';
import { update } from '../store.js';

const span = n => (n < 12 ? plural(n, 'month') : [plural(Math.floor(n / 12), 'year'), n % 12 && plural(n % 12, 'month')].filter(Boolean).join(' and '));

function finish(s, g, left, today) {
  if (left <= 0) return 'Done. You made it.';
  if (!g.perPay) return 'Choose an amount to set aside each payday to see a finish date.';
  const paydays = Math.ceil(left / g.perPay);
  if (paydays > 600) return 'More than 600 paydays away. Try a bigger amount.';
  let d = nextPayday(s.pay, today);
  for (let i = 1; i < paydays; i++) d = shift(d, s.pay.freq, s.pay.day);
  return `${money(g.perPay)} each payday gets you there in ${monthYear(d)}.`;
}

function plans(s, amount, today) {
  const a = payoff(s.debts, amount, 'avalanche'), b = payoff(s.debts, amount, 'snowball');
  if (!a || !b) return html`<p class="verdict no"><strong>These payments don't cover the interest.</strong> Raise the extra amount until a finish date appears.</p>`;
  const base = payoff(s.debts, 0, 'avalanche');
  const plan = (title, why, p) => html`<div><h3>${title}</h3><p class="muted">${why}</p><p>Debt free in <strong>${span(p.months)}</strong>, ${monthYear(addMonths(monthOf(today), p.months))}. Interest: <strong>${money(p.interest, { round: true })}</strong>.</p>
    <ol>${p.order.map(o => html`<li>${o.name}, clear after ${span(o.months)}</li>`)}</ol></div>`;
  return html`${amount > 0 && base && html`<p class="verdict yes"><strong>${money(amount)} extra a month saves ${money(base.interest - a.interest, { round: true })} in interest</strong> and ${span(base.months - a.months)}.</p>`}
    <div class="split">${plan('Highest interest first', 'Costs the least overall.', a)}${plan('Smallest debt first', 'Clears a debt sooner, which helps you keep going.', b)}</div>`;
}

export function view(s, today) {
  const owed = s.debts.reduce((n, d) => n + d.balance, 0);
  return html`<h1>Goals</h1>
  <section><div class="top"><h2>Saving for</h2><button data-act="add-goal">Add goal</button></div>
    ${s.goals.length ? html`<ul class="meters">${s.goals.map(g => { const saved = goalSaved(s, g), left = g.target - saved; return html`<li>
      <div><strong>${g.name}</strong><span class="num">${money(saved)} of ${money(g.target)}</span></div>
      ${bar(Math.min(saved, g.target), g.target, `${Math.round(saved / g.target * 100)} percent saved`)}
      <div><small>${finish(s, g, left, today)}</small><span class="buttons">${left > 0 && html`<button class="small" data-act="contribute" data-id="${g.id}">Add money</button>`}<button class="small" data-act="edit-goal" data-id="${g.id}">Edit</button></span></div></li>`; })}</ul>`
    : html`<p class="muted">Start with an emergency fund. Even one month of bills changes how a bad week feels.</p>`}
  </section>
  <section><div class="top"><h2>Paying off</h2><button data-act="add-debt">Add debt</button></div>
    ${s.debts.length ? html`<ul class="rows">${s.debts.map(d => html`<li><button class="row" data-act="edit-debt" data-id="${d.id}"><span class="grow"><strong>${d.name}</strong><small>${d.apr}% a year, ${money(d.min)} minimum a month</small></span><span class="num">${money(d.balance)}</span></button></li>`)}</ul>
      <p class="muted">${money(owed)} owed in total. Add the minimum payments as bills too, so Today holds that money back.</p>
      <form id="extra">${field('Extra you could pay each month', moneyInput('extra', s.extra, { required: false }))}</form><div id="plans" aria-live="polite"></div>`
    : html`<p class="muted">Add cards and loans to compare ways to pay them off, and see what a little extra each month saves.</p>`}
  </section>`;
}

export function mount(s, today) {
  const input = $('#extra input'), out = $('#plans');
  if (!input) return;
  $('#extra').onsubmit = e => e.preventDefault();
  const read = () => Math.max(0, parseMoney(input.value) || 0);
  const draw = () => { out.innerHTML = plans(s, read(), today); };
  input.oninput = draw;
  input.onchange = () => { const extra = read(); if (extra !== s.extra) update(st => { st.extra = extra; }); };
  draw();
}
