import { useState } from 'react';
import { formatCoords, formatDayOfYear, formatMoney } from '../engine/simulation';
import { addRegisterNote } from '../engine/storage';
import { hapticStamp, hapticTap } from '../engine/haptics';
import { TrailVignette } from './TrailVignette';
import type { RunState, TrailConfig } from '../types/game';

interface Props {
  trail: TrailConfig;
  run: RunState;
  onReplaySameTrail: () => void;
  onBackToTrails: () => void;
}

export function EndScreen({ trail, run, onReplaySameTrail, onBackToTrails }: Props) {
  const wp = trail.waypoints[run.waypointIndex];
  const [noteText, setNoteText] = useState(
    run.status === 'completed'
      ? `Finished in ${run.day} days with ${run.zeroDaysTaken} zeros! Never quit on a bad weather day.`
      : `Got off trail at ${wp.name} on Day ${run.day}. Coming back next season with better socks.`
  );
  const [savedRegister, setSavedRegister] = useState(false);
  const [copiedSeed, setCopiedSeed] = useState(false);

  const hikerLabel = run.trailName || 'Unnamed Hiker';
  const isWin = run.status === 'completed';

  function handleSaveEpitaph() {
    if (!noteText.trim() || savedRegister) return;
    hapticStamp();
    addRegisterNote({
      trailId: trail.id,
      waypointId: wp.id,
      waypointName: wp.name,
      trailName: hikerLabel,
      seed: run.seed,
      day: run.day,
      status: run.status === 'completed' ? 'completed' : run.status === 'fatal' ? 'fatal' : 'bailed',
      message: noteText.trim().slice(0, 180),
    });
    setSavedRegister(true);
  }

  function handleCopyChallenge() {
    hapticTap();
    const summary = `ZERO DAY — ${trail.name} | Seed: ${run.seed} | "${hikerLabel}" | ${
      isWin ? `THRU-HIKED in ${run.day} days` : `Bailed at ${wp.name} (${wp.distance} ${trail.distanceUnit})`
    }`;
    navigator.clipboard?.writeText(summary).catch(() => {});
    setCopiedSeed(true);
    window.setTimeout(() => setCopiedSeed(false), 2200);
  }

  return (
    <main className="page-wrap">
      <div className="zine-sheet" style={{ maxWidth: '760px', margin: '0 auto' }}>
        <div className={`end-stamp-banner ${isWin ? 'completed' : ''}`}>
          {isWin
            ? `THRU-HIKE COMPLETE · ${trail.shortCode}`
            : run.status === 'fatal'
              ? 'BACKCOUNTRY EVACUATION'
              : 'GOT OFF TRAIL'}
        </div>

        <h1 className="masthead-title" style={{ fontSize: 'clamp(1.7rem, 4vw, 2.4rem)', marginBottom: '0.35rem' }}>
          {trail.name} — &ldquo;{hikerLabel}&rdquo;
        </h1>
        <p className="mono" style={{ fontSize: '0.8rem', color: 'var(--ink-muted)', marginTop: 0 }}>
          {wp.name} · {formatCoords(wp.lat, wp.lon)} · Day {run.day} ({formatDayOfYear(run.dayOfYear)}) · Seed {run.seed}
        </p>

        <TrailVignette trail={trail} waypoint={wp} weather={run.weather} />

        <p style={{ fontSize: '1.08rem', marginBottom: '1rem' }}>{run.endReason}</p>

        <div className="stat-strip" style={{ marginBottom: '1.15rem' }}>
          <div className="stat-box">
            <div className="stat-head">
              <span>Distance</span>
              <span className="stat-val">
                {wp.distance.toLocaleString()} {trail.distanceUnit}
              </span>
            </div>
          </div>
          <div className="stat-box">
            <div className="stat-head">
              <span>Days / Zeros</span>
              <span className="stat-val">
                {run.day}d / {run.zeroDaysTaken}z
              </span>
            </div>
          </div>
          <div className="stat-box">
            <div className="stat-head">
              <span>Funds Left</span>
              <span className="stat-val">{formatMoney(run.cash, trail)}</span>
            </div>
          </div>
          <div className="stat-box">
            <div className="stat-head">
              <span>{trail.signatureGauge.shortLabel}</span>
              <span className="stat-val">
                {run.specialGauge}
                {trail.signatureGauge.unit}
              </span>
            </div>
          </div>
        </div>

        {/* Sign Local Shelter Register */}
        <div className="section-label">Sign the Local Shelter Register at {wp.name}</div>
        {savedRegister ? (
          <p className="stamp-tag stamp-ok" style={{ marginBottom: '1rem' }}>
            Recorded in your local Shelter Register — future runs on {trail.name} will find this note!
          </p>
        ) : (
          <div style={{ marginBottom: '1.15rem' }}>
            <textarea
              className="register-textarea"
              value={noteText}
              onChange={(e) => setNoteText(e.target.value)}
              maxLength={180}
              aria-label="Shelter register epitaph"
            />
            <div style={{ marginTop: '0.45rem' }}>
              <button type="button" className="btn btn-sm" onClick={handleSaveEpitaph}>
                Leave Note in Shelter Register
              </button>
            </div>
          </div>
        )}

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.6rem', justifyContent: 'space-between' }}>
          <button type="button" className="btn btn-sm" onClick={handleCopyChallenge}>
            {copiedSeed ? 'Copied Seed & Log!' : `Share Trail Seed (${run.seed})`}
          </button>
          <div style={{ display: 'flex', gap: '0.55rem', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn"
              onClick={() => {
                hapticTap();
                onReplaySameTrail();
              }}
            >
              Hike {trail.shortCode} Again
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                hapticTap();
                onBackToTrails();
              }}
            >
              Choose Next Trail →
            </button>
          </div>
        </div>
      </div>
    </main>
  );
}
