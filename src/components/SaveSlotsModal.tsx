import { getTrail } from '../data/trails';
import { formatDayOfYear } from '../engine/simulation';
import { hapticTap } from '../engine/haptics';
import type { RunState } from '../types/game';

interface Props {
  savedRuns: RunState[];
  activeRunId?: string;
  onResume: (run: RunState) => void;
  onDelete: (runId: string) => void;
  onClose: () => void;
}

export function SaveSlotsModal({ savedRuns, activeRunId, onResume, onDelete, onClose }: Props) {
  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="saves-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-sheet">
        <div className="modal-header">
          <div>
            <span className="stamp-tag stamp-accent" style={{ marginBottom: '0.3rem' }}>
              Auto-Saved Offline (Up to 4 Concurrent Runs)
            </span>
            <h2 id="saves-title">Pause &amp; Save Slots</h2>
          </div>
          <button type="button" className="btn btn-sm" onClick={onClose}>
            Resume Current
          </button>
        </div>

        <p className="mono" style={{ fontSize: '0.78rem', color: 'var(--ink-muted)', marginTop: 0 }}>
          Every leg and choice auto-saves immediately to your device. Close the browser or switch
          trails anytime without losing progress.
        </p>

        {savedRuns.length === 0 ? (
          <p className="mono" style={{ fontSize: '0.85rem' }}>
            No saved hikes on this device yet. Pick a trail to start!
          </p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
            {savedRuns.map((s) => {
              const t = getTrail(s.trailId);
              const wp = t.waypoints[s.waypointIndex];
              const isCurrent = s.id === activeRunId;
              return (
                <div
                  key={s.id}
                  className="stat-box"
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '0.6rem',
                    padding: '0.75rem',
                    borderWidth: isCurrent ? '2.5px' : '1.5px',
                  }}
                >
                  <div>
                    <strong style={{ fontFamily: 'var(--font-display)', fontSize: '1.05rem' }}>
                      {t.name} {s.trailName ? `· "${s.trailName}"` : ''}
                    </strong>
                    <div className="mono" style={{ fontSize: '0.74rem', color: 'var(--ink-muted)' }}>
                      Day {s.day} ({formatDayOfYear(s.dayOfYear)}) · {wp.name} ({wp.distance}{' '}
                      {t.distanceUnit}) · Seed {s.seed} ·{' '}
                      {s.status === 'active' ? 'In Progress' : s.status.toUpperCase()}
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: '0.45rem' }}>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => {
                        hapticTap();
                        onResume(s);
                      }}
                    >
                      {isCurrent ? 'Continue' : 'Load'}
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => {
                        hapticTap();
                        onDelete(s.id);
                      }}
                    >
                      Delete
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
