import { useEffect, useState } from 'react';
import { getTrail } from './data/trails';
import { generateTrailSeed, normalizeSeed } from './engine/rng';
import { createNewRun } from './engine/simulation';
import {
  deleteSavedRun,
  listPassportRecords,
  listSavedRuns,
  recordTrailCompletion,
  saveRun,
} from './engine/storage';
import { TitleScreen } from './components/TitleScreen';
import { PrepScreen } from './components/PrepScreen';
import { HikeScreen } from './components/HikeScreen';
import { EndScreen } from './components/EndScreen';
import { PassportModal } from './components/PassportModal';
import { SaveSlotsModal } from './components/SaveSlotsModal';
import { HelpModal, InstallModal, useInstallPrompt } from './components/HelpInstallModal';
import type { ArchetypeId, PassportRecord, RunState, TrailId, TrailTheme } from './types/game';

type Screen = 'title' | 'prep' | 'hike';

function applyTrailTheme(theme: TrailTheme | null) {
  const root = document.documentElement;
  if (!theme) {
    root.style.removeProperty('--paper');
    root.style.removeProperty('--paper-dark');
    root.style.removeProperty('--ink');
    root.style.removeProperty('--ink-muted');
    root.style.removeProperty('--accent');
    root.style.removeProperty('--accent-soft');
    root.style.removeProperty('--blaze');
    root.style.removeProperty('--stamp');
    return;
  }
  root.style.setProperty('--paper', theme.paper);
  root.style.setProperty('--paper-dark', theme.paperDark);
  root.style.setProperty('--ink', theme.ink);
  root.style.setProperty('--ink-muted', theme.inkMuted);
  root.style.setProperty('--accent', theme.accent);
  root.style.setProperty('--accent-soft', theme.accentSoft);
  root.style.setProperty('--blaze', theme.blaze);
  root.style.setProperty('--stamp', theme.stamp);
}

