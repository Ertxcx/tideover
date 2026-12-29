// Holds the state, saves it to this browser, and can undo the last change.
import { emptyState, sanitize } from './core.js';

const KEY = 'tideover';
let state = load(), previous = null, listener = () => {};

function load() {
  const saved = localStorage.getItem(KEY);
  if (!saved) return emptyState();
  try { return sanitize(JSON.parse(saved)); }
  catch { localStorage.setItem(KEY + '-unreadable', saved); return emptyState(); }
}
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); return true; } catch { return false; }
}

export const get = () => state;
export const onChange = fn => { listener = fn; };

/** Change the state inside `fn`. Returns false if the browser refused to save. */
export function update(fn) {
  previous = JSON.stringify(state);
  fn(state);
  const ok = save();
  listener();
  return ok;
}
export const replace = next => update(() => { state = next; });
export function undo() {
  if (!previous) return;
  state = JSON.parse(previous); previous = null;
  save(); listener();
}
export const today = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };

addEventListener('storage', e => { if (e.key === KEY || e.key === null) { state = load(); previous = null; listener(); } });
