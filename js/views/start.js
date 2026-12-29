import { html, field, moneyInput, options, $ } from '../ui.js';
import { FREQS } from '../core.js';
import { today } from '../store.js';

const CURRENCIES = ['USD', 'EUR', 'GBP', 'AUD', 'BRL', 'CAD', 'CHF', 'CNY', 'HKD', 'IDR', 'INR', 'JPY', 'KRW', 'MXN', 'MYR', 'NGN', 'NZD', 'PHP', 'PKR', 'SAR', 'SEK', 'SGD', 'THB', 'TRY', 'TWD', 'VND', 'ZAR'];
const BY_REGION = { US: 'USD', GB: 'GBP', AU: 'AUD', BR: 'BRL', CA: 'CAD', CH: 'CHF', CN: 'CNY', HK: 'HKD', ID: 'IDR', IN: 'INR', JP: 'JPY', KR: 'KRW', MX: 'MXN', MY: 'MYR', NG: 'NGN', NZ: 'NZD', PH: 'PHP', PK: 'PKR', SA: 'SAR', SE: 'SEK', SG: 'SGD', TH: 'THB', TR: 'TRY', TW: 'TWD', VN: 'VND', ZA: 'ZAR', DE: 'EUR', FR: 'EUR', ES: 'EUR', IT: 'EUR', NL: 'EUR', IE: 'EUR', PT: 'EUR', AT: 'EUR', BE: 'EUR', FI: 'EUR', GR: 'EUR' };
export const localCurrency = () => BY_REGION[new Intl.Locale(navigator.language).region] || 'USD';
const names = new Intl.DisplayNames(undefined, { type: 'currency' });
export const currencyOptions = chosen => options([...new Set([chosen, ...CURRENCIES])].map(c => [c, `${c}, ${names.of(c)}`]), chosen);
export const payFields = p => html`${field('Take-home pay', moneyInput('pay', p.amount))}
  <div class="two">${field('Paid', html`<select name="freq">${options(Object.entries(FREQS).filter(([k]) => k !== 'yearly'), p.freq)}</select>`)}
  ${field('Next payday', html`<input type="date" name="next" min="${today()}" value="${p.next > today() ? p.next : ''}" required>`)}</div>`;

export const view = () => html`<div class="start">
  <section><h1>Know what you can spend today and still make it to payday.</h1>
    <p class="lead">Tideover holds back your bills and savings, then shares out what's left, one day at a time.</p>
    <svg class="art" viewBox="0 0 480 170" aria-hidden="true"><path class="sea" d="M0 40C60 30 80 34 120 48S200 52 240 84S330 88 370 112S440 122 480 126V170H0Z"/><path class="line" d="M0 40C60 30 80 34 120 48S200 52 240 84S330 88 370 112S440 122 480 126"/><rect class="land" y="130" width="480" height="40"/><circle class="buoy" cx="240" cy="84" r="6"/><circle class="buoy" cx="370" cy="112" r="6"/><circle class="here" cx="120" cy="48" r="8"/></svg>
    <p>No account and no bank login. Your numbers stay in this browser.</p>
    <button data-act="sample">Look around with sample data</button></section>
  <form id="start" novalidate><h2>Set up in a minute</h2>
    ${field('Currency', html`<select name="currency">${currencyOptions(localCurrency())}</select>`)}
    ${field('Balance right now', html`<input name="balance" data-money data-zero data-negative inputmode="decimal" autocomplete="off" required placeholder="0">`, 'The account you pay for things from.')}
    ${payFields({ amount: 0, freq: 'monthly', next: '' })}
    ${field('Cushion', moneyInput('cushion', 0, { required: false }), 'Optional. An amount you never want to drop below.')}
    <p class="error" role="alert"></p><button class="main">Show my daily amount</button></form></div>`;
