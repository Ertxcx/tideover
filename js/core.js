// Pure money logic. No DOM, no storage, no clock: "today" is always passed in.
// Money is a whole number of hundredths. Dates are 'YYYY-MM-DD' strings.

export const CATS = {
  groceries: ['Groceries', /grocer|supermarket|\bmart\b|market|aldi|lidl|tesco|walmart|lotus|indomaret|alfamart/],
  eating: ['Eating out', /cafe|coffee|restaurant|pizza|burger|lunch|dinner|kitchen|starbucks|mcdonald|kfc|bakery/],
  transport: ['Transport', /uber|grab|taxi|fuel|petrol|gas station|shell|parking|train|\bbus\b|metro|toll/],
  housing: ['Housing', /rent|mortgage|landlord/],
  utilities: ['Utilities', /electric|water|internet|phone|mobile|broadband|energy/],
  subscriptions: ['Subscriptions', /netflix|spotify|youtube|icloud|subscription|prime|disney/],
  health: ['Health', /pharmac|doctor|clinic|dental|dentist|gym|hospital|insurance/],
  shopping: ['Shopping', /amazon|shopee|lazada|tokopedia|ikea|cloth|uniqlo|store/],
  fun: ['Fun', /cinema|movie|game|steam|concert|\bbar\b|ticket/],
  family: ['Family and gifts', /gift|school|child|donation|charity/],
  other: ['Other', null],
  savings: ['Savings', null],
  income: ['Income', /salary|payroll|refund|interest paid/],
};
export const SPEND_CATS = Object.keys(CATS).filter(c => c !== 'income' && c !== 'savings');
export const catName = c => (CATS[c] || CATS.other)[0];
export const FREQS = { weekly: 'Every week', biweekly: 'Every 2 weeks', semimonthly: 'Twice a month', monthly: 'Every month', yearly: 'Every year' };

const sum = (list, f) => list.reduce((n, x) => n + f(x), 0);

// ---------- Dates ----------
const utc = d => new Date(d + 'T00:00:00Z');
const iso = d => d.toISOString().slice(0, 10);
const pad = n => String(n).padStart(2, '0');
export const isDate = d => typeof d === 'string' && /^\d{4}-\d\d-\d\d$/.test(d) && !isNaN(utc(d)) && iso(utc(d)) === d;
export const addDays = (d, n) => iso(new Date(utc(d).getTime() + n * 864e5));
export const daysBetween = (a, b) => Math.round((utc(b) - utc(a)) / 864e5);
export const dayOf = d => +d.slice(8);
export const monthOf = d => d.slice(0, 7);
export const addMonths = (month, n) => iso(new Date(Date.UTC(+month.slice(0, 4), +month.slice(5) - 1 + n, 1))).slice(0, 7);
export const daysInMonth = m => new Date(Date.UTC(+m.slice(0, 4), +m.slice(5), 0)).getUTCDate();
const onDay = (month, day) => `${month}-${pad(Math.min(day, daysInMonth(month)))}`;

/** Move a date one period. `day` is the intended day of the month, so the 31st survives February. */
export function shift(date, freq, day = dayOf(date), dir = 1) {
  if (freq === 'weekly') return addDays(date, 7 * dir);
  if (freq === 'biweekly') return addDays(date, 14 * dir);
  const m = monthOf(date);
  if (freq === 'yearly') return onDay(addMonths(m, 12 * dir), day);
  if (freq === 'semimonthly') {
    const first = day <= 15 ? day : Math.min(15, day - 15);
    const isFirst = dayOf(date) <= first;
    if (dir > 0) return isFirst ? onDay(m, first + 15) : onDay(addMonths(m, 1), first);
    return isFirst ? onDay(addMonths(m, -1), first + 15) : onDay(m, first);
  }
  return onDay(addMonths(m, dir), day);
}

// ---------- Money ----------
/** Reads "1,234.50", "1.234,50", "Rp 50.000", "(20.00)" and "-5". Returns hundredths, or null. */
export function parseMoney(text) {
  let t = String(text ?? '').trim();
  if (!/\d/.test(t)) return null;
  const negative = /^\(.*\)$/.test(t) || /[-\u2212]/.test(t);
  t = t.replace(/[^\d.,]/g, '').replace(/^[.,](?=\d{3})|[.,]+$/g, '');
  const cut = Math.max(t.lastIndexOf('.'), t.lastIndexOf(','));
  const decimals = cut >= 0 ? t.length - cut - 1 : 0;
  const whole = decimals === 1 || decimals === 2 ? t.slice(0, cut) : t;
  const frac = whole === t ? '' : t.slice(cut + 1);
  const n = +whole.replace(/\D/g, '') * 100 + +frac.padEnd(2, '0');
  return Number.isSafeInteger(n) && n <= 1e14 ? (negative ? -n : n) : null;
}

