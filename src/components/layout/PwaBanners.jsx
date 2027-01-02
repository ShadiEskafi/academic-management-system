import { useState, useEffect } from 'react';
import { WifiOff, RefreshCw, Download, X } from 'lucide-react';
import {
  isStandaloneMode,
  registerServiceWorker,
  activateWaitingWorker,
} from '../../utils/pwa.js';
import { Button } from '../ui/Button.jsx';

export function PwaBanners() {
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine
  );
  const [waitingReg, setWaitingReg] = useState(null);
  const [installPrompt, setInstallPrompt] = useState(null);
  const [installDismissed, setInstallDismissed] = useState(false);

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);

    const onBeforeInstall = (e) => {
      if (isStandaloneMode()) return;
      e.preventDefault();
      setInstallPrompt(e);
    };
    const onAppInstalled = () => {
      setInstallPrompt(null);
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onAppInstalled);

    let refreshing = false;
    const onControllerChange = () => {
      if (refreshing) return;
      refreshing = true;
      window.location.reload();
    };
    navigator.serviceWorker?.addEventListener('controllerchange', onControllerChange);

    registerServiceWorker({
      onUpdateAvailable: (reg) => setWaitingReg(reg),
    });

    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onAppInstalled);
      navigator.serviceWorker?.removeEventListener('controllerchange', onControllerChange);
    };
  }, []);

  async function handleInstall() {
    if (!installPrompt) return;
    await installPrompt.prompt();
    try {
      await installPrompt.userChoice;
    } catch {}
    setInstallPrompt(null);
  }

  return (
    <>
      {!isOnline && (
        <div
          role="status"
          className="flex items-center justify-center gap-2 border-b border-coral/35 bg-coral-soft px-4 py-2 text-xs font-semibold text-coral"
        >
          <WifiOff size={14} />
          <span>أنت غير متصل بالإنترنت حالياً — يتم عرض الواجهة المحفوظة حتى عودة الاتصال.</span>
        </div>
      )}

      {waitingReg && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-center gap-3 border-b border-line-amber bg-amber-soft/80 px-4 py-2 text-xs font-semibold text-amber"
        >
          <span className="inline-flex items-center gap-1.5">
            <RefreshCw size={14} />
            <span>يتوفّر تحديث جديد لتطبيق مِحْوَر.</span>
          </span>
          <Button
            size="sm"
            variant="primary"
            className="h-7 px-3 text-xs"
            onClick={() => activateWaitingWorker(waitingReg)}
          >
            تحديث الآن
          </Button>
        </div>
      )}

      {installPrompt && !installDismissed && !isStandaloneMode() && (
        <div className="fixed bottom-20 end-4 z-40 flex items-center gap-2.5 rounded-2xl border border-line-amber bg-surface/95 px-3.5 py-2.5 shadow-[var(--shadow-elevated)] backdrop-blur-md md:bottom-5">
          <Download size={16} className="shrink-0 text-amber" />
          <span className="text-xs font-semibold text-fg">ثبّت مِحْوَر كتطبيق على جهازك</span>
          <Button size="sm" variant="primary" className="h-7 px-2.5 text-[11px]" onClick={handleInstall}>
            تثبيت
          </Button>
          <button
            type="button"
            aria-label="إخفاء"
            onClick={() => setInstallDismissed(true)}
            className="rounded-md p-1 text-fg-tertiary hover:bg-elevated hover:text-fg cursor-pointer"
          >
            <X size={13} />
          </button>
        </div>
      )}
    </>
  );
}
