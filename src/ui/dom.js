// Small DOM helpers shared by every screen.

export const $ = s => document.querySelector(s);
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/** A toggle chip. c = a family colour (shows a dot). */
export function chip(action, value, current, label, c) {
  return '<button type="button" class="chip' + (c ? ' fam' : '') + '" ' + (c ? 'style="--c:' + c + '" ' : '') +
    'data-a="' + action + '" data-v="' + value + '" aria-pressed="' + (String(current) === String(value)) + '">' + (c ? '<i></i>' : '') + label + '</button>';
}

/** A segmented control: options = [[value, label]]. */
export const segmented = (action, options, current, cls = '') =>
  '<div class="seg' + (cls ? ' ' + cls : '') + '">' + options.map(([v, n]) => '<button data-a="' + action + '" data-v="' + v + '" aria-pressed="' + (current === v) + '">' + n + '</button>').join('') + '</div>';

let toastTimer;
/** A short message at the top. undo = optional function behind a "ביטול" button. */
export function toast(message, undo) {
  $('#tmsg').textContent = message;
  const b = $('#tact');
  b.hidden = !undo;
  b.onclick = () => { undo(); $('#toast').style.display = 'none'; };
  $('#toast').style.display = 'flex';
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { $('#toast').style.display = 'none'; }, 4000);
}

export const scrollTop = () => { $('#scr').scrollTop = 0; };

export function showSheet(html) { $('#ovl').innerHTML = '<div class="ov" data-a="close">' + html + '</div>'; }
export function closeSheet() { $('#ovl').innerHTML = ''; }
