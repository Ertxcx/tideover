// Routing and actions. Each view returns HTML; mount() adds live behaviour and may return a cleanup.
import { $, html, toast, download } from './ui.js';
import * as store from './store.js';
import * as core from './core.js';
import * as dialogs from './dialogs.js';
import * as today from './views/today.js';
import * as activity from './views/activity.js';
import * as plan from './views/plan.js';
import * as goals from './views/goals.js';
import * as insights from './views/insights.js';
import * as settings from './views/settings.js';
import * as start from './views/start.js';

const PAGES = { today: ['Today', today], activity: ['Activity', activity], plan: ['Plan', plan], goals: ['Goals', goals], insights: ['Insights', insights], settings: ['Settings', settings] };
let cleanup, drawnOn;
const page = () => (Object.hasOwn(PAGES, location.hash.slice(1)) ? location.hash.slice(1) : 'today');

function render() {
  const s = store.get(), t = store.today(), main = $('#main');
  drawnOn = t;
  document.documentElement.dataset.theme = s.theme;
  cleanup?.(); cleanup = null;
  document.body.classList.toggle('ready', s.ready);
  if (!s.ready) {
    document.title = 'Tideover';
    $('#header').innerHTML = html`<a class="brand" href="#today">Tideover</a>`;
    main.innerHTML = start.view();
    $('#start').onsubmit = begin;
    return;
  }
  const id = page(), link = k => html`<a href="#${k}" ${k === id && html`aria-current="page"`}>${PAGES[k][0]}</a>`;
  document.title = `${PAGES[id][0]}, Tideover`;
  $('#header').innerHTML = html`<a class="brand" href="#today">Tideover</a><nav aria-label="Main">${['today', 'activity', 'plan', 'goals', 'insights'].map(link)}</nav>
    <span class="tools">${link('settings')}<button class="main" data-act="add">Add entry</button></span>`;
  main.className = id;
  main.innerHTML = PAGES[id][1].view(s, t);
  cleanup = PAGES[id][1].mount?.(s, t, render);
}

function begin(e) {
  e.preventDefault();
  const form = e.target, v = dialogs.readForm(form), t = store.today();
  const problem = v.error || (v.next <= t && 'Next payday needs to be after today.');
  if (problem) { $('.error', form).textContent = problem; (v.el || form.elements.next).focus(); return; }
  store.replace({ ...core.emptyState(), ready: true, currency: v.currency, cushion: v.cushion, opening: { amount: v.balance, date: t }, pay: { amount: v.pay, freq: v.freq, next: v.next, day: core.dayOf(v.next) } });
  location.hash = 'plan';
  toast('You\'re set up. Add your bills next so they\'re held back.');
}

function pickFile(accept, use) {
  const input = Object.assign(document.createElement('input'), { type: 'file', accept });
  input.onchange = async () => { if (input.files[0]) use(await input.files[0].text()); };
  input.click();
}

const nextPay = s => { s.pay.next = core.shift(s.pay.next, s.pay.freq, s.pay.day); };
const find = (list, id) => store.get()[list].find(x => x.id === id);
const actions = {
  add: () => dialogs.entry(),
  buy: d => dialogs.entry(null, { amount: -d.amount }),
  'edit-tx': d => dialogs.entry(find('tx', d.id)),
  'add-bill': () => dialogs.bill(),
  'edit-bill': d => dialogs.bill(find('bills', d.id)),
  'hidden-bill': d => dialogs.bill(null, core.findHiddenBills(store.get(), store.today())[d.id]),
  'pay-bill': d => {
    const b = find('bills', d.id);
    store.update(s => {
      s.tx.push({ id: dialogs.newId(), date: store.today(), amount: -b.amount, note: b.name, cat: b.cat, billId: b.id });
      b.next = core.shift(b.next, b.freq, b.day);
    });
    toast(`${b.name} marked paid`, true);
  },
  budgets: () => dialogs.budgets(),
  'add-goal': () => dialogs.goal(),
  'edit-goal': d => dialogs.goal(find('goals', d.id)),
  contribute: d => dialogs.contribute(find('goals', d.id)),
  'add-debt': () => dialogs.debt(),
  'edit-debt': d => dialogs.debt(find('debts', d.id)),
  balance: () => dialogs.balance(),
  paid: () => {
    store.update(s => { if (s.pay.amount) s.tx.push({ id: dialogs.newId(), date: s.pay.next, amount: s.pay.amount, note: 'Pay', cat: 'income' }); nextPay(s); });
    toast('Pay added', true);
  },
  'pay-skip': () => { store.update(nextPay); toast('Moved to your next payday', true); },
  sample: () => { location.hash = 'today'; store.replace(core.sampleState(store.today(), start.localCurrency())); },
  'start-fresh': () => { store.replace({ ...core.emptyState(), theme: store.get().theme }); location.hash = 'today'; },
  import: () => pickFile('.csv,text/csv', text => {
    const rows = core.parseCSV(text);
    if (rows.length < 2 || rows[0].length < 2) toast("That file has no rows to read. Download a CSV from your bank and try again.");
    else dialogs.importCSV(rows);
  }),
  'export-csv': () => download(`tideover-${store.today()}.csv`, core.toCSV(store.get().tx), 'text/csv'),
  backup: () => { download(`tideover-backup-${store.today()}.json`, JSON.stringify(store.get()), 'application/json'); toast('Backup downloaded'); },
  restore: () => pickFile('.json,application/json', text => {
    let next;
    try { next = core.sanitize(JSON.parse(text)); } catch { toast("That isn't a Tideover backup. Choose the file named tideover-backup."); return; }
    dialogs.confirm('Restore this backup?', `It has ${next.tx.length} entries and will replace what's here now.`, 'Restore backup', () => { store.replace(next); toast('Backup restored', true); });
  }),
  erase: () => dialogs.confirm('Erase everything?', 'This deletes all entries, bills, goals and debts from this browser. Download a backup first if you might want them.', 'Erase everything', () => {
    store.replace(core.emptyState()); location.hash = 'today'; toast('Everything erased', true);
  }),
};

document.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (b) actions[b.dataset.act](b.dataset); });
addEventListener('hashchange', () => { render(); scrollTo(0, 0); $('#main').focus({ preventScroll: true }); });
// A phone can keep this open overnight. Start the new day when it comes back.
document.addEventListener('visibilitychange', () => { if (!document.hidden && drawnOn !== store.today() && !$('#dialog').open) render(); });
store.onChange(render);
render();
if ('serviceWorker' in navigator && isSecureContext) navigator.serviceWorker.register('sw.js').catch(() => {});