// ---------- Balance ----------
/** Entries dated before the starting balance are history: they show in reports but don't move it. */
export const balanceAt = (s, date) =>
  s.opening.amount + sum(s.tx, t => (t.date >= s.opening.date && t.date <= date ? t.amount : 0));
export const setBalance = (s, amount, today) => { s.opening.amount += amount - balanceAt(s, today); };

export const goalSaved = (s, g) => g.start - sum(s.tx, t => (t.goalId === g.id ? t.amount : 0));

export function nextPayday(pay, today) {
  let d = pay.next;
  while (d <= today) d = shift(d, pay.freq, pay.day);
  return d;
}

/** Every unpaid bill due before `until`. Overdue ones count as due today. */
export function dueBills(bills, today, until) {
  const out = [];
  for (const bill of bills) {
    for (let d = bill.next; d < until; d = shift(d, bill.freq, bill.day)) {
      out.push({ bill, date: d, on: d < today ? today : d, late: d < today, first: d === bill.next });
    }
  }
  return out.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
}

/** The heart of the app: what is left to spend before payday. `extra` is a purchase being considered. */
export function forecast(s, today, extra = 0) {
  const payday = nextPayday(s.pay, today);
  const start = shift(payday, s.pay.freq, s.pay.day, -1);
  const days = daysBetween(today, payday);
  const bills = dueBills(s.bills, today, payday);
  const billsTotal = sum(bills, b => b.bill.amount);
  const reserve = sum(s.goals, g => {
    const given = -sum(s.tx, t => (t.goalId === g.id && t.date >= start ? t.amount : 0));
    return Math.max(0, Math.min(g.perPay - given, g.target - goalSaved(s, g)));
  });
  const balance = balanceAt(s, today);
  const floor = s.cushion + reserve;
  const pool = balance - billsTotal - floor - extra;
  const spentToday = -sum(s.tx, t => (t.date === today && t.amount < 0 && !t.billId && !t.goalId ? t.amount : 0));
  const perDay = Math.floor((pool + spentToday) / days);

  const path = [];
  const from = start > s.opening.date ? start : s.opening.date;
  for (let d = from; d < today; d = addDays(d, 1)) path.push({ date: d, value: balanceAt(s, d), actual: true });
  path.push({ date: today, value: balance - extra, actual: true });
  for (let i = 1; i <= days; i++) {
    const date = addDays(today, i);
    const paid = sum(bills, b => (b.on <= date ? b.bill.amount : 0));
    path.push({ date, value: Math.round(balance - extra - paid - Math.max(0, pool) * i / days), actual: false });
  }
  return {
    payday, start, days, bills, billsTotal, reserve, floor, balance, pool, spentToday, perDay, path,
    left: perDay - spentToday,
    tomorrow: days > 1 ? Math.floor(pool / (days - 1)) : 0,
    payPending: s.pay.next <= today,
  };
}

/** Answers "can I afford it?": yes, only by using money kept back, or no. */
export function afford(s, today, amount) {
  const before = forecast(s, today), after = forecast(s, today, amount);
  const verdict = after.pool >= 0 ? 'yes' : after.pool + after.floor >= 0 ? 'dip' : 'no';
  return { verdict, before, after };
}

// ---------- Budgets and reports ----------
const isSpending = t => t.amount < 0 && t.cat !== 'savings';

export function spentByCat(s, month) {
  const out = {};
  for (const t of s.tx) if (isSpending(t) && monthOf(t.date) === month) out[t.cat] = (out[t.cat] || 0) - t.amount;
  return out;
}

export function monthTotals(s, month) {
  let income = 0, spent = 0;
  for (const t of s.tx) if (monthOf(t.date) === month) {
    if (t.amount > 0) income += t.amount; else if (isSpending(t)) spent -= t.amount;
  }
  return { month, income, spent };
}

