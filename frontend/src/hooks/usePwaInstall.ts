import { useEffect, useState } from 'react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const isStandalone = () =>
  window.matchMedia('(display-mode: standalone)').matches ||
  (navigator as Navigator & { standalone?: boolean }).standalone === true;

const isIos = () =>
  /iphone|ipad|ipod/i.test(navigator.userAgent) ||
  // iPadOS se présente comme un Mac avec écran tactile
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

// Capturé dès le chargement : l'événement peut arriver avant le montage du composant.
let capturedPrompt: BeforeInstallPromptEvent | null = null;
const listeners = new Set<(event: BeforeInstallPromptEvent | null) => void>();
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    capturedPrompt = event as BeforeInstallPromptEvent;
    listeners.forEach((listener) => listener(capturedPrompt));
  });
  window.addEventListener('appinstalled', () => {
    capturedPrompt = null;
    listeners.forEach((listener) => listener(null));
  });
}

/**
 * Gère l'installation de l'application (PWA).
 * - Android / Chrome / Edge : déclenche la fenêtre d'installation native.
 * - iOS : l'installation se fait via Safari > Partager > « Sur l'écran d'accueil »,
 *   on indique donc seulement qu'il faut afficher les instructions.
 */
export function usePwaInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(capturedPrompt);
  const [installed, setInstalled] = useState(isStandalone());

  useEffect(() => {
    const listener = (event: BeforeInstallPromptEvent | null) => {
      setDeferredPrompt(event);
      if (event === null) setInstalled(true);
    };
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }, []);

  const promptInstall = async () => {
    if (!deferredPrompt) return false;
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    capturedPrompt = null;
    setDeferredPrompt(null);
    return outcome === 'accepted';
  };

  const ios = isIos();
  return {
    installed,
    /** Installation native disponible (Android, Chrome/Edge desktop) */
    canPrompt: !installed && deferredPrompt !== null,
    /** iPhone / iPad non installé : afficher les instructions Safari */
    showIosHint: !installed && ios,
    promptInstall,
  };
}