export default function App() {
  const [screen, setScreen] = useState<Screen>('title');
  const [selectedTrailId, setSelectedTrailId] = useState<TrailId>('at');
  const [seedInput, setSeedInput] = useState<string>(() => generateTrailSeed());
  const [activeRun, setActiveRun] = useState<RunState | null>(null);
  const [savedRuns, setSavedRuns] = useState<RunState[]>(() => listSavedRuns());
  const [passport, setPassport] = useState<Record<string, PassportRecord>>(() =>
    listPassportRecords()
  );
  const [showPassport, setShowPassport] = useState(false);
  const [showSaves, setShowSaves] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [showInstall, setShowInstall] = useState(false);

  const installPrompt = useInstallPrompt();

  // Dynamically shift the USGS Topo Zine paper/ink palette to match the active trail
  useEffect(() => {
    if (screen === 'title') {
      applyTrailTheme(null);
    } else if (screen === 'prep') {
      applyTrailTheme(getTrail(selectedTrailId).theme);
    } else if (screen === 'hike' && activeRun) {
      applyTrailTheme(getTrail(activeRun.trailId).theme);
    }
  }, [screen, selectedTrailId, activeRun]);

  // Keyboard arrow & Escape navigation across focusable controls
  useEffect(() => {
    function handleKeys(e: KeyboardEvent) {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }
      if (e.key === 'Escape') {
        if (showHelp) setShowHelp(false);
        else if (showInstall) setShowInstall(false);
        else if (showPassport) setShowPassport(false);
        else if (showSaves) setShowSaves(false);
        return;
      }
      if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp' && e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') {
        return;
      }
      const scope: ParentNode =
        document.querySelector('.modal-sheet') ?? document;
      const focusables = Array.from(
        scope.querySelectorAll<HTMLElement>(
          'button:not(:disabled), input:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])'
        )
      ).filter((el) => el.offsetParent !== null);

      if (focusables.length === 0) return;
      const idx = focusables.indexOf(document.activeElement as HTMLElement);
      const step = e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : -1;
      const nextIdx = idx === -1 ? 0 : (idx + step + focusables.length) % focusables.length;
      e.preventDefault();
      focusables[nextIdx].focus();
    }

    window.addEventListener('keydown', handleKeys);
    return () => window.removeEventListener('keydown', handleKeys);
  }, [showHelp, showInstall, showPassport, showSaves]);

  function handleSelectTrail(trailId: TrailId) {
    setSelectedTrailId(trailId);
    setScreen('prep');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function handleStartHike(archetypeId: ArchetypeId, gearIds: string[]) {
    const cleanSeed = normalizeSeed(seedInput);
    setSeedInput(cleanSeed);
    const run = createNewRun(selectedTrailId, archetypeId, gearIds, cleanSeed);
    setActiveRun(run);
    setSavedRuns(saveRun(run));
    setScreen('hike');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function handleUpdateRun(next: RunState) {
    setActiveRun(next);
    setSavedRuns(saveRun(next));

    // Record Trail Passport stamp immediately upon finishing a thru-hike
    if (next.status === 'completed' && activeRun?.status !== 'completed') {
      const updatedPassport = recordTrailCompletion(
        next.trailId,
        next.day,
        next.trailName || 'Unnamed Hiker',
        next.seed
      );
      setPassport(updatedPassport);
    }
  }

  function handleResumeRun(run: RunState) {
    setActiveRun(run);
    setSelectedTrailId(run.trailId);
    setScreen('hike');
    setShowSaves(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function handleDeleteRun(runId: string) {
    const nextSaves = deleteSavedRun(runId);
    setSavedRuns(nextSaves);
    if (activeRun?.id === runId) {
      setActiveRun(null);
      setScreen('title');
    }
  }

  async function handleInstallClick() {
    if (installPrompt.canNativeInstall) {
      await installPrompt.triggerNativeInstall();
    } else {
      setShowInstall(true);
    }
  }

  return (
    <div className="app-shell">
      {screen === 'title' && (
        <TitleScreen
          savedRuns={savedRuns}
          passport={passport}
          seedInput={seedInput}
          isStandalone={installPrompt.isStandalone}
          canNativeInstall={installPrompt.canNativeInstall}
          onChangeSeed={setSeedInput}
          onSelectTrail={handleSelectTrail}
          onResumeRun={handleResumeRun}
          onOpenPassport={() => setShowPassport(true)}
          onOpenSaves={() => setShowSaves(true)}
          onOpenHelp={() => setShowHelp(true)}
          onInstallClick={handleInstallClick}
        />
      )}

      {screen === 'prep' && (
        <PrepScreen
          trail={getTrail(selectedTrailId)}
          seed={seedInput}
          onChangeSeed={setSeedInput}
          onBack={() => setScreen('title')}
          onStartHike={handleStartHike}
        />
      )}

      {screen === 'hike' && activeRun && activeRun.status === 'active' && (
        <HikeScreen
          trail={getTrail(activeRun.trailId)}
          run={activeRun}
          onUpdateRun={handleUpdateRun}
          onOpenSaves={() => setShowSaves(true)}
          onOpenHelp={() => setShowHelp(true)}
          onExitToTitle={() => setScreen('title')}
        />
      )}

      {screen === 'hike' && activeRun && activeRun.status !== 'active' && (
        <EndScreen
          trail={getTrail(activeRun.trailId)}
          run={activeRun}
          onReplaySameTrail={() => {
            setSelectedTrailId(activeRun.trailId);
            setSeedInput(generateTrailSeed());
            setScreen('prep');
          }}
          onBackToTrails={() => setScreen('title')}
        />
      )}

      {showPassport && (
        <PassportModal passport={passport} onClose={() => setShowPassport(false)} />
      )}

      {showSaves && (
        <SaveSlotsModal
          savedRuns={savedRuns}
          activeRunId={activeRun?.id}
          onResume={handleResumeRun}
          onDelete={handleDeleteRun}
          onClose={() => setShowSaves(false)}
        />
      )}

      {showHelp && <HelpModal onClose={() => setShowHelp(false)} />}

      {showInstall && (
        <InstallModal
          platform={installPrompt.platform}
          canNativeInstall={installPrompt.canNativeInstall}
          onNativeInstall={async () => {
            const ok = await installPrompt.triggerNativeInstall();
            if (ok) setShowInstall(false);
          }}
          onClose={() => setShowInstall(false)}
        />
      )}
    </div>
  );
}
