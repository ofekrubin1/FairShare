// Draws the whole screen from the store. Called on every change.
import { store } from '../store.js';
import { $ } from './dom.js';
import { runLanding } from './landing.js';
import { emptyHTML, heroHTML, homeHTML } from './views/home.js';
import { parentsHeroHTML, parentsHomeHTML } from './views/parents-home.js';
import { historyHTML } from './views/history.js';
import { parentsSettingsHTML, settingsHTML } from './views/settings.js';
import { HATS, chooseHTML, onboardHTML } from './views/onboard.js';
import { setupHTML } from './views/setup.js';

/* A re-render between pressing and releasing a button would swallow the tap (it happens when a typed name
   is saved as focus leaves the field). While a pointer is down, re-renders wait for it to come up. */
let pointerDown = false, waiting = false;
addEventListener('pointerdown', () => { pointerDown = true; }, true);
const release = () => { pointerDown = false; if (waiting) { waiting = false; setTimeout(render, 0); } };
addEventListener('pointerup', release, true);
addEventListener('pointercancel', release, true);
addEventListener('blur', release);

const NAV = { kids: { home: 'תכנון', log: 'מה היה', set: 'הגדרות' }, parents: { home: 'אצלנו', log: 'מה היה', set: 'הגדרות' } };

export function render() {
  if (pointerDown) { waiting = true; return; }
  const s = store, b = s.board, body = document.body, kind = b.kind;

  $('#mode').textContent = s.phase === 'ready' && s.readOnly ? 'צפייה בלבד' : s.stale ? 'לא מחובר' : '';
  const hat = $('#hat');
  hat.hidden = !(s.phase === 'ready' && s.hasManyBoards);
  hat.textContent = HATS[kind].short + ' ⇄';
  hat.setAttribute('aria-label', 'כובע: ' + HATS[kind].name + '. החלפת כובע');
  body.classList.toggle('ro', s.readOnly);
  body.classList.toggle('gate', s.phase !== 'ready');
  const out = s.phase === 'out';
  if (body.classList.contains('out') !== out) { body.classList.toggle('out', out); if (out) setTimeout(runLanding, 300); }
  if (kind === 'kids') {
    document.documentElement.style.setProperty('--A', b.fam('A').c);
    document.documentElement.style.setProperty('--B', b.fam('B').c);
  }

  const tab = s.tab === 'setup' && !s.setup ? 'home' : s.tab;
  body.dataset.tab = tab;
  body.dataset.kind = kind;
  $('#hero').innerHTML = tab === 'home' && s.phase === 'ready' ? (kind === 'parents' ? parentsHeroHTML() : heroHTML()) : '';
  document.querySelectorAll('nav button[data-v]').forEach(btn => {
    btn.setAttribute('aria-current', btn.dataset.v === tab ? 'page' : 'false');
    btn.textContent = NAV[kind][btn.dataset.v];
  });

  if (s.phase === 'out' || s.phase === 'boot') return;
  const view = $('#view');
  if (s.phase === 'loading') { view.innerHTML = '<p class="empty">טוען נתונים…</p>'; return; }
  if (document.activeElement?.closest?.('#view input')) return; // don't wipe what someone is typing
  if (s.phase === 'onboard') { view.innerHTML = onboardHTML(); return; }
  if (s.phase === 'choose') { view.innerHTML = chooseHTML(); return; }
  if (tab === 'setup') { view.innerHTML = setupHTML(); return; }
  if (kind === 'parents') { view.innerHTML = tab === 'home' ? parentsHomeHTML() : tab === 'log' ? historyHTML() : parentsSettingsHTML(); return; }
  view.innerHTML = tab === 'home' ? (b.list.length ? homeHTML() : emptyHTML()) : tab === 'log' ? historyHTML() : settingsHTML();
}
