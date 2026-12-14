// The landing scene: a couple walks between two family houses, under a hill with a small town.
import { otherFamily } from '../lib/board.js';
import { $ } from './dom.js';

const SVG_NS = 'http://www.w3.org/2000/svg';

/* ---------- drawing (static parts of the scene) ---------- */
const familyHouse = (x, id, roof) => '<g id="' + id + '" class="hs" transform="translate(' + x + ' 0)"><circle class="halo" cx="60" cy="180" r="74" fill="url(#halo)"/>' +
  '<rect x="76" y="112" width="13" height="30" rx="2" fill="#c98f7d"/>' +
  '<rect x="12" y="148" width="96" height="80" rx="6" fill="#fff4ea"/><rect x="72" y="148" width="36" height="80" fill="#f4dcc8"/>' +
  '<path d="M2 156 Q0 150 6 146 L55 108 Q60 104 65 108 L114 146 Q120 150 118 156 Z" fill="' + roof + '"/><path d="M60 105 L114 146 Q120 150 118 156 L60 156Z" fill="#000" opacity=".07"/>' +
  '<path class="w" d="M60 140 c-6 -5 -11 -9 -7 -13 c3 -3 6 -1 7 1 c1 -2 4 -4 7 -1 c4 4 -1 8 -7 13z"/>' +
  '<rect class="w" x="22" y="166" width="24" height="22" rx="6"/><rect class="w" x="76" y="166" width="24" height="22" rx="6"/>' +
  '<path d="M48 228 V206 a12 12 0 0 1 24 0 V228Z" fill="#8a3a22"/><circle cx="67" cy="217" r="1.6" fill="#ffcf66"/>' +
  '<circle cx="14" cy="224" r="9" fill="#3f7a5e"/><circle cx="24" cy="226" r="7" fill="#2f5d48"/><circle cx="16" cy="219" r="2" fill="#ffb3c4"/><circle cx="106" cy="224" r="8" fill="#3f7a5e"/><circle cx="104" cy="219" r="2" fill="#ffd36b"/></g>';
const olive = (x, y, s) => '<g transform="translate(' + x + ' ' + y + ') scale(' + s + ')"><path d="M-1 0 q-1 -6 1 -9 q2 3 1 9z" fill="#8a6a4a"/><circle cx="-5" cy="-11" r="5.5" fill="#8fae78"/><circle cx="4" cy="-12" r="6" fill="#86a86f"/><circle cx="0" cy="-16" r="5.5" fill="#9dbc86"/><circle cx="-2" cy="-17" r="2.4" fill="#b3cf9c"/></g>';
const cypress = (x, y, s) => '<g transform="translate(' + x + ' ' + y + ') scale(' + s + ')"><rect x="-1.2" y="-3" width="2.4" height="6" fill="#7a5a3e"/><path d="M0 -30 C5 -20 6 -8 0 -2 C-6 -8 -5 -20 0 -30Z" fill="#4f8f5a"/><path d="M-1 -27 C-3 -18 -3 -10 -1 -5" stroke="#6fb07a" stroke-width="1.6" fill="none" stroke-linecap="round"/></g>';

/** A gentle hill with a few houses in perspective: farther ones are smaller and paler. */
function hillTown() {
  const hillY = x => 188 - 38 * Math.exp(-(((x - 226) / 74) ** 2));
  const pts = []; for (let x = 104; x <= 330; x += 4) pts.push(x + ' ' + hillY(x).toFixed(1));
  const hill = '<path d="M104 200 L' + pts.join(' L') + ' L330 200Z" fill="#b3d897"/><path d="M' + pts.slice(8, 30).join(' L') + '" stroke="#d3ecbd" stroke-width="1.6" fill="none"/>';
  const house = (x, d, sc, roof, wall, op) => {
    const y = hillY(x) + d;
    return [y, '<g transform="translate(' + x + ' ' + y.toFixed(1) + ') scale(' + sc + ')" opacity="' + op + '">' +
      '<rect x="-13" y="-14" width="26" height="14" fill="' + wall + '"/><rect x="5" y="-14" width="8" height="14" fill="#000" opacity=".06"/>' +
      '<path d="M-15.5 -13 L-8 -21.5 L8 -21.5 L15.5 -13Z" fill="' + roof + '"/><path d="M2 -21.5 L8 -21.5 L15.5 -13 L6 -13Z" fill="#000" opacity=".12"/>' +
      '<rect x="-9.5" y="-10" width="4.5" height="4.5" rx=".6" fill="#9cc0d8"/><rect x="5.5" y="-10" width="4.5" height="4.5" rx=".6" fill="#9cc0d8"/>' +
      '<path d="M-2.2 0 V-6.5 a2.2 2.2 0 0 1 4.4 0 V0Z" fill="#b07a5e"/></g>'];
  };
  const tree = (x, d, sc, k) => { const y = hillY(x) + d; return [y, k === 'c' ? cypress(x, y, sc) : olive(x, y, sc)]; };
  const items = [house(219, 2, .38, '#e39a7c', '#f7f1e8', .78), house(241, 4, .4, '#d98a6c', '#f7f1e8', .8),
    house(197, 8, .5, '#df8665', '#fbf5ec', .9), house(262, 10, .52, '#e07a5a', '#fbf5ec', .92),
    house(231, 19, .7, '#e07a5a', '#fffaf2', 1), house(178, 16, .6, '#d9805f', '#fffaf2', .96),
    tree(230, 0, .3, 'c'), tree(207, 4, .34, 'o'), tree(252, 9, .4, 'c'), tree(283, 16, .46, 'o'), tree(162, 12, .46, 'c'), tree(212, 20, .5, 'o')];
  items.sort((a, b) => a[0] - b[0]); // back to front
  return hill + items.map(i => i[1]).join('');
}

