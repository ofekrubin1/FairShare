// Draws the whole screen from the store. Called on every change.
import { store } from '../store.js';
import { $ } from './dom.js';
import { runLanding } from './landing.js';
import { emptyHTML, heroHTML, homeHTML } from './views/home.js';
import { historyHTML } from './views/history.js';
import { settingsHTML } from './views/settings.js';
import { onboardHTML } from './views/onboard.js';

export function render() {
  const s = store, b = s.board, body = document.body;

  $('#mode').textContent = s.phase === 'ready' && s.readOnly ? 'צפייה בלבד' : s.stale ? 'לא מחובר' : '';
  body.classList.toggle('ro', s.readOnly);
  body.classList.toggle('gate', s.phase !== 'ready');
  const out = s.phase === 'out';
  if (body.classList.contains('out') !== out) { body.classList.toggle('out', out); if (out) setTimeout(runLanding, 300); }
  document.documentElement.style.setProperty('--A', b.fam('A').c);
  document.documentElement.style.setProperty('--B', b.fam('B').c);

  body.dataset.tab = s.tab;
  $('#hero').innerHTML = s.tab === 'home' && s.phase === 'ready' ? heroHTML() : '';
  document.querySelectorAll('nav button[data-v]').forEach(btn => btn.setAttribute('aria-current', btn.dataset.v === s.tab ? 'page' : 'false'));

  if (s.phase === 'out' || s.phase === 'boot') return;
  const view = $('#view');
  if (s.phase === 'loading') { view.innerHTML = '<p class="empty">טוען נתונים…</p>'; return; }
  if (document.activeElement?.closest?.('#view input')) return; // don't wipe what someone is typing
  if (s.phase === 'onboard') { view.innerHTML = onboardHTML(); return; }
  view.innerHTML = s.tab === 'home' ? (b.list.length ? homeHTML() : emptyHTML()) : s.tab === 'log' ? historyHTML() : settingsHTML();
}
