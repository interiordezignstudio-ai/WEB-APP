import { useState } from 'react';
import Dialog from './ui/Dialog';
import { hideInstallCard, installApp, useInstallCard } from './lib/install';

/** "Install the app on this phone" — on Home, phones and tablets only, until installed or dismissed. */
export default function InstallCard() {
  const show = useInstallCard();
  const [ios, setIos] = useState(false);
  if (!show && !ios) return null;
  const ipad = /iPad/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const notSafari = /CriOS|FxiOS|EdgiOS/i.test(navigator.userAgent);
  return (
    <>
      {show && <div className="card install-card">
        <img src="../icon-192.png" alt="" />
        <div className="ic-text"><b>Install the app on this phone</b>Opens full-screen from your Home Screen, works without internet, and gets reminders.</div>
        <button type="button" className="btn pri sm ic-go" onClick={async () => { if ((await installApp()) === 'ios') setIos(true); }}>Install</button>
        <button type="button" className="ic-x" aria-label="Not now" onClick={hideInstallCard}>×</button>
      </div>}
      {ios && <Dialog title={notSafari ? 'Install from Safari' : `Install on your ${ipad ? 'iPad' : 'iPhone'}`} onClose={() => setIos(false)}>
        {notSafari
          ? <ol className="ic-steps"><li>On iPhone, apps are installed from Safari. Copy this page’s link</li><li>Open it in Safari</li><li>Tap Share, then “Add to Home Screen”</li></ol>
          : <><ol className="ic-steps"><li>Tap the Share button {ipad ? 'at the top' : 'at the bottom'} of Safari (the square with an arrow ↑)</li><li>Scroll down and tap “Add to Home Screen”</li><li>Tap “Add”</li></ol>
            <p className="mut">Then open “Dezign Studio” from your Home Screen — it runs full-screen like an app.</p></>}
        <div className="dlg-acts"><button type="button" className="btn pri" onClick={() => setIos(false)}>Got it</button></div>
      </Dialog>}
    </>
  );
}
