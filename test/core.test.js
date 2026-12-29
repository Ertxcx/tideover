import test from 'node:test';
import assert from 'node:assert/strict';
import * as c from '../js/core.js';

const T = '2026-03-10';
const base = (over = {}) => ({
  ...c.emptyState(), ready: true, opening: { amount: 100000, date: '2026-03-01' },
  pay: { amount: 200000, freq: 'monthly', next: '2026-03-20', day: 20 }, ...over,
});
const bill = (over = {}) => ({ id: 'b1', name: 'Rent', amount: 30000, freq: 'monthly', next: '2026-03-15', day: 15, cat: 'housing', ...over });

test('parseMoney reads common formats', () => {
  for (const [text, want] of [['1,234.50', 123450], ['1.234,50', 123450], ['Rp 50.000', 5000000], ['12.5', 1250], ['7', 700], ['(20.00)', -2000], ['-5', -500], ['1,234,567', 123456700], ['0.99', 99], ['.5', 50], ['', null], ['abc', null]])
    assert.equal(c.parseMoney(text), want, text);
});

test('shift keeps month-end days', () => {
  assert.equal(c.shift('2026-01-31', 'monthly', 31), '2026-02-28');
  assert.equal(c.shift('2026-02-28', 'monthly', 31), '2026-03-31');
  assert.equal(c.shift('2024-02-29', 'yearly', 29), '2025-02-28');
  assert.equal(c.shift('2026-03-20', 'monthly', 20, -1), '2026-02-20');
});

test('twice-a-month pay goes there and back', () => {
  for (const day of [1, 10, 15, 16, 30, 31]) {
    let d = c.shift(c.shift('2026-01-' + String(day).padStart(2, '0'), 'semimonthly', day), 'semimonthly', day);
    for (let i = 0; i < 30; i++) {
      const n = c.shift(d, 'semimonthly', day);
      assert.ok(n > d, `${d} to ${n}`);
      assert.equal(c.shift(n, 'semimonthly', day, -1), d, `day ${day}, ${n}`);
      d = n;
    }
  }
});

test('forecast subtracts bills, cushion and savings, then splits by day', () => {
  const s = base({ cushion: 10000, bills: [bill()], goals: [{ id: 'g', name: 'Trip', target: 50000, start: 0, perPay: 10000 }] });
  const f = c.forecast(s, T);
  assert.equal(f.days, 10);
  assert.equal(f.pool, 50000);
  assert.equal(f.left, 5000);
  assert.equal(f.path.at(-1).value, f.floor);
});

test("today's spending lowers what is left today, not the daily amount", () => {
  const s = base({ tx: [{ id: 'a', date: T, amount: -2000, note: '', cat: 'other' }] });
  const f = c.forecast(s, T);
  assert.equal(f.perDay, 10000);
  assert.equal(f.left, 8000);
});

test('paying a bill or saving toward a goal does not change what is left', () => {
  const s = base({ bills: [bill()], goals: [{ id: 'g', name: 'Trip', target: 50000, start: 0, perPay: 10000 }] });
  const before = c.forecast(s, T).left;
  s.tx.push({ id: 'a', date: T, amount: -30000, note: 'Rent', cat: 'housing', billId: 'b1' });
  s.bills[0].next = c.shift(s.bills[0].next, 'monthly', 15);
  s.tx.push({ id: 'b', date: T, amount: -10000, note: 'Trip', cat: 'savings', goalId: 'g' });
  assert.equal(c.forecast(s, T).left, before);
  assert.equal(c.goalSaved(s, s.goals[0]), 10000);
});

test('late, repeating and payday bills are counted correctly', () => {
  const list = c.dueBills([bill({ next: '2026-03-08' }), bill({ freq: 'weekly', next: '2026-03-11' }), bill({ next: '2026-03-20' })], T, '2026-03-20');
  assert.deepEqual(list.map(b => [b.date, b.on, b.late]), [['2026-03-08', T, true], ['2026-03-11', '2026-03-11', false], ['2026-03-18', '2026-03-18', false]]);
});

