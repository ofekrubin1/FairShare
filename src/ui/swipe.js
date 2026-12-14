// Upcoming events: slide a row to the right and a delete button shows behind it (rows.js swipeRow).
// A tap on the row still opens it; a tap on an open row closes it again.
const OPEN = 64, START = 8, SNAP = 32;

export function initSwipe() {
  let s = null, swallow = false;
  const rowOf = t => t.closest?.('.swr > .row');
  const set = (row, x, animate) => { row.style.transition = animate ? '' : 'none'; row.style.transform = x ? 'translateX(' + x + 'px)' : ''; };
  const closeAll = except => document.querySelectorAll('.swr.open').forEach(w => { if (w !== except) { w.classList.remove('open'); set(w.querySelector('.row'), 0, true); } });

  document.addEventListener('pointerdown', e => {
    const row = rowOf(e.target);
    if (!row || e.button) { if (!e.target.closest?.('.swdel')) closeAll(); return; }
    const wrap = row.parentElement;
    closeAll(wrap);
    s = { row, wrap, x: e.clientX, y: e.clientY, base: wrap.classList.contains('open') ? OPEN : 0, drag: false, id: e.pointerId, at: 0 };
  });
  document.addEventListener('pointermove', e => {
    if (!s || e.pointerId !== s.id) return;
    const dx = e.clientX - s.x, dy = e.clientY - s.y;
    if (!s.drag) {
      if (Math.abs(dy) > START && Math.abs(dy) > Math.abs(dx)) { s = null; return; } // scrolling the page
      if (Math.abs(dx) < START) return;
      s.drag = true; s.row.setPointerCapture?.(s.id);
    }
    s.at = Math.max(0, Math.min(OPEN + 24, s.base + dx));
    set(s.row, s.at, false);
  });
  const end = () => {
    if (!s) return;
    const { row, wrap, drag, base } = s;
    s = null;
    if (!drag) { if (base) { swallow = true; wrap.classList.remove('open'); set(row, 0, true); } return; } // a tap closes an open row
    swallow = true;
    const open = row.style.transform && parseFloat(row.style.transform.slice(11)) > SNAP;
    wrap.classList.toggle('open', Boolean(open));
    set(row, open ? OPEN : 0, true);
  };
  document.addEventListener('pointerup', end);
  document.addEventListener('pointercancel', end);
  // the tap that ends a slide is not "open this event"
  document.addEventListener('click', e => { if (swallow) { swallow = false; if (rowOf(e.target)) { e.stopPropagation(); e.preventDefault(); } } }, true);
}
