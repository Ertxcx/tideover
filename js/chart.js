// The tide chart: balance as water, money you keep back as land, bills as buoys.
import { html, money, day, shortDay, $ } from './ui.js';

/** A curve that passes through every point and never overshoots it (Fritsch-Carlson). */
function curve(p) {
  if (p.length < 2) return '';
  const n = p.length, slope = [], m = [];
  for (let i = 0; i < n - 1; i++) slope.push((p[i + 1][1] - p[i][1]) / (p[i + 1][0] - p[i][0]));
  for (let i = 0; i < n; i++) {
    const a = slope[i - 1] ?? slope[i], b = slope[i] ?? a;
    m.push(a * b <= 0 ? 0 : 2 * a * b / (a + b));
  }
  let d = `M${p[0]}`;
  for (let i = 0; i < n - 1; i++) {
    const h = (p[i + 1][0] - p[i][0]) / 3;
    d += `C${p[i][0] + h},${p[i][1] + m[i] * h} ${p[i + 1][0] - h},${p[i + 1][1] - m[i + 1] * h} ${p[i + 1]}`;
  }
  return d;
}

function niceStep(range) {
  const raw = range / 3, pow = 10 ** Math.floor(Math.log10(raw || 1));
  return [1, 2, 2.5, 5, 10].find(k => k * pow >= raw) * pow;
}

