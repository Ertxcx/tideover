// Every form that opens over the page. open() reads the form, checks money fields, then calls save().
import { $, html, field, moneyInput, options, catOptions, toast, money, plain, fullDay } from './ui.js';
import { get, update, today } from './store.js';
import * as core from './core.js';

const box = $('#dialog');
export const newId = () => crypto.randomUUID();

function open({ title, body, action = 'Save', danger, save, remove, setup }) {
  box.innerHTML = html`<form method="dialog" novalidate>
    <h2 id="dialog-title">${title}</h2>${body}
    <p class="error" role="alert"></p>
    <footer>${remove && html`<button type="button" class="quiet" data-remove>Delete</button>`}<span></span>
      <button type="button" class="quiet" data-close>Cancel</button><button class="main ${danger && 'danger'}">${action}</button></footer></form>`;
  const form = $('form', box);
  form.onsubmit = e => {
    e.preventDefault();
    const values = readForm(form);
    if (values.error) { $('.error', form).textContent = values.error; values.el.focus(); return; }
    const problem = save(values);
    if (problem) { $('.error', form).textContent = problem; return; }
    box.close();
  };
  $('[data-close]', form).onclick = () => box.close();
  if (remove) $('[data-remove]', form).onclick = () => { remove(); box.close(); };
  setup?.(form);
  if (!box.open) box.showModal();
}
box.addEventListener('click', e => { if (e.target === box) box.close(); });

/** Money fields become hundredths. Returns { error, el } for the first field that can't be used. */
export function readForm(form) {
  const v = {};
  for (const el of form.elements) {
    if (!el.name || (el.type === 'radio' && !el.checked)) continue;
    const label = el.closest('.field')?.querySelector('span')?.textContent || 'This field';
    if (el.required && !el.value.trim()) return { error: `${label} is empty. Fill it in to continue.`, el };
    if ('money' in el.dataset) {
      const n = el.value.trim() ? core.parseMoney(el.value) : 0;
      if (n === null || (n < 0 && !('negative' in el.dataset))) return { error: `${label} needs to be a number, like 25 or 12.50.`, el };
      if (el.required && n === 0 && !('zero' in el.dataset)) return { error: `${label} needs to be more than zero.`, el };
      v[el.name] = n;
    } else if (el.type === 'date' && !core.isDate(el.value)) return { error: `${label} needs a date.`, el };
    else v[el.name] = el.value.trim();
  }
  return v;
}

const drop = (list, id) => update(s => { s[list] = s[list].filter(x => x.id !== id); });
const put = (list, item) => update(s => {
  const i = s[list].findIndex(x => x.id === item.id);
  if (i < 0) s[list].push(item); else s[list][i] = { ...s[list][i], ...item };
});

export function entry(t, preset = {}) {
  const s = get(), cur = t || { date: today(), cat: 'other', note: '', amount: 0, ...preset };
  const linked = cur.billId || cur.goalId;
  let picked = !!(t || preset.cat);
  open({
    title: t ? 'Edit entry' : 'Add entry', action: t ? 'Save changes' : 'Add entry',
    body: html`
      ${!linked && html`<fieldset class="switch"><legend class="sr">Type</legend>
        <label><input type="radio" name="kind" value="out" ${cur.amount <= 0 && 'checked'}>Spent</label>
        <label><input type="radio" name="kind" value="in" ${cur.amount > 0 && 'checked'}>Received</label></fieldset>`}
      ${field('Amount', moneyInput('amount', Math.abs(cur.amount), { focus: true }))}
      ${field('Description', html`<input name="note" maxlength="80" value="${cur.note}" list="notes" autocomplete="off">`)}
      <datalist id="notes">${[...new Set(s.tx.slice(-200).map(x => x.note))].slice(-40).map(n => html`<option value="${n}">`)}</datalist>
      ${!linked && html`<div data-cat>${field('Category', html`<select name="cat">${catOptions(cur.cat === 'income' ? 'other' : cur.cat)}</select>`)}</div>`}
      ${field('Date', html`<input type="date" name="date" value="${cur.date}" max="${today()}" required>`, s.opening.date > cur.date && 'This is before your starting balance, so it only shows in reports.')}`,
    setup(form) {
      if (linked) return;
      const sync = () => { $('[data-cat]', form).hidden = form.elements.kind.value === 'in'; };
      form.onchange = e => { if (e.target.name === 'cat') picked = true; sync(); };
      form.elements.note.oninput = e => { if (!picked) form.elements.cat.value = core.guessCat(e.target.value, s.tx); };
      sync();
    },
    save(v) {
      if (v.date > today()) return 'That date is in the future. Add upcoming costs as bills in Plan.';
      const income = linked ? cur.amount > 0 : v.kind === 'in';
      const cat = linked ? cur.cat : income ? 'income' : v.cat;
      put('tx', { id: cur.id || newId(), date: v.date, amount: income ? v.amount : -v.amount, note: v.note || core.catName(cat), cat });
      toast(t ? 'Changes saved' : 'Entry added', true);
    },
    remove: t && (() => { drop('tx', t.id); toast('Entry deleted', true); }),
  });
}