test('an unconfirmed payday looks to the next one and adds no money', () => {
  const f = c.forecast(base(), '2026-03-21');
  assert.equal(f.payday, '2026-04-20');
  assert.equal(f.payPending, true);
  assert.equal(f.balance, 100000);
});

test('afford gives three answers', () => {
  const s = base({ cushion: 20000 });
  assert.deepEqual([50000, 90000, 110000].map(a => c.afford(s, T, a).verdict), ['yes', 'dip', 'no']);
});

test('older entries do not move the balance; setBalance keeps history', () => {
  const s = base({ tx: [{ id: 'a', date: '2026-02-01', amount: -5000, note: '', cat: 'other' }, { id: 'b', date: '2026-03-05', amount: -5000, note: '', cat: 'other' }] });
  assert.equal(c.balanceAt(s, T), 95000);
  c.setBalance(s, 70000, T);
  assert.equal(c.balanceAt(s, T), 70000);
});

test('payoff: avalanche costs no more interest, and hopeless debts return null', () => {
  const debts = [{ name: 'A', balance: 100000, apr: 5, min: 3000 }, { name: 'B', balance: 200000, apr: 25, min: 6000 }];
  const a = c.payoff(debts, 5000, 'avalanche'), s = c.payoff(debts, 5000, 'snowball');
  assert.ok(a.interest <= s.interest);
  assert.equal(s.order[0].name, 'A');
  assert.equal(c.payoff([{ name: 'X', balance: 100000, apr: 60, min: 1000 }], 0, 'snowball'), null);
  assert.equal(c.payoff([{ name: 'Z', balance: 12000, apr: 0, min: 1000 }], 0, 'snowball').months, 12);
});

test('CSV import handles quotes, semicolons, split columns and duplicates', () => {
  const rows = c.parseCSV('Date;Description;Debit;Credit\r\n05/03/2026;"Cafe; ""Blue""";4,50;\r\n06/03/2026;Salary;;1.000,00\r\nbad;x;1;\r\n');
  const cols = c.guessColumns(rows[0]);
  const r = c.readRows(rows.slice(1), cols, 'dmy', [], T);
  assert.deepEqual(r.items.map(t => [t.date, t.amount, t.cat]), [['2026-03-05', -450, 'eating'], ['2026-03-06', 100000, 'income']]);
  assert.equal(r.items[0].note, 'Cafe; "Blue"');
  assert.equal(r.unread, 1);
  assert.equal(c.readRows(rows.slice(1), cols, 'dmy', r.items, T).duplicates, 2);
});

test('CSV export defuses formulas', () => {
  assert.match(c.toCSV([{ date: T, amount: -100, note: '=HYPERLINK("x")', cat: 'other' }]), /"'=HYPERLINK\(""x""\)"/);
});

test('sample data is usable and has a hidden bill to find', () => {
  for (const day of ['2026-03-10', '2026-12-29', '2027-01-31', '2028-02-29']) {
    const s = c.sampleState(day);
    assert.ok(c.forecast(s, day).left > 0, day);
    assert.deepEqual(c.findHiddenBills(s, day).map(b => b.name), ['City Gym'], day);
    assert.deepEqual(c.sanitize(JSON.parse(JSON.stringify(s))), s);
  }
});

test('sanitize rejects other files and cleans hostile ones', () => {
  assert.throws(() => c.sanitize({ hello: 1 }));
  const s = c.sanitize({ ...base(), currency: '<b>', tx: [{ id: '"><img>', date: T, amount: 5, cat: '__proto__', note: 'ok' }, { date: 'nope', amount: 1 }] });
  assert.equal(s.currency, 'USD');
  assert.equal(s.tx.length, 1);
  assert.equal(s.tx[0].cat, 'other');
  assert.match(s.tx[0].id, /^[\w-]+$/);
});
