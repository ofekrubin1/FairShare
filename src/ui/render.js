// Draws the whole screen from the store. Called on every change.
import { store } from '../store.js';
import { $ } from './dom.js';
import { runLanding } from './landing.js';
import { emptyHTML, heroHTML, homeHTML } from './views/home.js';
import { parentsHeroHTML, parentsHomeHTML } from './views/parents-home.js';
import { historyHTML } from './views/history.js';
import { parentsSettingsHTML, settingsHTML } from './views/settings.js';
import { chooseHTML, onboardHTML } from './views/onboard.js';
import { setupHTML } from './views/setup.js';

/* Re-drawing the screen replaces its elements, so it waits while that would get in someone's way:
   - between pressing and releasing a button (a typed name is saved as focus leaves the field, and a
     re-draw right then would swallow the tap);
   - while a field or a list on the screen has focus (typing, or a dropdown that is open).
   It catches up as soon as the pointer comes up or the focus leaves. */
let pointerDown = false, waiting = false;
const typing = () => Boolean(document.activeElement?.closest?.('#view input, #view select, #view textarea'));
const catchUp = () => { if (waiting && !pointerDown) { waiting = false; render(); } };
addEventListener('pointerdown', () => { pointerDown = true; }, true);
const release = () => { pointerDown = false; setTimeout(catchUp, 0); };
addEventListener('pointerup', release, true);
addEventListener('pointercancel', release, true);
addEventListener('blur', release);
addEventListener('focusout', () => setTimeout(catchUp, 0), true);

/** A dot was tapped: glide to that card. A redraw during the glide jumps there instead of stopping halfway. */
let goingTo = null, goingTimer = 0;
export function showCard(i, smooth = true) {
  const card = $('#hero .heros')?.children[i];
  if (!card) { goingTo = null; return; }
  goingTo = i; clearTimeout(goingTimer); goingTimer = setTimeout(() => { goingTo = null; }, 900);
  card.scrollIntoView({ behavior: smooth ? 'smooth' : 'instant', inline: card.nextElementSibling ? 'start' : 'end', block: 'nearest' });
}

/** The card in view (and its dot) stands out; the others are smaller and faded. */
function markCard(cards) {
  const first = cards.children[0];
  if (!first) return;
  const x = Math.abs(cards.scrollLeft), end = cards.scrollWidth - cards.clientWidth - 2;
  const i = x >= end ? cards.children.length - 1 : Math.round(x / (first.offsetWidth + 10)); // the last card cannot scroll to the start
  [...cards.children].forEach((c, j) => c.classList.toggle('on', j === i));
  cards.parentElement.querySelectorAll('.hdots button').forEach((d, j) => d.classList.toggle('on', j === i));
}
addEventListener('scroll', e => { if (e.target.classList?.contains('heros')) markCard(e.target); }, true);

const NAV = { kids: { home: 'תכנון', log: 'מה היה', set: 'הגדרות' }, parents: { home: 'אצלנו', log: 'מה היה', set: 'הגדרות' } };

export function render() {
  if (pointerDown) { waiting = true; return; }
  const s = store, b = s.board, body = document.body, kind = b.kind;

  $('#mode').textContent = s.phase === 'ready' && s.readOnly ? 'צפייה בלבד' : s.stale ? 'לא מחובר' : '';
  const me = $('#me'), u = s.authUser;
  me.hidden = !u || s.phase === 'out' || s.phase === 'boot';
  me.setAttribute('aria-label', 'הפרופיל שלי' + (u?.displayName ? ': ' + u.displayName : ''));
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
  // The holiday cards swipe sideways: keep the card in view when the screen is re-drawn.
  const swiped = $('#hero .heros')?.scrollLeft || 0;
  $('#hero').innerHTML = tab === 'home' && s.phase === 'ready' ? (kind === 'parents' ? parentsHeroHTML() : heroHTML()) : '';
  const cards = $('#hero .heros');
  if (cards) { cards.scrollLeft = swiped; if (goingTo !== null) showCard(goingTo, false); markCard(cards); }
  const tabs = [...document.querySelectorAll('nav button[data-v]')];
  const at = tabs.findIndex(btn => btn.dataset.v === tab);
  if (at >= 0) $('nav .tabs').style.setProperty('--i', at); // the lens glides to the current tab
  tabs.forEach(btn => {
    btn.setAttribute('aria-current', btn.dataset.v === tab ? 'page' : 'false');
    btn.querySelector('.lb').textContent = NAV[kind][btn.dataset.v];
  });

  if (s.phase === 'out' || s.phase === 'boot') return;
  const view = $('#view');
  if (s.phase === 'loading') {
    view.innerHTML = s.slow
      ? '<div class="empty"><h3>הטעינה לוקחת יותר מהרגיל</h3><p>אולי אין חיבור לאינטרנט. אפשר לנסות שוב, או להתחבר מחדש.</p>' +
        '<div class="btns" style="justify-content:center"><button class="btn" data-a="reload">לנסות שוב</button><button class="btn ghost" data-a="logout">התחברות מחדש</button></div></div>'
      : '<p class="empty">טוען נתונים…</p>';
    return;
  }
  if (typing()) { waiting = true; return; }
  if (s.phase === 'onboard') { view.innerHTML = onboardHTML(); return; }
  if (s.phase === 'choose') { view.innerHTML = chooseHTML(); return; }
  if (tab === 'setup') { view.innerHTML = setupHTML(); return; }
  if (kind === 'parents') { view.innerHTML = tab === 'home' ? parentsHomeHTML() : tab === 'log' ? historyHTML() : parentsSettingsHTML(); return; }
  view.innerHTML = tab === 'home' ? (b.list.length ? homeHTML() : emptyHTML()) : tab === 'log' ? historyHTML() : settingsHTML();
}
