import { html, field, moneyInput, options, $, toast } from '../ui.js';
import { currencyOptions, payFields } from './start.js';
import { readForm } from '../dialogs.js';
import { update } from '../store.js';
import { dayOf } from '../core.js';

export const view = s => html`<h1>Settings</h1>
  <form id="settings" novalidate><h2>Pay and cushion</h2>${payFields(s.pay)}
    ${field('Cushion', moneyInput('cushion', s.cushion, { required: false }), 'An amount you never want to drop below.')}
    <h2>Display</h2><div class="two">${field('Currency', html`<select name="currency">${currencyOptions(s.currency)}</select>`, 'Changes the symbol only. Amounts are not converted.')}
    ${field('Appearance', html`<select name="theme">${options([['auto', 'Match my device'], ['light', 'Light'], ['dark', 'Dark']], s.theme)}</select>`)}</div>
    <p class="error" role="alert"></p><button class="main">Save settings</button></form>
  <section><h2>Balance</h2><p>If Tideover and your bank disagree, trust the bank.</p><button data-act="balance">Correct my balance</button></section>
  <section><h2>Your data</h2><p>Everything is stored in this browser and nowhere else. Clearing your browsing data deletes it, so keep a backup. The backup file isn't encrypted.</p>
    <div class="buttons"><button data-act="backup">Download backup</button><button data-act="restore">Restore backup</button><button class="danger" data-act="erase">Erase everything</button></div></section>`;

export function mount(s) {
  const form = $('#settings');
  form.onsubmit = e => {
    e.preventDefault();
    const v = readForm(form);
    if (v.error) { $('.error', form).textContent = v.error; v.el.focus(); return; }
    update(st => {
      const day = v.next === st.pay.next ? st.pay.day : dayOf(v.next);
      Object.assign(st, { cushion: v.cushion, currency: v.currency, theme: v.theme, pay: { amount: v.pay, freq: v.freq, next: v.next, day } });
    });
    toast('Settings saved', true);
  };
}
