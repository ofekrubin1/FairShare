// FairShare: where the family is for every holiday, Shabbat and event.
//   lib/    the domain: dates, holidays, rotation, boards (no DOM, tested with node)
//   store   app state + live sync with Firestore (firebase.js)
//   ui/     screens (views/), the add/edit sheet, the landing scene, button actions
import './styles.css';
import { configured } from './firebase.js';
import { store } from './store.js';
import { $ } from './ui/dom.js';
import { render } from './ui/render.js';
import { listen } from './ui/actions.js';
import { initFab } from './ui/fab.js';
import { initSwipe } from './ui/swipe.js';
import { drawLanding } from './ui/landing.js';

if (!configured) $('#lerr').textContent = 'האפליקציה עוד לא מחוברת ל־Firebase. ההוראות נמצאות בקובץ README.';
drawLanding();
store.onChange(render);
listen();
initFab($('#fab'));
initSwipe();
store.start();

if ('serviceWorker' in navigator && import.meta.env.PROD) navigator.serviceWorker.register('/sw.js').catch(() => {});
