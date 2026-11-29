import { useEffect, useState } from 'react';
import { hapticTap } from '../engine/haptics';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export type InstallPlatform = 'ios' | 'macos-safari' | 'chromium' | 'other';

function detectStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  const mq = window.matchMedia?.('(display-mode: standalone)').matches;
  const iosStandalone = (window.navigator as Navigator & { standalone?: boolean }).standalone === true;
  return Boolean(mq || iosStandalone);
}

function detectPlatform(): InstallPlatform {
  if (typeof navigator === 'undefined') return 'other';
  const ua = navigator.userAgent || '';
  const isIOS =
    /iPad|iPhone|iPod/.test(ua) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (isIOS) return 'ios';
  const isSafari = /Safari/.test(ua) && !/Chrome|Chromium|Edg|CriOS|FxiOS/.test(ua);
  if (isSafari && /Macintosh/.test(ua)) return 'macos-safari';
  if (/Chrome|Chromium|Edg/.test(ua)) return 'chromium';
  return 'other';
}

export function useInstallPrompt() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isStandalone, setIsStandalone] = useState<boolean>(() => detectStandalone());
  const [platform] = useState<InstallPlatform>(() => detectPlatform());

  useEffect(() => {
    const mq = window.matchMedia?.('(display-mode: standalone)');
    const syncStandalone = () => setIsStandalone(detectStandalone());
    mq?.addEventListener?.('change', syncStandalone);

    function onBeforeInstall(e: Event) {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    }

    function onAppInstalled() {
      setDeferredPrompt(null);
      setIsStandalone(true);
    }

    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onAppInstalled);
    return () => {
      mq?.removeEventListener?.('change', syncStandalone);
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onAppInstalled);
    };
  }, []);

  async function triggerNativeInstall(): Promise<boolean> {
    if (!deferredPrompt) return false;
    await deferredPrompt.prompt();
    const choice = await deferredPrompt.userChoice;
    if (choice.outcome === 'accepted') {
      setDeferredPrompt(null);
      return true;
    }
    return false;
  }

  return {
    isStandalone,
    canNativeInstall: Boolean(deferredPrompt),
    platform,
    triggerNativeInstall,
  };
}

export function HelpModal({ onClose }: { onClose: () => void }) {
  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="help-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-sheet" style={{ maxWidth: '640px' }}>
        <div className="modal-header">
          <div>
            <span className="stamp-tag stamp-accent">QUICK FIELD GUIDE</span>
            <h2 id="help-modal-title" style={{ marginTop: '0.25rem' }}>
              How to Play ZERO DAY
            </h2>
          </div>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => {
              hapticTap();
              onClose();
            }}
          >
            Close
          </button>
        </div>

        <div className="help-steps">
          <div className="help-step">
            <span className="choice-num">1</span>
            <div>
              <strong>Pick a Trail &amp; Kit (15–20 Min Run)</strong>
              <p>
                Choose any of 7 real long-distance trails. Share the 6-character <strong>Trail Seed</strong> with a friend to hike the exact same weather and encounters.
              </p>
            </div>
          </div>

          <div className="help-step">
            <span className="choice-num">2</span>
            <div>
              <strong>Read Your Hiker &amp; Regional Map</strong>
              <p>
                Skip the spreadsheets—watch your hiker&rsquo;s posture, pack size, shoes, and expression. Tap the <strong>Regional Map</strong> anytime to open the full continent/island Atlas, Tramily locations, and elevation profile.
              </p>
            </div>
          </div>

          <div className="help-step">
            <span className="choice-num">3</span>
            <div>
              <strong>Budget Your 5-Day Dry Bag &amp; Funds</strong>
              <p>
                Your dry bag holds at most <strong>5 days of food</strong>. Use the inline <strong>Town Grocery</strong> basket to stock up before long stretches, adjust <strong>Pace &amp; Rations</strong> below <em>Hike On</em>, and take a <strong>Zero Day</strong> when your body or shoes are breaking down.
              </p>
            </div>
          </div>

          <div className="help-step">
            <span className="choice-num">4</span>
            <div>
              <strong>Survive Surprises &amp; Beat the Season Cutoff</strong>
              <p>
                Trail encounters and Camp Kitchen combos follow classic <em>Oregon Trail</em> uncertainty—you won&rsquo;t know the outcome until you commit. Reach the final terminus before winter closes the trail.
              </p>
            </div>
          </div>
        </div>

        <div className="help-footer-box mono">
          <div>
            <strong>Controls:</strong> Tap or click anywhere · Keys <code>1–3</code> answer encounters ·{' '}
            <code>Space</code> pauses travel · <code>Enter</code> arrives immediately ·{' '}
            <code>Esc</code> closes dialogs.
          </div>
          <div style={{ marginTop: '0.35rem' }}>
            <strong>Privacy &amp; Offline:</strong> 100% client-side. Progress auto-saves only in your browser—no accounts, no servers, no tracking.
          </div>
        </div>
      </div>
    </div>
  );
}

export function InstallModal({
  platform,
  canNativeInstall,
  onNativeInstall,
  onClose,
}: {
  platform: InstallPlatform;
  canNativeInstall: boolean;
  onNativeInstall: () => void;
  onClose: () => void;
}) {
  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="install-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-sheet" style={{ maxWidth: '540px' }}>
        <div className="modal-header">
          <div>
            <span className="stamp-tag stamp-accent">OFFLINE APP</span>
            <h2 id="install-modal-title" style={{ marginTop: '0.25rem' }}>
              Install ZERO DAY
            </h2>
          </div>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => {
              hapticTap();
              onClose();
            }}
          >
            Close
          </button>
        </div>

        <p style={{ marginTop: 0, fontSize: '0.94rem' }}>
          Install ZERO DAY to launch full-screen like a native app with full offline support and automatic updates.
        </p>

        {canNativeInstall && (
          <div style={{ marginBottom: '0.9rem' }}>
            <button
              type="button"
              className="btn btn-primary"
              style={{ width: '100%' }}
              onClick={() => {
                hapticTap();
                onNativeInstall();
              }}
            >
              Install App Now
            </button>
          </div>
        )}

        <div className="install-guide-list">
          <div className={`install-guide-item ${platform === 'ios' ? 'highlighted' : ''}`}>
            <strong>iPhone &amp; iPad (Safari)</strong>
            <span>
              Tap the <strong>Share</strong> button (square with up arrow) → choose{' '}
              <strong>Add to Home Screen</strong> → tap <strong>Add</strong>.
            </span>
          </div>

          <div className={`install-guide-item ${platform === 'macos-safari' ? 'highlighted' : ''}`}>
            <strong>Mac (Safari)</strong>
            <span>
              In the menu bar choose <strong>File → Add to Dock</strong>, then click <strong>Add</strong>.
            </span>
          </div>

          <div className={`install-guide-item ${platform === 'chromium' ? 'highlighted' : ''}`}>
            <strong>Android, Windows &amp; Mac (Chrome / Edge)</strong>
            <span>
              Open the browser menu (<strong>⋮</strong>) or address-bar install icon → choose{' '}
              <strong>Install app</strong> or <strong>Add to Home screen → Install</strong>.
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
