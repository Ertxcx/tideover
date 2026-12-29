import { html, money, day, $, moneyInput, field, plural } from '../ui.js';
import { tide } from '../chart.js';
import { afford, forecast, parseMoney, dueBills, addDays, catName } from '../core.js';

function headline(f) {
  if (f.pool < 0 && f.pool + f.floor < 0) return [`You're ${money(-f.pool - f.floor)} short before payday.`, 'Bills due before then add up to more than you have. Move a bill, or cut one, and this updates.'];
  if (f.pool < 0) return ['Nothing spare until payday.', `Your bills are covered, but you're ${money(-f.pool)} into the money you wanted to keep back.`];
  if (f.left < 0) return [`You've gone ${money(-f.left)} over for today.`, f.days > 1 ? `Spend nothing more today and you'll have ${money(f.tomorrow)} a day from tomorrow.` : 'Payday is tomorrow.'];
  return [`You can spend ${money(f.left)} today.`, `Do that every day and you'll reach payday on ${day(f.payday)} with every bill paid.`];
}

export function view(s, today) {
  const f = forecast(s, today), [title, text] = headline(f);
  const later = dueBills(s.bills, today, addDays(f.payday, 14)).filter(b => b.date >= f.payday).slice(0, 3);
  const recent = s.tx.map((t, i) => [t, i]).sort((a, b) => (a[0].date < b[0].date ? 1 : a[0].date > b[0].date ? -1 : b[1] - a[1])).slice(0, 5);
  const row = b => html`<li><span class="grow"><strong>${b.bill.name}</strong><small class="${b.late && 'late'}">${b.late ? `Was due ${day(b.date)}` : b.date === today ? 'Due today' : day(b.date)}</small></span>
    <span class="num">${money(b.bill.amount)}</span>${b.first ? html`<button class="small" data-act="pay-bill" data-id="${b.bill.id}">Mark paid<span class="sr"> ${b.bill.name}</span></button>` : html`<span class="small-gap"></span>`}</li>`;
  return html`
  ${s.sample && html`<div class="notice"><p>You're looking at a made-up household. Try anything.</p><button class="main" data-act="start-fresh">Use my own numbers</button></div>`}
  ${f.payPending && html`<div class="notice"><p>Payday was ${day(s.pay.next)}. Has ${s.pay.amount ? money(s.pay.amount) : 'your pay'} arrived?</p>
    <button class="main" data-act="paid">Yes, add it</button><button data-act="pay-skip">Already added</button></div>`}
  <section class="hero">
    <h1>${title}</h1><p class="lead">${text}</p>
  </section>
  <div class="tide" id="tide"></div>
  <details class="working"><summary>How this is worked out</summary>
    <table><tbody>
      <tr><td>Balance now</td><td>${money(f.balance)}</td></tr>
      <tr><td>${plural(f.bills.length, 'bill')} before payday</td><td>${money(-f.billsTotal)}</td></tr>
      <tr><td>Savings still to set aside</td><td>${money(-f.reserve)}</td></tr>
      <tr><td>Cushion you never touch</td><td>${money(-s.cushion)}</td></tr>
      ${f.spentToday > 0 && html`<tr><td>Already spent today, added back</td><td>${money(f.spentToday)}</td></tr>`}
      <tr class="total"><td>Shared over ${plural(f.days, 'day')}</td><td>${money(f.perDay)} a day</td></tr>
      ${f.spentToday > 0 && html`<tr><td>Less what you spent today</td><td>${money(f.left)} left</td></tr>`}
    </tbody></table>
    <button class="link" data-act="balance">Balance wrong? Correct it</button>
  </details>
  <div class="split">
    <section><h2>Can I afford it?</h2>
      <form id="afford" novalidate>${field('Price', moneyInput('price', 0, { required: false }))}</form>
      <div id="verdict" aria-live="polite"><p class="muted">Type a price and watch the water level change above.</p></div>
    </section>
    <section><h2>Bills before payday</h2>
      ${f.bills.length ? html`<ul class="rows">${f.bills.map(row)}</ul>` : html`<p class="muted">No bills due before ${day(f.payday)}.</p>`}
      ${later.length > 0 && html`<p class="muted">Soon after: ${later.map(b => `${b.bill.name} ${money(b.bill.amount)}`).join(', ')}.</p>`}
      <button class="link" data-act="add-bill">Add a bill</button>
    </section>
  </div>
  <section><h2>Latest entries</h2>
    ${recent.length ? html`<ul class="rows">${recent.map(([t]) => html`<li><button class="row" data-act="edit-tx" data-id="${t.id}"><span class="grow"><strong>${t.note}</strong><small>${day(t.date)}, ${catName(t.cat)}</small></span><span class="num">${money(t.amount, { sign: true })}</span></button></li>`)}</ul>`
      : html`<p class="muted">Nothing yet. Add what you spend as you go, or bring in a file from your bank under Activity.</p>`}
  </section>`;
}

export function mount(s, today) {
  const el = $('#tide'), f = forecast(s, today);
  let shown = f;
  const draw = () => tide(el, shown, s.pay.amount);
  const input = $('#afford input'), out = $('#verdict');
  $('#afford').onsubmit = e => e.preventDefault();
  input.oninput = () => {
    const price = parseMoney(input.value);
    if (!price || price < 0) { shown = f; draw(); out.innerHTML = html`<p class="muted">Type a price and watch the water level change above.</p>`; return; }
    const { verdict, after } = afford(s, today, price);
    shown = after; draw();
    const text = {
      yes: ['Yes.', `Your daily amount goes from ${money(Math.max(0, f.perDay))} to ${money(after.perDay)} until payday.`],
      dip: ['Only by using money you keep back.', `It would take ${money(-after.pool)} from your savings and cushion.`],
      no: ['Not before payday.', `You'd be ${money(-after.pool - after.floor)} short for your bills. Payday is ${day(f.payday)}.`],
    }[verdict];
    out.innerHTML = html`<p class="verdict ${verdict}"><strong>${text[0]}</strong> ${text[1]}</p><button data-act="buy" data-amount="${price}">Add it as spent</button>`;
  };
  const watch = new ResizeObserver(draw);
  watch.observe(el);
  return () => watch.disconnect();
}