/** Average of the last three full months that have any spending. */
export function suggestBudgets(s, today) {
  const months = [1, 2, 3].map(n => spentByCat(s, addMonths(monthOf(today), -n))).filter(m => Object.keys(m).length);
  const out = {};
  for (const c of SPEND_CATS) {
    const avg = sum(months, m => m[c] || 0) / (months.length || 1);
    if (avg > 0) out[c] = Math.ceil(avg / 500) * 500;
  }
  return out;
}

const noteKey = n => n.toLowerCase().replace(/[^\p{L} ]/gu, '').replace(/\s+/g, ' ').trim();

/** Monthly charges that look like bills but aren't on the bill list. */
export function findHiddenBills(s, today) {
  const known = new Set(s.bills.map(b => noteKey(b.name)));
  const groups = {};
  for (const t of s.tx) {
    const k = noteKey(t.note);
    if (k && isSpending(t) && !t.billId && !known.has(k)) (groups[k] ||= []).push(t);
  }
  return Object.values(groups).flatMap(list => {
    list.sort((a, b) => (a.date < b.date ? -1 : 1));
    const last = list.at(-1), amounts = list.map(t => -t.amount).sort((a, b) => a - b);
    const mid = amounts[amounts.length >> 1];
    const monthly = list.slice(1).every((t, i) => { const g = daysBetween(list[i].date, t.date); return g >= 25 && g <= 35; });
    const steady = amounts.every(a => Math.abs(a - mid) <= mid * 0.15);
    if (list.length < 3 || !monthly || !steady || daysBetween(last.date, today) > 40) return [];
    const day = dayOf(last.date);
    let next = shift(last.date, 'monthly', day);
    while (next <= today) next = shift(next, 'monthly', day);
    return [{ name: last.note, amount: -last.amount, cat: last.cat, next }];
  });
}

// ---------- Debts ----------
/** Pays minimums, then sends everything spare to one debt at a time. Null if it never clears. */
export function payoff(debts, extra, strategy) {
  const list = debts.filter(d => d.balance > 0).map(d => ({ ...d }));
  const monthly = sum(list, d => d.min) + extra;
  const rank = strategy === 'avalanche' ? (a, b) => b.apr - a.apr || a.balance - b.balance : (a, b) => a.balance - b.balance || b.apr - a.apr;
  list.sort(rank);
  let interest = 0, months = 0;
  const order = [];
  while (list.some(d => d.balance > 0)) {
    if (++months > 600) return null;
    let cash = monthly;
    for (const d of list) if (d.balance > 0) {
      const i = Math.round(d.balance * d.apr / 1200);
      d.balance += i; interest += i;
    }
    for (const d of list) { const p = Math.min(d.min, d.balance, cash); d.balance -= p; cash -= p; }
    for (const d of list) {
      const p = Math.min(cash, d.balance); d.balance -= p; cash -= p;
      if (d.balance === 0 && !d.done) { d.done = true; order.push({ name: d.name, months }); }
    }
  }
  return { months, interest, order, monthly };
}

// ---------- Categories and CSV ----------
/** Prefers what you chose last time for the same description, then keywords. */
export function guessCat(note, tx = []) {
  const k = noteKey(note);
  if (!k) return 'other';
  const past = tx.findLast(t => noteKey(t.note) === k && t.cat !== 'income' && t.cat !== 'savings');
  if (past) return past.cat;
  return SPEND_CATS.find(c => CATS[c][1]?.test(note.toLowerCase())) || 'other';
}

export function parseCSV(text) {
  text = text.replace(/^\uFEFF/, '');
  const head = text.slice(0, text.search(/[\r\n]|$/));
  const sep = [',', ';', '\t'].reduce((a, b) => (head.split(b).length > head.split(a).length ? b : a));
  const rows = [[]];
  let cell = '', quoted = false;
  const endCell = () => { rows.at(-1).push(cell.trim()); cell = ''; };
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c !== '"') cell += c;
      else if (text[i + 1] === '"') { cell += '"'; i++; } else quoted = false;
    } else if (c === '"') quoted = true;
    else if (c === sep) endCell();
    else if (c === '\n') { endCell(); rows.push([]); }
    else if (c !== '\r') cell += c;
  }
  endCell();
  return rows.filter(r => r.some(Boolean));
}