export function tide(el, f, payAmount) {
  const W = el.clientWidth, narrow = W < 600, H = narrow ? 250 : 330;
  if (!W) return;
  const n = f.path.length, now = f.path.findIndex(p => !p.actual) - 1;
  const top = 34, axis = 26, side = now < 2 ? 24 : 0;
  const values = f.path.map(p => p.value);
  const lo = Math.min(0, ...values), hi = Math.max(f.floor, ...values, 100);
  const pad = (hi - lo) * 0.1;
  const x = i => side + (W - 2 * side) * i / Math.max(1, n - 1);
  const y = v => top + (H - top - axis) * (hi - v) / (hi - lo + pad);
  const pts = f.path.map((p, i) => [x(i), y(p.value)]);
  const water = curve(pts), floor = y(f.floor), bottom = H - axis;
  const step = niceStep(hi), ticks = [];
  for (let v = step; v <= hi; v += step) if (v > f.floor + step * 0.35) ticks.push(v);

  // Bills on the same day share one buoy.
  const buoys = {};
  for (const b of f.bills) { const i = f.path.findIndex(p => p.date === b.on); (buoys[i] ||= []).push(b.bill); }
  let lastRight = -Infinity;
  const marks = Object.entries(buoys).map(([i, list]) => {
    const [px, py] = pts[i], text = list.length > 1 ? `${list.length} bills` : list[0].name.slice(0, 18);
    const half = text.length * 3.6, show = px - half > lastRight + 8 && px - half > x(now) + 34 && px + half < W - 4 && py < floor - 6;
    if (show) lastRight = px + half;
    return html`<circle class="buoy" cx="${px}" cy="${py}" r="5"/>${show && html`<text class="buoy-name" x="${px}" y="${py - 13}" text-anchor="middle">${text}</text>`}`;
  });
  const paydayText = `Payday ${shortDay(f.payday)}${payAmount ? `, ${money(payAmount, { sign: true, round: true })}` : ''}`;

  el.innerHTML = html`
  <svg viewBox="0 0 ${W} ${H}" height="${H}" tabindex="0" role="img" aria-label="Balance from ${day(f.path[0].date)} to payday on ${day(f.payday)}. Now ${money(f.balance)}. Use the arrow keys to read each day.">
    <path class="sea" d="${water}L${x(n - 1)},${bottom}L${x(0)},${bottom}Z"/>
    ${ticks.map(v => html`<line class="grid" x1="0" x2="${W}" y1="${y(v)}" y2="${y(v)}"/>`)}
    <rect class="land" x="0" width="${W}" y="${floor}" height="${bottom - floor}"/>
    <path class="line past" d="${curve(pts.slice(0, now + 1))}"/>
    <path class="line next" d="${curve(pts.slice(now))}"/>
    ${ticks.map(v => html`<text class="tick" x="${narrow ? 4 : 8}" y="${y(v) - 5}">${money(v, { round: true })}</text>`)}
    ${f.floor > 0 && html`<text class="land-name" x="${narrow ? 4 : 8}" y="${bottom - floor > 20 ? floor + 15 : floor - 5}">Kept back ${money(f.floor, { round: true })}</text>`}
    <line class="mark" x1="${x(now)}" x2="${x(now)}" y1="22" y2="${bottom}"/>
    <text class="mark-name" x="${x(now)}" y="15" text-anchor="${now < 2 ? 'start' : 'middle'}">Today</text>
    ${marks}
    <circle class="here" cx="${pts[now][0]}" cy="${pts[now][1]}" r="7"/>
    <text class="tick" x="${narrow ? 4 : 8}" y="${H - 8}">${shortDay(f.path[0].date)}</text>
    <text class="mark-name" x="${W - (narrow ? 4 : 8)}" y="${H - 8}" text-anchor="end">${paydayText}</text>
    <g class="cursor" hidden><line y1="22" y2="${bottom}"/><circle r="5"/></g>
  </svg><div class="tip" hidden></div>`;

  const svg = $('svg', el), cursor = $('.cursor', el), tip = $('.tip', el);
  let at = now;
  const show = i => {
    at = Math.max(0, Math.min(n - 1, i));
    const p = f.path[at], [px, py] = pts[at], list = buoys[at];
    cursor.removeAttribute('hidden');
    cursor.setAttribute('transform', `translate(${px} 0)`);
    $('circle', cursor).setAttribute('cy', py);
    tip.hidden = false;
    tip.innerHTML = html`<strong>${money(p.value)}</strong><span>${day(p.date)}${!p.actual && ', expected'}</span>${list?.map(b => html`<span>${b.name} ${money(-b.amount)}</span>`)}`;
    tip.style.left = Math.max(4, Math.min(W - tip.offsetWidth - 4, px + (px > W / 2 ? -tip.offsetWidth - 14 : 14))) + 'px';
    tip.style.top = Math.max(26, Math.min(bottom - tip.offsetHeight - 4, py - tip.offsetHeight / 2)) + 'px';
  };
  const hide = () => { cursor.setAttribute('hidden', ''); tip.hidden = true; };
  svg.onpointermove = svg.onpointerdown = e => show(Math.round((e.clientX - svg.getBoundingClientRect().left - side) / (W - 2 * side) * (n - 1)));
  svg.onpointerleave = svg.onblur = hide;
  svg.onfocus = () => { if (svg.matches(':focus-visible')) show(now); };
  svg.onkeydown = e => {
    const to = { ArrowLeft: at - 1, ArrowRight: at + 1, Home: 0, End: n - 1 }[e.key];
    if (to !== undefined) { e.preventDefault(); show(to); }
    if (e.key === 'Escape') hide();
  };
}

/** Money in and out for each month, side by side. */
export function columns(rows) {
  const max = Math.max(1, ...rows.flatMap(r => [r.income, r.spent]));
  return html`<div class="columns">${rows.map(r => html`
    <div tabindex="0"><div class="pair" aria-hidden="true">
      <i class="in" style="height:${r.income / max * 100}%"></i><i class="out" style="height:${r.spent / max * 100}%"></i></div>
      <span>${r.label}</span>
      <div class="tip"><strong>${r.full}</strong><span>In ${money(r.income)}</span><span>Out ${money(r.spent)}</span><span>${r.income >= r.spent ? 'Left over' : 'Overspent'} ${money(Math.abs(r.income - r.spent))}</span></div>
    </div>`)}</div>`;
}
