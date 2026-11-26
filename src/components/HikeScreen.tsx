import { useState } from 'react';
import { ARCHETYPES, GEAR_ITEMS } from '../data/archetypes';
import {
  acceptTrailName,
  advanceLeg,
  formatMoney,
  performTownAction,
  resolveEventChoice,
  resolveMicroGame,
  scaleCurrency,
  vetoTrailName,
  type TownActionKind,
} from '../engine/simulation';
import { listRegisterNotes } from '../engine/storage';
import { hapticStamp, hapticTap } from '../engine/haptics';
import { TopoHeader } from './TopoHeader';
import { TrailVignette } from './TrailVignette';
import { FieldNoteModal } from './FieldNoteModal';
import { MicroGameModal } from './MicroGameModal';
import type { CampMode, PaceMode, RationMode, RunState, TrailConfig, Waypoint } from '../types/game';

interface Props {
  trail: TrailConfig;
  run: RunState;
  onUpdateRun: (next: RunState) => void;
  onOpenSaves: () => void;
  onExitToTitle: () => void;
}

export function HikeScreen({ trail, run, onUpdateRun, onOpenSaves, onExitToTitle }: Props) {
  const [inspectedWp, setInspectedWp] = useState<Waypoint | null>(null);
  const [customTrailName, setCustomTrailName] = useState('');

  const wp = trail.waypoints[run.waypointIndex];
  const nextWp = trail.waypoints[run.waypointIndex + 1];
  const arch = ARCHETYPES.find((a) => a.id === run.archetypeId) ?? ARCHETYPES[0];
  const notesHere = listRegisterNotes(trail.id).filter((n) => n.waypointId === wp.id);

  const resupplyCost = scaleCurrency(55, trail);
  const zeroCost = scaleCurrency(70, trail);
  const repairCost = scaleCurrency(85, trail);
  const clinicCost = scaleCurrency(45, trail);

  function setPace(pace: PaceMode) {
    hapticTap();
    onUpdateRun({ ...run, pace });
  }
  function setRations(rations: RationMode) {
    hapticTap();
    onUpdateRun({ ...run, rations });
  }
  function setCamp(camp: CampMode) {
    hapticTap();
    onUpdateRun({ ...run, camp });
  }

  function handleHikeNext() {
    hapticTap();
    onUpdateRun(advanceLeg(run));
  }

  function handleTown(action: TownActionKind) {
    hapticStamp();
    onUpdateRun(performTownAction(run, action));
  }

  return (
    <main className="page-wrap">
      <TopoHeader
        trail={trail}
        run={run}
        onSelectWaypoint={(selected) => {
          hapticTap();
          setInspectedWp(selected);
        }}
        onOpenSaves={onOpenSaves}
        onExitToTitle={onExitToTitle}
      />

      {/* Core 6-Stat Strip + Trail-Specific Signature Gauge */}
      <section className="stat-strip" aria-label="Hiker status meters">
        <div className={`stat-box ${run.body <= 25 ? 'stat-danger' : ''}`}>
          <div className="stat-head">
            <span>Body</span>
            <span className="stat-val">{run.body}%</span>
          </div>
          <div className="stat-bar">
            <div className={`stat-bar-fill ${run.body <= 30 ? 'low' : ''}`} style={{ width: `${run.body}%` }} />
          </div>
        </div>

        <div className={`stat-box ${run.morale <= 25 ? 'stat-danger' : ''}`}>
          <div className="stat-head">
            <span>Morale</span>
            <span className="stat-val">{run.morale}%</span>
          </div>
          <div className="stat-bar">
            <div className={`stat-bar-fill ${run.morale <= 30 ? 'low' : ''}`} style={{ width: `${run.morale}%` }} />
          </div>
        </div>

        <div className={`stat-box ${run.foodDays <= 1.2 ? 'stat-danger' : ''}`}>
          <div className="stat-head">
            <span>Food</span>
            <span className="stat-val">{run.foodDays.toFixed(1)}d</span>
          </div>
          <div className="stat-bar">
            <div
              className={`stat-bar-fill ${run.foodDays <= 1.5 ? 'low' : ''}`}
              style={{ width: `${Math.min(100, (run.foodDays / 7) * 100)}%` }}
            />
          </div>
        </div>

        <div className={`stat-box ${run.water <= 25 ? 'stat-danger' : ''}`}>
          <div className="stat-head">
            <span>Water</span>
            <span className="stat-val">{run.water}%</span>
          </div>
          <div className="stat-bar">
            <div className={`stat-bar-fill ${run.water <= 30 ? 'low' : ''}`} style={{ width: `${run.water}%` }} />
          </div>
        </div>

        <div className={`stat-box ${run.gear <= 25 ? 'stat-danger' : ''}`}>
          <div className="stat-head">
            <span>Shoes / Gear</span>
            <span className="stat-val">{run.gear}%</span>
          </div>
          <div className="stat-bar">
            <div className={`stat-bar-fill ${run.gear <= 30 ? 'low' : ''}`} style={{ width: `${run.gear}%` }} />
          </div>
        </div>

        <div className="stat-box">
          <div className="stat-head">
            <span>Funds</span>
            <span className="stat-val">{formatMoney(run.cash, trail)}</span>
          </div>
          <div className="mono" style={{ fontSize: '0.68rem', color: 'var(--ink-muted)', marginTop: '0.2rem' }}>
            Zeros: {run.zeroDaysTaken}
          </div>
        </div>

        <div className="stat-box" title={trail.signatureGauge.description}>
          <div className="stat-head">
            <span>{trail.signatureGauge.shortLabel}</span>
            <span className="stat-val">
              {run.specialGauge}
              {trail.signatureGauge.unit}
            </span>
          </div>
          <div className="stat-bar">
            <div
              className="stat-bar-fill stamp"
              style={{ width: `${(run.specialGauge / trail.signatureGauge.max) * 100}%` }}
            />
          </div>
        </div>
      </section>

      {/* Main Two-Column Stage */}
      <div className="hike-stage">
        <section className="zine-sheet">
          <TrailVignette
            trail={trail}
            waypoint={wp}
            weather={run.weather}
            biomeOverride={run.activeEvent?.biome}
          />

          {/* Organic Trail Name Offer */}
          {run.trailNameCandidate && (
            <div className="trail-name-offer">
              <div className="section-label" style={{ marginBottom: '0.35rem' }}>
                Trail Name Bestowed
              </div>
              <p style={{ margin: '0 0 0.55rem', fontSize: '0.95rem' }}>
                Hikers around camp have started calling you{' '}
                <strong>&ldquo;{run.trailNameCandidate.name}&rdquo;</strong> —{' '}
                <em>{run.trailNameCandidate.reason}</em>
              </p>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem', alignItems: 'center' }}>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => {
                    hapticStamp();
                    onUpdateRun(acceptTrailName(run));
                  }}
                >
                  Accept &ldquo;{run.trailNameCandidate.name}&rdquo; (+6 Morale)
                </button>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => {
                    hapticTap();
                    onUpdateRun(vetoTrailName(run));
                  }}
                >
                  Veto (Wait for Another)
                </button>
                <input
                  type="text"
                  className="seed-input"
                  style={{ width: '160px', textTransform: 'none', letterSpacing: 0, textAlign: 'left' }}
                  placeholder="Or write your own..."
                  value={customTrailName}
                  maxLength={22}
                  onChange={(e) => setCustomTrailName(e.target.value)}
                />
                {customTrailName.trim() && (
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => {
                      hapticStamp();
                      onUpdateRun(acceptTrailName(run, customTrailName));
                    }}
                  >
                    Use Custom
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Latest Outcome Banner */}
          {run.lastOutcome && (
            <div className={`outcome-banner ${run.lastOutcome.isWarning ? 'warning' : ''}`}>
              <div className="outcome-title">{run.lastOutcome.title}</div>
              <p className="outcome-text">{run.lastOutcome.text}</p>
              {run.lastOutcome.deltas.length > 0 && (
                <div className="delta-row">
                  {run.lastOutcome.deltas.map((d, i) => (
                    <span key={`${d}-${i}`} className="stamp-tag">
                      {d}
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ACTIVE EVENT DILEMMA vs. LEG TRAVEL CONTROLS */}
          {run.activeEvent ? (
            <article aria-label={run.activeEvent.title}>
              <span className="stamp-tag stamp-accent">
                {run.activeEvent.category} · On Trail
              </span>
              <h2 className="event-title">{run.activeEvent.title}</h2>
              <p className="event-body">{run.activeEvent.body}</p>
              {run.activeEvent.loreNote && (
                <aside className="lore-aside">Field Lore: {run.activeEvent.loreNote}</aside>
              )}
              <div className="choice-list">
                {run.activeEvent.choices.map((choice) => {
                  const needsCash = choice.requireCash && run.cash < choice.requireCash;
                  return (
                    <button
                      key={choice.id}
                      type="button"
                      className="choice-btn"
                      disabled={Boolean(needsCash)}
                      onClick={() => {
                        hapticTap();
                        onUpdateRun(resolveEventChoice(run, choice));
                      }}
                    >
                      <span className="choice-label">{choice.label}</span>
                      <span className="choice-sub">
                        {choice.sublabel || ''}
                        {needsCash
                          ? ` · Need ${formatMoney(choice.requireCash!, trail)}`
                          : choice.requireCash
                            ? ` · Requires ${formatMoney(choice.requireCash, trail)}`
                            : ''}
                      </span>
                    </button>
                  );
                })}
              </div>
            </article>
          ) : (
            <div>
              {/* Town / Resupply Stop Panel */}
              {wp.isResupply && (
                <div style={{ marginBottom: '0.9rem' }}>
                  <div className="section-label">Town Stop &amp; Resupply — {wp.name}</div>
                  <div className="town-actions">
                    <button
                      type="button"
                      className="btn btn-sm"
                      disabled={run.cash < resupplyCost}
                      onClick={() => handleTown('resupply')}
                    >
                      Resupply (+4d Food) · {formatMoney(resupplyCost, trail)}
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm"
                      disabled={run.cash < zeroCost}
                      onClick={() => handleTown('zero-day')}
                    >
                      Take Zero Day (+Body/+Morale) · {formatMoney(zeroCost, trail)}
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm"
                      disabled={run.cash < repairCost || run.gear >= 98}
                      onClick={() => handleTown('repair-gear')}
                    >
                      New Shoes / Repair (+35% Gear) · {formatMoney(repairCost, trail)}
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm"
                      disabled={run.cash < clinicCost || (run.body >= 95 && run.conditions.length === 0)}
                      onClick={() => handleTown('cure-body')}
                    >
                      Clinic &amp; Foot Care · {formatMoney(clinicCost, trail)}
                    </button>
                  </div>
                </div>
              )}

              {/* Trail Pacing Levers */}
              <div className="section-label">Leg Strategy</div>
              <div className="lever-grid">
                <div className="lever-group">
                  <div className="lever-title">Pace</div>
                  <div className="lever-pills">
                    {(
                      [
                        ['cruising', 'Cruising (Gentle)'],
                        ['steady', 'Steady Miles'],
                        ['crushing', 'Crushing 25+'],
                      ] as const
                    ).map(([val, label]) => (
                      <button
                        key={val}
                        type="button"
                        className={`lever-btn ${run.pace === val ? 'active' : ''}`}
                        onClick={() => setPace(val)}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="lever-group">
                  <div className="lever-title">Rations</div>
                  <div className="lever-pills">
                    {(
                      [
                        ['lean', 'Lean (Stretch)'],
                        ['normal', 'Normal'],
                        ['feast', 'Hiker Hunger'],
                      ] as const
                    ).map(([val, label]) => (
                      <button
                        key={val}
                        type="button"
                        className={`lever-btn ${run.rations === val ? 'active' : ''}`}
                        onClick={() => setRations(val)}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="lever-group">
                  <div className="lever-title">Overnight</div>
                  <div className="lever-pills">
                    {(
                      [
                        ['stealth', 'Stealth Camp'],
                        ['shelter', 'Shelter / Hut'],
                        ['town', 'Bunk / Inn'],
                      ] as const
                    ).map(([val, label]) => (
                      <button
                        key={val}
                        type="button"
                        className={`lever-btn ${run.camp === val ? 'active' : ''}`}
                        onClick={() => setCamp(val)}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Primary Hike Forward CTA */}
              {nextWp && (
                <div className="next-leg-box">
                  <div>
                    <div className="mono" style={{ fontSize: '0.72rem', color: 'var(--ink-muted)' }}>
                      NEXT LEG ({nextWp.distance - wp.distance} {trail.distanceUnit} ·{' '}
                      {nextWp.elevationFt >= wp.elevationFt ? '▲' : '▼'}{' '}
                      {Math.abs(nextWp.elevationFt - wp.elevationFt).toLocaleString()} ft net)
                    </div>
                    <strong style={{ fontFamily: 'var(--font-display)', fontSize: '1.15rem' }}>
                      {nextWp.name}
                    </strong>
                  </div>
                  <button
                    type="button"
                    className="btn btn-primary btn-lg"
                    onClick={handleHikeNext}
                  >
                    Hike On →
                  </button>
                </div>
              )}
            </div>
          )}
        </section>

        {/* Right Sidebar: Conditions, Shelter Register Notes, Field Log, Pack */}
        <aside className="sidebar-stack">
          {run.conditions.length > 0 && (
            <div className="zine-sheet" style={{ borderColor: 'var(--warn)', background: 'var(--warn-soft)' }}>
              <div className="section-label" style={{ color: 'var(--warn)' }}>
                Active Ailments
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
                {run.conditions.map((c) => (
                  <span key={c} className="stamp-tag stamp-warn">
                    {c}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Local Shelter Register at this Waypoint */}
          <div className="zine-sheet">
            <div className="section-label">Shelter Register Here</div>
            {notesHere.length > 0 ? (
              <div style={{ fontSize: '0.86rem', marginBottom: '0.6rem' }}>
                <strong>{notesHere[0].trailName}</strong> (Day {notesHere[0].day}): &ldquo;
                {notesHere[0].message}&rdquo;
              </div>
            ) : (
              <p className="mono" style={{ fontSize: '0.76rem', color: 'var(--ink-muted)', marginTop: 0 }}>
                Fresh page at {wp.name}. Open Field Note to read trail history or leave a note.
              </p>
            )}
            <button
              type="button"
              className="btn btn-sm"
              style={{ width: '100%' }}
              onClick={() => {
                hapticTap();
                setInspectedWp(wp);
              }}
            >
              Read Field Note &amp; Sign Register
            </button>
          </div>

          {/* Hike Log */}
          <div className="zine-sheet">
            <div className="section-label">Trail Log</div>
            <ul className="log-list">
              {run.log.map((entry, idx) => (
                <li key={`${entry.day}-${idx}`} className="log-item">
                  <div className="log-item-head">
                    Day {entry.day} · {entry.distance.toLocaleString()} {trail.distanceUnit} ·{' '}
                    {entry.waypointName}
                  </div>
                  <div>{entry.text}</div>
                </li>
              ))}
            </ul>
          </div>

          {/* Compact Pack & Trail Identity */}
          <div className="zine-sheet">
            <div className="section-label">Trail Name &amp; Kit</div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem', alignItems: 'center', marginBottom: '0.45rem' }}>
              {run.trailName ? (
                <span className="stamp-tag stamp-accent">Trail Name: &ldquo;{run.trailName}&rdquo;</span>
              ) : (
                <span className="stamp-tag">Trail Name: Unchristened</span>
              )}
              <span className="mono" style={{ fontSize: '0.74rem' }}>
                <strong>{arch.name}</strong>
              </span>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.3rem', marginBottom: '0.55rem' }}>
              {run.gearIds.map((gid) => {
                const g = GEAR_ITEMS.find((x) => x.id === gid);
                return g ? (
                  <span key={gid} className="stamp-tag">
                    {g.name}
                  </span>
                ) : null;
              })}
            </div>
            <p className="mono" style={{ fontSize: '0.72rem', color: 'var(--ink-muted)', margin: 0 }}>
              {trail.signatureGauge.label}: {trail.signatureGauge.description}
            </p>
          </div>
        </aside>
      </div>

      {/* Field Note & Shelter Register Modal */}
      {inspectedWp && (
        <FieldNoteModal
          trail={trail}
          waypoint={inspectedWp}
          run={run}
          onClose={() => setInspectedWp(null)}
        />
      )}

      {/* Optional 10-Second Tactile Micro-Game Modal */}
      {run.pendingMicroGame && (
        <MicroGameModal
          kind={run.pendingMicroGame.kind}
          contextText={run.pendingMicroGame.contextText}
          onFinish={(res) => onUpdateRun(resolveMicroGame(run, res))}
        />
      )}
    </main>
  );
}