export function guessColumns(header) {
  const find = re => header.findIndex(h => re.test(h.toLowerCase()));
  return {
    date: find(/date|tanggal|tarikh/), note: find(/desc|note|memo|payee|merchant|details|narrative|name/),
    amount: find(/amount|value|jumlah/), debit: find(/debit|withdraw|money out|paid out/), credit: find(/credit|deposit|money in|paid in/),
  };
}

export function parseDate(text, order = 'dmy') {
  const p = String(text).trim().split(/[ T]/)[0].split(/[-/.]/);
  if (p.length !== 3) return null;
  let y, m, d;
  if (p[0].length === 4) [y, m, d] = p;
  else if (order === 'mdy') [m, d, y] = p;
  else [d, m, y] = p;
  if (y.length === 2) y = '20' + y;
  const out = `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
  return isDate(out) ? out : null;
}

/** Turns mapped rows into entries. Counts what it could not read and what is already there. */
export function readRows(rows, cols, order, existing, today) {
  const key = t => `${t.date}|${t.amount}|${noteKey(t.note)}`;
  const seen = {};
  for (const t of existing) seen[key(t)] = (seen[key(t)] || 0) + 1;
  const items = [];
  let unread = 0, duplicates = 0;
  for (const r of rows) {
    const date = parseDate(r[cols.date] ?? '', order);
    let amount = cols.amount >= 0 ? parseMoney(r[cols.amount]) : null;
    if (amount === null) {
      const out = parseMoney(r[cols.debit]), inn = parseMoney(r[cols.credit]);
      if (out || inn) amount = Math.abs(inn || 0) - Math.abs(out || 0);
    }
    if (!date || !amount || date > today) { unread++; continue; }
    const t = { date, amount, note: (r[cols.note] || '').slice(0, 80) };
    if (seen[key(t)]) { seen[key(t)]--; duplicates++; continue; }
    items.push({ ...t, cat: amount > 0 ? 'income' : guessCat(t.note, existing) });
  }
  return { items, unread, duplicates };
}

export function toCSV(tx) {
  // A leading = + - @ would run as a formula in a spreadsheet, so text gets a quote in front.
  const text = v => `"${(/^[=+\-@\t]/.test(v) ? "'" + v : v).replace(/"/g, '""')}"`;
  return ['Date,Description,Category,Amount', ...tx.map(t => [t.date, text(t.note), text(catName(t.cat)), (t.amount / 100).toFixed(2)].join(','))].join('\n');
}

// ---------- Saved data ----------
export const emptyState = () => ({
  v: 1, ready: false, sample: false, currency: 'USD', theme: 'auto', cushion: 0, opening: { amount: 0, date: '2000-01-01' },
  pay: { amount: 0, freq: 'monthly', next: '2000-01-01', day: 1 }, tx: [], bills: [], budgets: {}, goals: [], debts: [], extra: 0,
});

/** Rebuilds a state from untrusted JSON, keeping only valid fields. Throws if it isn't a Tideover file. */
export function sanitize(x) {
  if (!x || x.v !== 1 || !Array.isArray(x.tx) || !isDate(x.opening?.date) || !isDate(x.pay?.next)) throw new Error('Not a Tideover backup');
  const int = v => (Number.isSafeInteger(v) ? v : 0), pos = v => Math.max(0, int(v));
  const str = (v, n = 80) => String(v ?? '').slice(0, n);
  const id = v => (/^[\w-]{1,40}$/.test(v) ? v : crypto.randomUUID());
  const day = (v, d) => (Number.isInteger(v) && v >= 1 && v <= 31 ? v : dayOf(d));
  const cat = v => (Object.hasOwn(CATS, v) ? v : 'other');
  const freq = v => (Object.hasOwn(FREQS, v) ? v : 'monthly');
  const list = v => (Array.isArray(v) ? v.filter(i => i && typeof i === 'object') : []);
  const s = emptyState();
  return {
    ...s, ready: !!x.ready, sample: !!x.sample,
    currency: /^[A-Z]{3}$/.test(x.currency) ? x.currency : 'USD',
    theme: ['auto', 'light', 'dark'].includes(x.theme) ? x.theme : 'auto',
    cushion: pos(x.cushion), extra: pos(x.extra),
    opening: { amount: int(x.opening.amount), date: x.opening.date },
    pay: { amount: pos(x.pay.amount), freq: freq(x.pay.freq), next: x.pay.next, day: day(x.pay.day, x.pay.next) },
    tx: list(x.tx).filter(t => isDate(t.date) && int(t.amount)).map(t => ({
      id: id(t.id), date: t.date, amount: t.amount, note: str(t.note), cat: cat(t.cat),
      ...(t.billId && { billId: id(t.billId) }), ...(t.goalId && { goalId: id(t.goalId) }),
    })),
    bills: list(x.bills).filter(b => isDate(b.next)).map(b => ({ id: id(b.id), name: str(b.name), amount: pos(b.amount), freq: freq(b.freq), next: b.next, day: day(b.day, b.next), cat: cat(b.cat) })),
    budgets: Object.fromEntries(SPEND_CATS.filter(c => pos(x.budgets?.[c])).map(c => [c, x.budgets[c]])),
    goals: list(x.goals).map(g => ({ id: id(g.id), name: str(g.name), target: pos(g.target), start: pos(g.start), perPay: pos(g.perPay) })),
    debts: list(x.debts).map(d => ({ id: id(d.id), name: str(d.name), balance: pos(d.balance), apr: Math.min(200, Math.max(0, +d.apr || 0)), min: pos(d.min) })),
  };
}

