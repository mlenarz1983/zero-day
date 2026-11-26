import { useEffect, useRef, useState } from 'react';
import { hapticStamp, hapticTap, hapticWarn } from '../engine/haptics';
import type { MicroGameKind } from '../types/game';

interface Props {
  kind: MicroGameKind;
  contextText: string;
  onFinish: (result: 'perfect' | 'good' | 'miss' | 'skipped') => void;
}

const META: Record<
  MicroGameKind,
  { title: string; instruction: string; actionLabel: string; speed: number; targetCenter: number; goodHalf: number; perfectHalf: number }
> = {
  'river-ford': {
    title: 'River Ford Timing',
    instruction: 'Read the shallow gravel bar. Press once when the marker crosses the calm current window.',
    actionLabel: 'PLANT POLES & CROSS',
    speed: 1.15,
    targetCenter: 54,
    goodHalf: 16,
    perfectHalf: 6,
  },
  'bear-hang': {
    title: 'PCT Bear Hang Toss',
    instruction: 'Swing the rock sack and release cleanly over the 18-foot dead limb.',
    actionLabel: 'RELEASE LINE',
    speed: 1.25,
    targetCenter: 50,
    goodHalf: 15,
    perfectHalf: 6,
  },
  'temple-stamp': {
    title: '5:00 PM Nōkyōsho Stamp',
    instruction: 'Center the vermilion temple hanko cleanly onto your Nōkyōchō page.',
    actionLabel: 'PRESS STAMP',
    speed: 1.05,
    targetCenter: 52,
    goodHalf: 17,
    perfectHalf: 7,
  },
  'tarp-pitch': {
    title: 'Squall-Line Tarp Pitch',
    instruction: 'Drive the windward guyline stake tight before the gust hits.',
    actionLabel: 'STAKE IT DOWN',
    speed: 1.2,
    targetCenter: 48,
    goodHalf: 16,
    perfectHalf: 6,
  },
  'rowboat-crossing': {
    title: 'Arctic Lake Oar Stroke',
    instruction: 'Catch the wave trough cleanly to row straight across the glacial chop.',
    actionLabel: 'PULL OARS',
    speed: 1.1,
    targetCenter: 50,
    goodHalf: 16,
    perfectHalf: 6.5,
  },
};

/**
 * Optional 10-second single-button tactile micro-moment.
 * Works with touch tap, mouse click, Space/Enter, or TV remote OK button.
 */
export function MicroGameModal({ kind, contextText, onFinish }: Props) {
  const cfg = META[kind];
  const [pos, setPos] = useState(12);
  const [lockedResult, setLockedResult] = useState<'perfect' | 'good' | 'miss' | null>(null);
  const posRef = useRef(12);
  const dirRef = useRef(1);
  const lockedRef = useRef(false);

  useEffect(() => {
    let raf = 0;
    let last = performance.now();

    function tick(now: number) {
      if (lockedRef.current) return;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      let next = posRef.current + dirRef.current * dt * 88 * cfg.speed;
      if (next >= 96) {
        next = 96;
        dirRef.current = -1;
      } else if (next <= 4) {
        next = 4;
        dirRef.current = 1;
      }
      posRef.current = next;
      setPos(next);
      raf = requestAnimationFrame(tick);
    }

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [cfg.speed]);

  function lockIn() {
    if (lockedRef.current) return;
    lockedRef.current = true;
    const dist = Math.abs(posRef.current - cfg.targetCenter);
    const res: 'perfect' | 'good' | 'miss' =
      dist <= cfg.perfectHalf ? 'perfect' : dist <= cfg.goodHalf ? 'good' : 'miss';
    if (res === 'perfect') hapticStamp();
    else if (res === 'good') hapticTap();
    else hapticWarn();
    setLockedResult(res);
    window.setTimeout(() => onFinish(res), 650);
  }

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        lockIn();
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="micro-title">
      <div className="modal-sheet">
        <div className="modal-header">
          <div>
            <span className="stamp-tag stamp-accent" style={{ marginBottom: '0.3rem' }}>
              Trail Skill Check · 1-Tap / Enter / Space
            </span>
            <h2 id="micro-title">{cfg.title}</h2>
          </div>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => onFinish('skipped')}
            disabled={lockedResult !== null}
          >
            Skip (Auto)
          </button>
        </div>

        <p style={{ marginTop: 0 }}>{contextText}</p>
        <p className="mono" style={{ fontSize: '0.82rem', color: 'var(--ink-muted)' }}>
          {cfg.instruction}
        </p>

        <div className="micro-track" aria-hidden="true">
          <div
            className="micro-sweet-good"
            style={{
              left: `${cfg.targetCenter - cfg.goodHalf}%`,
              width: `${cfg.goodHalf * 2}%`,
            }}
          />
          <div
            className="micro-sweet-perfect"
            style={{
              left: `${cfg.targetCenter - cfg.perfectHalf}%`,
              width: `${cfg.perfectHalf * 2}%`,
            }}
          />
          <div className="micro-cursor" style={{ left: `${pos}%` }} />
        </div>

        {lockedResult ? (
          <div
            className="mono"
            style={{
              textAlign: 'center',
              fontWeight: 700,
              fontSize: '1.05rem',
              padding: '0.75rem',
              color: lockedResult === 'miss' ? 'var(--warn)' : 'var(--ok)',
            }}
          >
            {lockedResult === 'perfect'
              ? 'BULLSEYE — TEXTBOOK TRAIL CRAFT!'
              : lockedResult === 'good'
                ? 'SOLID — HELD YOUR LINE!'
                : 'OFF BALANCE — ROUGH LANDING!'}
          </div>
        ) : (
          <button
            type="button"
            className="btn btn-stamp btn-lg"
            style={{ width: '100%' }}
            onClick={lockIn}
            autoFocus
          >
            {cfg.actionLabel}
          </button>
        )}
      </div>
    </div>
  );
}