export function bill(b, preset) {
  const cur = b || { name: '', amount: 0, freq: 'monthly', next: today(), cat: 'utilities', ...preset };
  open({
    title: b ? 'Edit bill' : 'Add bill', action: b ? 'Save changes' : 'Add bill',
    body: html`${field('Name', html`<input name="name" maxlength="80" required value="${cur.name}" autofocus>`)}
      ${field('Amount', moneyInput('amount', cur.amount))}
      <div class="two">${field('Repeats', html`<select name="freq">${options(Object.entries(core.FREQS), cur.freq)}</select>`)}
      ${field('Next due', html`<input type="date" name="next" required value="${cur.next}">`)}</div>
      ${field('Category', html`<select name="cat">${catOptions(cur.cat)}</select>`)}`,
    save(v) {
      const day = b && v.next === b.next ? b.day : core.dayOf(v.next);
      put('bills', { ...v, id: cur.id || newId(), day });
      toast(b ? 'Changes saved' : 'Bill added', true);
    },
    remove: b && (() => { drop('bills', b.id); toast('Bill deleted', true); }),
  });
}

export function budgets() {
  const s = get(), hints = core.suggestBudgets(s, today());
  open({
    title: 'Monthly budgets', action: 'Save budgets',
    body: html`<p>Leave a category empty if you don't want to limit it.</p>
      <div class="grid2">${core.SPEND_CATS.map(c => field(core.catName(c), moneyInput(c, s.budgets[c], { required: false }), hints[c] && `You usually spend about ${money(hints[c], { round: true })}`))}</div>
      ${Object.keys(hints).length > 0 && html`<button type="button" class="link" data-fill>Fill empty ones with what I usually spend</button>`}`,
    setup(form) {
      const b = $('[data-fill]', form);
      if (b) b.onclick = () => { for (const c in hints) form.elements[c].value ||= plain(hints[c]); };
    },
    save(v) { update(st => { st.budgets = Object.fromEntries(Object.entries(v).filter(([, n]) => n)); }); toast('Budgets saved', true); },
  });
}

export function goal(g) {
  const s = get(), cur = g || { name: '', target: 0, start: 0, perPay: 0 };
  const added = g ? core.goalSaved(s, g) - g.start : 0;
  open({
    title: g ? 'Edit goal' : 'Add goal', action: g ? 'Save changes' : 'Add goal',
    body: html`${field('What are you saving for?', html`<input name="name" maxlength="80" required value="${cur.name}" autofocus>`)}
      ${field('Target', moneyInput('target', cur.target))}
      ${field('Already saved', moneyInput('saved', cur.start + added, { required: false }), 'Money you hold outside the balance Tideover tracks.')}
      ${field('Set aside each payday', moneyInput('perPay', cur.perPay, { required: false }), 'Kept out of your daily amount until you move it.')}`,
    save(v) {
      put('goals', { id: cur.id || newId(), name: v.name, target: v.target, start: Math.max(0, v.saved - added), perPay: v.perPay });
      toast(g ? 'Changes saved' : 'Goal added', true);
    },
    remove: g && (() => {
      update(st => { st.goals = st.goals.filter(x => x.id !== g.id); for (const t of st.tx) if (t.goalId === g.id) delete t.goalId; });
      toast('Goal deleted', true);
    }),
  });
}

export function contribute(g) {
  const left = Math.max(0, g.target - core.goalSaved(get(), g));
  open({
    title: `Add to ${g.name}`, action: 'Add to goal',
    body: field('Amount', moneyInput('amount', Math.min(g.perPay, left), { focus: true }), 'This leaves your balance and counts as saved, not spent.'),
    save(v) {
      put('tx', { id: newId(), date: today(), amount: -v.amount, note: g.name, cat: 'savings', goalId: g.id });
      toast(`${money(v.amount)} added to ${g.name}`, true);
    },
  });
}

