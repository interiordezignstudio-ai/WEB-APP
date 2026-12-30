// iPad / iPhone home-screen apps sometimes skip the browser's "Are you sure?" box: window.confirm() answers
// "no" at once without showing anything, so Delete and similar buttons seem to do nothing. When that happens
// during a tap, show the question in the app instead; OK taps the same button again and that answer is yes.
const native = window.confirm.bind(window);
// On iPad and iPhone, always ask in the app: Safari's box there can be skipped or answered for you.
const apple = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
let tapped: HTMLElement | null = null;   // the button being tapped right now (only during its click handlers)
let approved: string | null = null;      // the question just answered OK in the app's own box

document.addEventListener('click', e => {
  const t = e.target instanceof Element ? e.target : null;
  tapped = (t && t.closest<HTMLElement>('button,a,input,label,summary,[role=button]')) || (t instanceof HTMLElement ? t : null);
}, true);
window.addEventListener('click', () => { tapped = null; });

function ask(msg: string, el: HTMLElement) {
  const wrap = document.createElement('div');
  wrap.className = 'dlg-wrap'; wrap.setAttribute('role', 'alertdialog'); wrap.setAttribute('aria-modal', 'true');
  wrap.innerHTML = '<button type="button" class="dlg-scrim" aria-label="Cancel" tabindex="-1"></button>'
    + '<div class="dlg"><div class="dlg-h"><h2>Please confirm</h2></div>'
    + '<p class="cf-msg" style="white-space:pre-line;margin:0 0 18px"></p>'
    + '<div style="display:flex;gap:10px;justify-content:flex-end"><button type="button" class="btn cf-no">Cancel</button><button type="button" class="btn pri cf-ok">OK</button></div></div>';
  (wrap.querySelector('.cf-msg') as HTMLElement).textContent = msg;
  const close = () => { wrap.remove(); document.removeEventListener('keydown', key, true); };
  const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
  wrap.querySelector('.dlg-scrim')!.addEventListener('click', e => { e.stopPropagation(); close(); });
  wrap.querySelector('.cf-no')!.addEventListener('click', e => { e.stopPropagation(); close(); });
  wrap.querySelector('.cf-ok')!.addEventListener('click', e => {
    e.stopPropagation(); close();
    approved = msg; el.click(); approved = null;
  });
  document.addEventListener('keydown', key, true);
  document.body.appendChild(wrap);
  (wrap.querySelector('.cf-ok') as HTMLElement).focus();
}

window.confirm = (message?: string) => {
  const msg = String(message ?? '');
  if (approved !== null && approved === msg) { approved = null; return true; }
  if (apple && tapped && tapped.isConnected) { ask(msg, tapped); return false; }
  const t = performance.now();
  const yes = native(msg);
  // a person can't answer a real box this fast, so no box was shown
  if (!yes && performance.now() - t < 50 && tapped && tapped.isConnected) ask(msg, tapped);
  return yes;
};
