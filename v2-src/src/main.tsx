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
import App from './App';
import { seedNewDevice } from './lib/firstrun';
import { startInstall } from './lib/install';

// Opening the new design ends "stay in the studio app" for this tab (set by its ?classic=1 links)
try { sessionStorage.removeItem('ids_classic'); } catch { /* ignore */ }

// A brand-new device starts with the same starter studio as the studio app (never replaces existing data)
seedNewDevice();
startInstall();

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
