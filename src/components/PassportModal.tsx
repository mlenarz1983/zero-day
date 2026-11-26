import { ALL_TRAILS } from '../data/trails';
import { listRegisterNotes } from '../engine/storage';
import type { PassportRecord } from '../types/game';

interface Props {
  passport: Record<string, PassportRecord>;
  onClose: () => void;
}

export function PassportModal({ passport, onClose }: Props) {
  const notes = listRegisterNotes();

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="passport-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-sheet">
        <div className="modal-header">
          <div>
            <span className="stamp-tag stamp-accent" style={{ marginBottom: '0.3rem' }}>
              Personal Field Archive
            </span>
            <h2 id="passport-title">Trail Passport &amp; Shelter Register</h2>
          </div>
          <button type="button" className="btn btn-sm" onClick={onClose}>
            Close
          </button>
        </div>

        <div className="section-label">7-Trail Stamp Book</div>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(175px, 1fr))',
            gap: '0.55rem',
            marginBottom: '1.15rem',
          }}
        >
          {ALL_TRAILS.map((t) => {
            const rec = passport[t.id];
            return (
              <div
                key={t.id}
                className="stat-box"
                style={{
                  borderStyle: rec ? 'solid' : 'dashed',
                  opacity: rec ? 1 : 0.65,
                }}
              >
                <div className="mono" style={{ fontWeight: 700, fontSize: '0.82rem' }}>
                  [{t.shortCode}] {t.name}
                </div>
                {rec ? (
                  <div className="mono" style={{ fontSize: '0.72rem', color: 'var(--ok)', marginTop: '0.2rem' }}>
                    STAMPED ×{rec.completions} · Best {rec.bestDays}d
                    <br />
                    &ldquo;{rec.lastTrailName}&rdquo;
                  </div>
                ) : (
                  <div className="mono" style={{ fontSize: '0.7rem', color: 'var(--ink-muted)', marginTop: '0.2rem' }}>
                    Unstamped
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <div className="section-label">Recent Local Shelter Register Notes ({notes.length})</div>
        <ul className="log-list" style={{ maxHeight: '220px' }}>
          {notes.slice(0, 15).map((n) => (
            <li key={n.id} className="log-item">
              <div className="log-item-head">
                <strong>{n.trailName}</strong> · {n.waypointName} · Day {n.day} · Seed {n.seed}
              </div>
              <div>&ldquo;{n.message}&rdquo;</div>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
