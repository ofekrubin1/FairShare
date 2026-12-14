// The floating + : a tap adds an event; a long press picks it up, and it can be put anywhere on the screen.
// The spot is kept on this device (as a share of the screen, so it survives turning the phone).
const KEY = 'fairshare.fab';
const HOLD = 450, SLOP = 10, EDGE = 8;

export function initFab(fab) {
  let timer = 0, start = null, drag = null, swallow = false;

  const box = () => {
    const bar = document.querySelector('nav .tabs');
    const navTop = bar && bar.getClientRects().length ? bar.getBoundingClientRect().top : innerHeight;
    const s = fab.offsetWidth || 60;
    return { minX: EDGE, maxX: innerWidth - s - EDGE, minY: 60, maxY: navTop - s - EDGE };
  };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const place = (x, y) => {
    const b = box();
    fab.style.left = clamp(x, b.minX, b.maxX) + 'px';
    fab.style.top = clamp(y, b.minY, Math.max(b.minY, b.maxY)) + 'px';
    fab.style.bottom = 'auto';
  };
  const restore = () => {
    let p = null;
    try { p = JSON.parse(localStorage.getItem(KEY)); } catch { /* private mode */ }
    if (!p || typeof p.x !== 'number' || typeof p.y !== 'number') { fab.style.left = fab.style.top = fab.style.bottom = ''; return; }
    place(p.x * innerWidth, p.y * innerHeight);
  };
  const cancel = () => { clearTimeout(timer); timer = 0; start = null; };

  fab.addEventListener('pointerdown', e => {
    if (e.button) return;
    start = { x: e.clientX, y: e.clientY, id: e.pointerId };
    timer = setTimeout(() => {
      const r = fab.getBoundingClientRect();
      drag = { dx: start.x - r.left, dy: start.y - r.top };
      fab.setPointerCapture?.(start.id);
      fab.classList.add('lifted');
      navigator.vibrate?.(15);
    }, HOLD);
  });
  fab.addEventListener('pointermove', e => {
    if (drag) { e.preventDefault(); place(e.clientX - drag.dx, e.clientY - drag.dy); return; }
    if (start && Math.hypot(e.clientX - start.x, e.clientY - start.y) > SLOP) cancel();
  });
  const drop = () => {
    cancel();
    if (!drag) return;
    drag = null; swallow = true;
    fab.classList.remove('lifted');
    const x = parseFloat(fab.style.left), y = parseFloat(fab.style.top);
    if (Number.isFinite(x) && Number.isFinite(y)) try { localStorage.setItem(KEY, JSON.stringify({ x: x / innerWidth, y: y / innerHeight })); } catch { /* private mode */ }
    setTimeout(() => { swallow = false; }, 400);
  };
  fab.addEventListener('pointerup', drop);
  fab.addEventListener('pointercancel', drop);
  // The tap that ends a move is not "add an event"; nor is the phone's long-press menu.
  fab.addEventListener('click', e => { if (swallow) { swallow = false; e.stopPropagation(); e.preventDefault(); } });
  fab.addEventListener('contextmenu', e => e.preventDefault());
  addEventListener('resize', restore);
  restore();
}