/** A believable household, built around today's date. */
export function sampleState(today, currency = 'USD') {
  let n = 0;
  const id = () => 's' + ++n;
  const s = { ...emptyState(), ready: true, sample: true, currency, cushion: 15000 };
  const next = addDays(today, 11), pay = { amount: 285000, freq: 'monthly', next, day: dayOf(next) };
  const start = shift(next, 'monthly', pay.day, -1);
  const bill = (name, amount, inDays, cat) => { const d = addDays(today, inDays); return { id: id(), name, amount, freq: 'monthly', next: d, day: dayOf(d), cat }; };
  s.pay = pay;
  s.bills = [bill('Phone plan', 3500, 2, 'utilities'), bill('Electricity', 7800, 5, 'utilities'), bill('Spotify', 1199, 8, 'subscriptions'), bill('Rent', 98000, 13, 'housing')];
  s.goals = [{ id: id(), name: 'Emergency fund', target: 300000, start: 85000, perPay: 20000 }, { id: id(), name: 'Trip home', target: 120000, start: 42000, perPay: 10000 }];
  s.debts = [{ id: id(), name: 'Credit card', balance: 184000, apr: 22.9, min: 5500 }, { id: id(), name: 'Laptop loan', balance: 62000, apr: 9.5, min: 4000 }];
  s.extra = 8000;
  s.budgets = { groceries: 36000, eating: 16000, transport: 12000, shopping: 12000, fun: 8000 };
  const add = (date, amount, note, cat, more) => { if (date <= today) s.tx.push({ id: id(), date, amount, note, cat, ...more }); };
  const spend = [['Corner market', 'groceries', 3400, 4], ['Lunch', 'eating', 1250, 3], ['Train top-up', 'transport', 2000, 6], ['Pharmacy', 'health', 1480, 17], ['Cinema', 'fun', 2200, 13], ['Household store', 'shopping', 3900, 10]];
  const first = shift(shift(shift(shift(start, 'monthly', pay.day, -1), 'monthly', pay.day, -1), 'monthly', pay.day, -1), 'monthly', pay.day, -1);
  s.opening = { amount: 64000, date: first };
  for (let d = first; d <= today; d = shift(d, 'monthly', pay.day)) {
    add(d, pay.amount, 'Salary', 'income');
    add(addDays(d, 3), -2900, 'City Gym', 'health');
    for (const g of s.goals) add(addDays(d, 1), -g.perPay, g.name, 'savings', { goalId: g.id });
  }
  for (const b of s.bills) for (let d = shift(b.next, 'monthly', b.day, -1); d >= first; d = shift(d, 'monthly', b.day, -1)) add(d, -b.amount, b.name, b.cat, { billId: b.id });
  for (let d = first, i = 0; d < today; d = addDays(d, 1), i++) {
    for (const [note, cat, base, every] of spend) if (i % every === every - 2) add(d, -Math.round(base * (0.7 + ((i * 37) % 60) / 100)), note, cat);
  }
  add(today, -480, 'Coffee', 'eating');
  s.tx.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  setBalance(s, 81240, today);
  return s;
}