export function debt(d) {
  const cur = d || { name: '', balance: 0, apr: 0, min: 0 };
  open({
    title: d ? 'Edit debt' : 'Add debt', action: d ? 'Save changes' : 'Add debt',
    body: html`${field('Name', html`<input name="name" maxlength="80" required value="${cur.name}" autofocus>`)}
      ${field('Amount owed', moneyInput('balance', cur.balance))}
      <div class="two">${field('Interest per year, %', html`<input name="apr" inputmode="decimal" value="${cur.apr || ''}" placeholder="0">`)}
      ${field('Minimum per month', moneyInput('min', cur.min))}</div>`,
    save(v) {
      const apr = +(v.apr || '0').replace(',', '.');
      if (!(apr >= 0 && apr <= 200)) return 'Interest needs to be between 0 and 200.';
      put('debts', { ...v, apr, id: cur.id || newId() });
      toast(d ? 'Changes saved' : 'Debt added', true);
    },
    remove: d && (() => { drop('debts', d.id); toast('Debt deleted', true); }),
  });
}

export function balance() {
  open({
    title: 'Correct my balance', action: 'Save balance',
    body: field('Balance right now', html`<input name="amount" data-money data-zero data-negative inputmode="decimal" required autofocus autocomplete="off" value="${plain(core.balanceAt(get(), today())) || 0}">`, 'Copy it from your bank app. Your entries stay as they are.'),
    save(v) { update(s => core.setBalance(s, v.amount, today())); toast('Balance corrected', true); },
  });
}

export function confirm(title, text, action, run) {
  open({ title, action, danger: true, body: html`<p>${text}</p>`, save: () => { run(); } });
}

export function importCSV(rows) {
  const header = rows[0], cols = core.guessColumns(header), body = rows.slice(1), s = get();
  const pick = (name, label, none) => field(label, html`<select name="${name}">${options([...(none ? [['-1', 'None']] : []), ...header.map((h, i) => [String(i), h || `Column ${i + 1}`])], String(cols[name]))}</select>`);
  // 13 or more in the first position can only be a day; in the second, only a month-first date.
  const second = body.some(r => +String(r[cols.date] ?? '').split(/[-/.]/)[1] > 12);
  let result;
  open({
    title: 'Import from your bank', action: 'Import entries',
    body: html`<p>Check that the columns match. Nothing leaves this device.</p>
      <div class="grid2">${pick('date', 'Date')}${pick('note', 'Description')}
      ${field('Date order', html`<select name="order">${options([['dmy', 'Day, month, year'], ['mdy', 'Month, day, year']], second ? 'mdy' : 'dmy')}</select>`)}
      ${pick('amount', 'Amount', true)}${pick('debit', 'Money out', true)}${pick('credit', 'Money in', true)}</div>
      <div class="preview" aria-live="polite"></div>
      ${field('Account balance now', html`<input name="now" data-money data-zero data-negative inputmode="decimal" autocomplete="off">`, 'Optional. Without it, imported entries dated after your starting balance will change your balance.')}`,
    setup(form) {
      const run = () => {
        const f = form.elements;
        result = core.readRows(body, Object.fromEntries(['date', 'note', 'amount', 'debit', 'credit'].map(k => [k, +f[k].value])), f.order.value, s.tx, today());
        $('.preview', form).innerHTML = html`<p><strong>${result.items.length} ready to import.</strong>${result.duplicates > 0 && ` ${result.duplicates} already here.`}${result.unread > 0 && ` ${result.unread} can't be read and will be skipped.`}</p>
          <ul>${result.items.slice(0, 4).map(t => html`<li><span>${fullDay(t.date)}</span><span>${t.note}</span><span>${money(t.amount, { sign: true })}</span></li>`)}</ul>`;
      };
      form.onchange = run; run();
    },
    save(v) {
      if (!result.items.length) return 'There is nothing to import. Check the date and amount columns.';
      const given = $('[name=now]', box).value.trim();
      update(st => {
        st.tx.push(...result.items.map(t => ({ ...t, id: newId() })));
        st.tx.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
        if (given) core.setBalance(st, v.now, today());
      });
      toast(`${result.items.length} entries imported`, true);
    },
  });
}
