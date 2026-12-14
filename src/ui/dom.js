// Small DOM helpers shared by every screen.

export const $ = s => document.querySelector(s);

/** A drawn avatar for the profile button and menu (the same style as the couple on the landing page). */
export const AVATAR = '<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="20" fill="#f7e3e9"/><path d="M6.5 35.5c2-6.8 7.2-10.3 13.5-10.3s11.5 3.5 13.5 10.3a20 20 0 0 1-27 0z" fill="#8a1c3f"/><path d="M17 23.5h6v3.2a3 3 0 0 1-6 0z" fill="#e8b48c"/><circle cx="20" cy="16.6" r="7.3" fill="#f2c39c"/><path d="M12.5 16.4c-.5-5.4 3-9 7.7-9 4.5 0 7.9 3.1 7.4 8.5-1.5-2.7-4.3-4.1-7.5-4.1-3.1 0-5.9 1.7-7.6 4.6z" fill="#5a2e1a"/><circle cx="17.3" cy="17.4" r=".95" fill="#3a2a2a"/><circle cx="22.7" cy="17.4" r=".95" fill="#3a2a2a"/><path d="M17.9 20.4q2.1 1.5 4.2 0" stroke="#b0654a" stroke-width=".95" fill="none" stroke-linecap="round"/><circle cx="15.4" cy="19.6" r="1.3" fill="#ff9a9a" opacity=".55"/><circle cx="24.6" cy="19.6" r="1.3" fill="#ff9a9a" opacity=".55"/></svg>';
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

/** Sample data is for trying things out on the test server, never on the real site. */
export const SAMPLE_DATA = import.meta.env.DEV;
