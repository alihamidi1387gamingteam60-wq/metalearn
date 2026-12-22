import { createRoot } from 'react-dom/client';
import { OfflineScreen } from './OfflineScreen';
import './standalone.css';

try {
  const saved = sessionStorage.getItem('metalearn-offline-language');
  if (saved === 'en') { document.documentElement.lang = 'en'; document.documentElement.dir = 'ltr'; }
} catch { /* Storage is optional. */ }

function recovered() {
  if (window.parent !== window) window.parent.postMessage({ type: 'metalearn:offline-recovered' }, window.location.origin);
  else if (window.location.pathname !== '/offline-game/index.html') window.location.reload();
}
const root = document.getElementById('offline-root');
if (root) createRoot(root).render(<OfflineScreen onRecovery={recovered} autoRecover={window.parent === window} />);
