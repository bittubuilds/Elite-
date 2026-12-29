import React, { useState } from 'react';
import { Download, Smartphone } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { ModalSheet } from './ModalSheet';

interface PWAInstallButtonProps {
  variant?: 'compact' | 'card';
  onInstalled?: () => void;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  variant = 'compact',
  onInstalled,
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) return null;

  const handleInstallClick = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (accepted && onInstalled) onInstalled();
    } else {
      setShowGuide(true);
    }
  };

  if (variant === 'card') {
    return (
      <>
        <div className="flex flex-col gap-3 rounded-2xl border border-neutral-200 bg-white p-5 dark:border-[#303030] dark:bg-[#141414] sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <h3 className="text-sm font-semibold text-neutral-950 dark:text-white">
              Install ELITE TRACKER
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-neutral-500 dark:text-[#999999]">
              Add to your home screen for full-screen standalone launch and complete offline access.
            </p>
          </div>
          <button
            type="button"
            onClick={handleInstallClick}
            className="flex h-11 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-neutral-950 px-5 text-sm font-semibold text-white transition-all hover:bg-neutral-800 active:scale-[0.98] dark:bg-white dark:text-[#080808] dark:hover:bg-neutral-200"
          >
            {isInstallable ? (
              <>
                <Download className="h-4 w-4" />
                Install App
              </>
            ) : (
              <>
                <Smartphone className="h-4 w-4" />
                How to Install
              </>
            )}
          </button>
        </div>

        <ModalSheet
          open={showGuide}
          onClose={() => setShowGuide(false)}
          title="Install ELITE TRACKER"
          subtitle="Run as a standalone offline app on your device"
        >
          <div className="space-y-4 text-sm text-neutral-700 dark:text-[#999999]">
            {isIOS ? (
              <ol className="space-y-3 list-decimal pl-5">
                <li>
                  Tap the <span className="font-semibold text-neutral-950 dark:text-white">Share</span> button in the Safari toolbar.
                </li>
                <li>
                  Scroll down and select{' '}
                  <span className="font-semibold text-neutral-950 dark:text-white">Add to Home Screen</span>.
                </li>
                <li>
                  Tap <span className="font-semibold text-neutral-950 dark:text-white">Add</span> to launch ELITE full-screen.
                </li>
              </ol>
            ) : (
              <ol className="space-y-3 list-decimal pl-5">
                <li>
                  Open the browser menu (<span className="font-semibold text-neutral-950 dark:text-white">⋮</span> in Chrome on Android).
                </li>
                <li>
                  Tap <span className="font-semibold text-neutral-950 dark:text-white">Install app</span> or{' '}
                  <span className="font-semibold text-neutral-950 dark:text-white">Add to Home screen</span>.
                </li>
                <li>
                  Launch ELITE from your home screen — it works offline without browser controls.
                </li>
              </ol>
            )}
            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-2 h-11 w-full rounded-xl bg-neutral-950 text-sm font-semibold text-white dark:bg-white dark:text-[#080808]"
            >
              Done
            </button>
          </div>
        </ModalSheet>
      </>
    );
  }

  // Compact header/toolbar button (only show automatically when promptable or iOS)
  if (!isInstallable && !isIOS) return null;

  return (
    <>
      <button
        type="button"
        onClick={handleInstallClick}
        className="flex h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-neutral-300 px-3 text-xs font-medium text-neutral-900 transition-colors hover:bg-neutral-100 dark:border-[#303030] dark:text-white dark:hover:bg-[#1C1C1C]"
      >
        <Download className="h-3.5 w-3.5" />
        Install
      </button>
      <ModalSheet
        open={showGuide}
        onClose={() => setShowGuide(false)}
        title="Install on iPhone / iPad"
      >
        <div className="space-y-4 text-sm text-neutral-700 dark:text-[#999999]">
          <ol className="space-y-3 list-decimal pl-5">
            <li>Tap the Share button in Safari.</li>
            <li>Scroll down and tap Add to Home Screen.</li>
            <li>Tap Add to finish installation.</li>
          </ol>
          <button
            type="button"
            onClick={() => setShowGuide(false)}
            className="h-11 w-full rounded-xl bg-neutral-950 text-sm font-semibold text-white dark:bg-white dark:text-[#080808]"
          >
            Close
          </button>
        </div>
      </ModalSheet>
    </>
  );
};
