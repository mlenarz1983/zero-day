import { useState } from 'react';
import { formatCoords } from '../engine/simulation';
import { addRegisterNote, listRegisterNotes } from '../engine/storage';
import { hapticStamp } from '../engine/haptics';
import type { RegisterNote, RunState, TrailConfig, Waypoint } from '../types/game';

interface Props {
  trail: TrailConfig;
  waypoint: Waypoint;
  run?: RunState;
  onClose: () => void;
}

export function FieldNoteModal({ trail, waypoint, run, onClose }: Props) {
  const [notes, setNotes] = useState<RegisterNote[]>(() =>
    listRegisterNotes(trail.id).filter((n) => n.waypointId === waypoint.id)
  );
  const [draft, setDraft] = useState('');
  const [signed, setSigned] = useState(false);

  const canSign = Boolean(run && run.status === 'active' && !signed);

  function handleSignRegister() {
    if (!run || !draft.trim()) return;
    hapticStamp();
    addRegisterNote({
      trailId: trail.id,
      waypointId: waypoint.id,
      waypointName: waypoint.name,
      trailName: run.trailName || 'Unnamed Hiker',
      seed: run.seed,
      day: run.day,
      status: 'passing',
      message: draft.trim().slice(0, 180),
    });
    setNotes(listRegisterNotes(trail.id).filter((n) => n.waypointId === waypoint.id));
    setDraft('');
    setSigned(true);
  }

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="field-note-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-sheet">
        <div className="modal-header">
          <div>
            <span className="stamp-tag stamp-accent" style={{ marginBottom: '0.35rem' }}>
              USGS Field Note · {waypoint.region}
            </span>
            <h2 id="field-note-title">{waypoint.name}</h2>
          </div>
          <button type="button" className="btn btn-sm" onClick={onClose}>
            Close
          </button>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem', marginBottom: '0.8rem' }}>
          <span className="stamp-tag">
            GPS: {formatCoords(waypoint.lat, waypoint.lon)}
          </span>
          <span className="stamp-tag">
            Elev: {waypoint.elevationFt.toLocaleString()} ft ({Math.round(waypoint.elevationFt * 0.3048).toLocaleString()} m)
          </span>
          <span className="stamp-tag">
            Mark: {waypoint.distance.toLocaleString()} {trail.distanceUnit}
          </span>
          {waypoint.isResupply && <span className="stamp-tag stamp-ok">Resupply / Town</span>}
        </div>

        <p className="mono" style={{ fontSize: '0.78rem', color: 'var(--ink-muted)', marginTop: 0 }}>
          {waypoint.tag}
        </p>

        <p style={{ fontSize: '1.02rem', marginBottom: '1.1rem' }}>{waypoint.fieldNote}</p>

        <div className="section-label">Local Shelter Register ({notes.length})</div>

        {notes.length === 0 ? (
          <p className="mono" style={{ fontSize: '0.8rem', color: 'var(--ink-muted)' }}>
            Blank page in the spiral notebook—no hiker notes recorded at this waypoint yet.
          </p>
        ) : (
          <ul className="log-list" style={{ maxHeight: '170px', marginBottom: '0.85rem' }}>
            {notes.map((n) => (
              <li key={n.id} className="log-item">
                <div className="log-item-head">
                  <strong>{n.trailName}</strong> · Day {n.day} · Seed {n.seed}
                  {n.status === 'bailed' ? ' · [BAILED HERE]' : n.status === 'fatal' ? ' · [EVAC]' : ''}
                </div>
                <div>"{n.message}"</div>
              </li>
            ))}
          </ul>
        )}

        {canSign && (
          <div style={{ marginTop: '0.75rem' }}>
            <label
              htmlFor="register-input"
              className="mono"
              style={{ display: 'block', fontSize: '0.76rem', marginBottom: '0.35rem' }}
            >
              Scribble a note for your future runs in this trail register:
            </label>
            <textarea
              id="register-input"
              className="register-textarea"
              placeholder="e.g. Spring is running cold. Mice chewed my snack bag. Push on!"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              maxLength={180}
            />
            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '0.5rem' }}>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={handleSignRegister}
                disabled={!draft.trim()}
              >
                Sign Register
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