export function drawLanding() {
  $('#houses').innerHTML = familyHouse(20, 'hA', '#8eaae0') + familyHouse(260, 'hB', '#f2a67e');
  $('#vFront').innerHTML = hillTown();
  $('#trees').innerHTML = cypress(148, 200, .8) + cypress(178, 199, .7) + olive(214, 214, .9) + cypress(250, 216, 1.05);
}

/* ---------- animation: the couple walks to the other house for each holiday ---------- */
const SEQUENCE = ['ראש השנה', 'סוכות', 'חנוכה', 'שבת', 'פורים', 'פסח', 'שבועות', 'שבת'];
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches;
const X = { A: 80, B: 320 };
const sleep = ms => new Promise(r => setTimeout(r, ms));
let running = false, side = 'A', pos = X.B, step = 0;

function hearts(at) {
  const fx = $('#fx');
  for (let i = 0; i < 3; i++) {
    const p = document.createElementNS(SVG_NS, 'path');
    p.setAttribute('d', 'M0 0 c-5 -4 -9 -7 -6 -11 c2.5 -2.5 5 -1 6 1 c1 -2 3.5 -3.5 6 -1 c3 4 -1 7 -6 11z');
    p.setAttribute('fill', ['#ff6f8e', '#ffd36b', '#fff'][i]);
    fx.appendChild(p);
    const x = X[at] - 20 + i * 20;
    p.animate([
      { transform: 'translate(' + x + 'px,150px) scale(.4)', opacity: 0 },
      { transform: 'translate(' + (x + (i - 1) * 6) + 'px,120px) scale(1)', opacity: 1, offset: .3 },
      { transform: 'translate(' + (x + (i - 1) * 12) + 'px,80px) scale(1.1)', opacity: 0 },
    ], { duration: 1500, delay: i * 180, easing: 'ease-out' }).finished.then(() => p.remove());
  }
}

/** Runs while the landing is shown (body.out). Safe to call again while running. */
export async function runLanding() {
  if (running) return;
  running = true;
  while (document.body.classList.contains('out')) {
    const couple = $('#cpl'), to = X[side], holiday = SEQUENCE[step % SEQUENCE.length];
    $('#hA').classList.remove('on'); $('#hB').classList.remove('on');
    $('#capH').textContent = '';
    const face = x => { $('#dogf').style.transform = x < 163 ? 'scaleX(-1)' : 'scaleX(1)'; }; // the dog watches the couple
    face(pos);
    const watch = setInterval(() => face(new DOMMatrix(getComputedStyle(couple).transform).e), 150);
    setTimeout(() => { clearInterval(watch); face(to); }, REDUCED ? 0 : 2650);
    if (!REDUCED) {
      couple.classList.remove('idle');
      await couple.animate([{ transform: 'translate(' + pos + 'px,236px)' }, { transform: 'translate(' + to + 'px,236px)' }], { duration: 2600, easing: 'ease-in-out', fill: 'forwards' }).finished;
      couple.classList.add('idle');
    } else { couple.setAttribute('transform', 'translate(' + to + ' 236)'); await sleep(600); }
    pos = to;
    $('#h' + side).classList.add('on');
    if (!REDUCED) hearts(side);
    $('#capH').textContent = holiday;
    await sleep(2200);
    side = otherFamily(side); step++;
  }
  running = false;
}
