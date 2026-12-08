import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles.css';
import App from './App';

// Opening the new design ends "stay in the studio app" for this tab (set by its ?classic=1 links)
try { sessionStorage.removeItem('ids_classic'); } catch { /* ignore */ }

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
