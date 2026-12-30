import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles.css';
import './studio.css';
import './estimate.css';
import './refinement.css';
import './atelier.css';
import 'dynaura/styles-no-font.css';
import './notices.css';
import './phone.css';
import './polish.css';
import './lib/confirmFallback';
import App from './App';
import { seedNewDevice } from './lib/firstrun';
import { startInstall } from './lib/install';

// Opening the new design ends "stay in the studio app" for this tab (set by its ?classic=1 links)
try { sessionStorage.removeItem('ids_classic'); } catch { /* ignore */ }

// A brand-new device starts with the same starter studio as the studio app (never replaces existing data)
seedNewDevice();
startInstall();

// Some boxes save when you leave them. Switching to another app or closing the tab doesn't always leave the box
// (on phones it usually doesn't), so finish the edit in progress first and it is saved.
const finishEdit = () => { const el = document.activeElement as HTMLElement | null; if (el && /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)) el.blur(); };
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') finishEdit(); });
window.addEventListener('pagehide', finishEdit);

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
