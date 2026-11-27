import { useCallback, useEffect, useRef, useState } from 'react';
import { ARCHETYPES, GEAR_ITEMS } from '../data/archetypes';
import { getFoodName, MAX_FOOD_DAYS, type FoodItemId } from '../data/food';
import {
  acceptTrailName,
  advanceLeg,
  formatCoords,
  formatDayOfYear,
  formatMoney,
  performTownAction,
  resolveEventChoice,
  resolveMicroGame,
  restAtCamp,
  scaleCurrency,
  vetoTrailName,
  type TownActionKind,
} from '../engine/simulation';
import { hapticStamp, hapticTap } from '../engine/haptics';
import { TopoHeader } from './TopoHeader';
import { TrailVignette } from './TrailVignette';
import { TravelAnimation } from './TravelAnimation';
import { FieldNoteModal } from './FieldNoteModal';
import { FoodBagModal } from './FoodBagModal';
import { MicroGameModal } from './MicroGameModal';
import type { CampMode, PaceMode, RationMode, RunState, TrailConfig, Waypoint } from '../types/game';

interface Props {
  trail: TrailConfig;
  run: RunState;
  onUpdateRun: (next: RunState) => void;
  onOpenSaves: () => void;
  onExitToTitle: () => void;
}

interface ActiveMarch {
  fromRun: RunState;
  toRun: RunState;
  fromWp: Waypoint;
  toWp: Waypoint;
}

interface StatFlash {
  body?: number;
  morale?: number;
  food?: number;
  water?: number;
  gear?: number;
  cash?: number;
  special?: number;
  key: number;
}

/**
 * Spartan, unmistakable active hike screen:
 *  - Stark top ledger with live flashing delta pills whenever any stat changes
 *  - Clearly framed Action Zone ("YOUR ACTIONS · COMMITTED IMMEDIATELY · NO UNDO")
 *  - Instant rubber-stamp action receipt directly inside the Action Zone
 *  - Real 5-day Food Bag & Camp Kitchen + snappy 6.5s animated travel between stops
 */
export function HikeScreen({ trail, run, onUpdateRun, onOpenSaves, onExitToTitle }: Props) {
  const [march, setMarch] = useState<ActiveMarch | null>(null);
  const [showStrategy, setShowStrategy] = useState(false);
  const [showMapModal, setShowMapModal] = useState(false);
  const [showLogModal, setShowLogModal] = useState(false);
  const [showKitModal, setShowKitModal] = useState(false);
  const [showFoodModal, setShowFoodModal] = useState(false);
  const [inspectedWp, setInspectedWp] = useState<Waypoint | null>(null);
  const [customTrailName, setCustomTrailName] = useState('');
  const [actionReceipt, setActionReceipt] = useState<{ text: string; key: number } | null>(null);
  const [statFlash, setStatFlash] = useState<StatFlash | null>(null);

  const flashTimer = useRef<number | null>(null);

  const wp = trail.waypoints[run.waypointIndex];
  const nextWp = trail.waypoints[run.waypointIndex + 1];
  const arch = ARCHETYPES.find((a) => a.id === run.archetypeId) ?? ARCHETYPES[0];
  const daysLeft = Math.max(0, trail.seasonDeadlineDay - run.dayOfYear);
  const pctDone = Math.round((wp.distance / trail.totalDistance) * 100);
  const pantry = (run.pantry ?? []) as FoodItemId[];
  const alreadyRestedHere = run.lastRestedWaypointIndex === run.waypointIndex;

  const zeroCost = scaleCurrency(70, trail);
  const repairCost = scaleCurrency(85, trail);
  const clinicCost = scaleCurrency(45, trail);

  const commitRunWithFeedback = useCallback(
    (next: RunState, receiptMsg?: string) => {
      const flash: StatFlash = {
        body: next.body - run.body,
        morale: next.morale - run.morale,
        food: Math.round((next.foodDays - run.foodDays) * 10) / 10,
        water: next.water - run.water,
        gear: next.gear - run.gear,
        cash: next.cash - run.cash,
        special: next.specialGauge - run.specialGauge,
        key: Date.now(),
      };
      setStatFlash(flash);
      if (receiptMsg) {
        setActionReceipt({ text: receiptMsg, key: Date.now() });
      }
      if (flashTimer.current) window.clearTimeout(flashTimer.current);
      flashTimer.current = window.setTimeout(() => setStatFlash(null), 2600);
      onUpdateRun(next);
    },
    [onUpdateRun, run]
  );

  const handleStartMarch = useCallback(() => {
    if (!nextWp || march) return;
    hapticTap();
    setShowStrategy(false);
    setActionReceipt(null);
    const nextRun = advanceLeg(run);
    setMarch({
      fromRun: run,
      toRun: nextRun,
      fromWp: wp,
      toWp: nextWp,
    });
  }, [march, nextWp, run, wp]);

  const handleFinishMarch = useCallback(() => {
    setMarch((current) => {
      if (!current) return null;
      onUpdateRun(current.toRun);
      return null;
    });
  }, [onUpdateRun]);

  const handleTown = useCallback(
    (action: TownActionKind) => {
      hapticStamp();
      const next = performTownAction(run, action);
      if (next === run) return;
      const summary = next.lastOutcome
        ? `✓ COMMITTED: ${next.lastOutcome.title} (${next.lastOutcome.deltas.join(' · ')})`
        : '✓ ACTION COMMITTED';
      commitRunWithFeedback(next, summary);
    },
    [commitRunWithFeedback, run]
  );

  const handleRestAtCamp = useCallback(() => {
    hapticStamp();
    const next = restAtCamp(run);
    if (next === run) return;
    const summary = next.lastOutcome
      ? `✓ COMMITTED: ${next.lastOutcome.title} (${next.lastOutcome.deltas.join(' · ')})`
      : '✓ RESTED AT CAMP';
    commitRunWithFeedback(next, summary);
  }, [commitRunWithFeedback, run]);

  // Number key shortcuts (1-3) for Event dilemmas
  useEffect(() => {
    if (
      march ||
      run.pendingMicroGame ||
      showMapModal ||
      showLogModal ||
      showKitModal ||
      showFoodModal ||
      inspectedWp
    ) {
      return;
    }
    function onKey(e: KeyboardEvent) {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (run.activeEvent) {
        const idx = Number(e.key) - 1;
        if (idx >= 0 && idx < run.activeEvent.choices.length) {
          const c = run.activeEvent.choices[idx];
          if (!c.requireCash || run.cash >= c.requireCash) {
            e.preventDefault();
            hapticTap();
            const next = resolveEventChoice(run, c);
            commitRunWithFeedback(
              next,
              next.lastOutcome
                ? `✓ CHOSE: ${next.lastOutcome.title} (${next.lastOutcome.deltas.join(' · ')})`
                : undefined
            );
          }
        }
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [
    commitRunWithFeedback,
    inspectedWp,
    march,
    run,
    showFoodModal,
    showKitModal,
    showLogModal,
    showMapModal,
  ]);

  const setPace = (pace: PaceMode) => {
    hapticTap();
    onUpdateRun({ ...run, pace });
  };
  const setRations = (rations: RationMode) => {
    hapticTap();
    onUpdateRun({ ...run, rations });
  };
  const setCamp = (camp: CampMode) => {
    hapticTap();
    onUpdateRun({ ...run, camp });
  };

  function renderFlashBadge(val: number | undefined, suffix = '', isMoney = false) {
    if (!val || val === 0) return null;
    const text = isMoney
      ? `${val > 0 ? '+' : ''}${formatMoney(val, trail)}`
      : `${val > 0 ? '+' : ''}${val}${suffix}`;
    return (
      <span className={`ledger-delta-pill ${val > 0 ? 'pos' : 'neg'}`} key={statFlash?.key}>
        {text}
      </span>
    );
  }

  return (
    <main className="spartan-wrap">
      {/* 1. Spartan Top Bar */}
      <header className="spartan-topbar">
        <div className="spartan-topbar-title">
          <strong>{trail.shortCode}</strong>
          <span className="spartan-dot">·</span>
          <span>
            Day {run.day} ({formatDayOfYear(run.dayOfYear)})
          </span>
          <span className="spartan-dot">·</span>
          <span>
            {wp.distance.toLocaleString()}/{trail.totalDistance.toLocaleString()} {trail.distanceUnit}
          </span>
          {run.trailName && (
            <>
              <span className="spartan-dot">·</span>
              <span style={{ textDecoration: 'underline' }}>&ldquo;{run.trailName}&rdquo;</span>
            </>
          )}
        </div>
        <div className="spartan-topbar-nav">
          <button
            type="button"
            className="topo-topbar-btn"
            onClick={() => {
              hapticTap();
              setShowMapModal(true);
            }}
          >
            Topo Map
          </button>
          <button
            type="button"
            className="topo-topbar-btn"
            onClick={() => {
              hapticTap();
              setShowFoodModal(true);
            }}
          >
            Food Bag ({pantry.length})
          </button>
          <button
            type="button"
            className="topo-topbar-btn"
            onClick={() => {
              hapticTap();
              setShowLogModal(true);
            }}
          >
            Log
          </button>
          <button
            type="button"
            className="topo-topbar-btn"
            onClick={() => {
              hapticTap();
              setShowKitModal(true);
            }}
          >
            Kit
          </button>
          <button
            type="button"
            className="topo-topbar-btn"
            onClick={() => {
              hapticTap();
              onOpenSaves();
            }}
          >
            Pause
          </button>
          <button
            type="button"
            className="topo-topbar-btn"
            onClick={() => {
              hapticTap();
              onExitToTitle();
            }}
          >
            Trails
          </button>
        </div>
      </header>

      {/* 2. Slim Real-Time Trail Progress & GPS Ribbon */}
      <button
        type="button"
        className="spartan-progress-strip"
        onClick={() => {
          hapticTap();
          setShowMapModal(true);
        }}
        title="Open full elevation profile & GPS route map"
      >
        <div className="spartan-progress-meta">
          <span>
            Stop {run.waypointIndex + 1}/{trail.waypoints.length}: <strong>{wp.name}</strong> ({pctDone}%)
          </span>
          <span>
            {wp.elevationFt.toLocaleString()} ft · {formatCoords(wp.lat, wp.lon)} ·{' '}
            <span style={{ color: daysLeft <= 18 ? 'var(--warn)' : 'inherit' }}>
              {daysLeft}d left
            </span>
          </span>
        </div>
        <div className="spartan-progress-track">
          <div className="spartan-progress-fill" style={{ width: `${pctDone}%` }} />
        </div>
      </button>

      {/* 3. Stark Single-Row Stat Ledger with Live Delta Flashes */}
      {!march && (
        <section className="spartan-ledger" aria-label="Hiker vital stats">
          <div className={`ledger-cell ${run.body <= 28 ? 'danger' : ''} ${statFlash?.body ? 'flashing' : ''}`}>
            <span>BODY</span>
            <strong>{run.body}%</strong>
            {renderFlashBadge(statFlash?.body)}
          </div>
          <div className={`ledger-cell ${run.morale <= 28 ? 'danger' : ''} ${statFlash?.morale ? 'flashing' : ''}`}>
            <span>MORALE</span>
            <strong>{run.morale}%</strong>
            {renderFlashBadge(statFlash?.morale)}
          </div>
          <div className={`ledger-cell ${run.foodDays <= 1.2 ? 'danger' : ''} ${statFlash?.food ? 'flashing' : ''}`}>
            <span>FOOD (5d MAX)</span>
            <strong>
              {run.foodDays.toFixed(1)}/{MAX_FOOD_DAYS.toFixed(0)}d
            </strong>
            {renderFlashBadge(statFlash?.food, 'd')}
          </div>
          <div className={`ledger-cell ${run.water <= 28 ? 'danger' : ''} ${statFlash?.water ? 'flashing' : ''}`}>
            <span>WATER</span>
            <strong>{run.water}%</strong>
            {renderFlashBadge(statFlash?.water, '%')}
          </div>
          <div className={`ledger-cell ${run.gear <= 28 ? 'danger' : ''} ${statFlash?.gear ? 'flashing' : ''}`}>
            <span>SHOES</span>
            <strong>{run.gear}%</strong>
            {renderFlashBadge(statFlash?.gear, '%')}
          </div>
          <div className={`ledger-cell ${statFlash?.cash ? 'flashing' : ''}`}>
            <span>FUNDS</span>
            <strong>{formatMoney(run.cash, trail)}</strong>
            {renderFlashBadge(statFlash?.cash, '', true)}
          </div>
          <div className={`ledger-cell ${statFlash?.special ? 'flashing' : ''}`} title={trail.signatureGauge.description}>
            <span>{trail.signatureGauge.shortLabel}</span>
            <strong>
              {run.specialGauge}
              {trail.signatureGauge.unit}
            </strong>
            {renderFlashBadge(statFlash?.special)}
          </div>
        </section>
      )}

      {/* Active Ailment Alert */}
      {!march && run.conditions.length > 0 && (
        <div className="spartan-alert" role="status">
          <strong>ACTIVE AILMENT:</strong> {run.conditions.join(' · ')} — Visit a town clinic or take a Zero Day.
        </div>
      )}

      {/* Organic Trail Name Ceremony */}
      {!march && run.trailNameCandidate && (
        <section className="trail-name-offer" aria-label="Trail name bestowed">
          <div className="section-label" style={{ marginBottom: '0.3rem' }}>
            Trail Name Bestowed
          </div>
          <p style={{ margin: '0 0 0.55rem', fontSize: '0.96rem' }}>
            Camp is calling you <strong>&ldquo;{run.trailNameCandidate.name}&rdquo;</strong> —{' '}
            <em>{run.trailNameCandidate.reason}</em>
          </p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem', alignItems: 'center' }}>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => {
                hapticStamp();
                commitRunWithFeedback(
                  acceptTrailName(run),
                  `✓ TRAIL NAME ACCEPTED: "${run.trailNameCandidate!.name}" (+6 Morale)`
                );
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
              style={{ width: '155px', textTransform: 'none', letterSpacing: 0, textAlign: 'left' }}
              placeholder="Custom name..."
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
                  commitRunWithFeedback(
                    acceptTrailName(run, customTrailName),
                    `✓ TRAIL NAME SET: "${customTrailName.trim()}"`
                  );
                }}
              >
                Use Custom
              </button>
            )}
          </div>
        </section>
      )}

      {/* 4. SINGLE FOCAL STAGE: Travel Animation OR Event Dilemma OR Stop Menu */}
      {march ? (
        <TravelAnimation
          trail={trail}
          fromRun={march.fromRun}
          toRun={march.toRun}
          fromWp={march.fromWp}
          toWp={march.toWp}
          onComplete={handleFinishMarch}
        />
      ) : run.activeEvent ? (
        <section className="spartan-card" aria-label={run.activeEvent.title}>
          <TrailVignette
            trail={trail}
            waypoint={wp}
            weather={run.weather}
            biomeOverride={run.activeEvent.biome}
          />
          <div style={{ display: 'flex', gap: '0.45rem', alignItems: 'center', marginBottom: '0.35rem' }}>
            <span className="stamp-tag stamp-accent">ON-TRAIL ENCOUNTER</span>
            <span className="stamp-tag">{run.activeEvent.category}</span>
          </div>
          <h2 className="event-title">{run.activeEvent.title}</h2>
          <p className="event-body">{run.activeEvent.body}</p>
          {run.activeEvent.loreNote && (
            <aside className="lore-aside">{run.activeEvent.loreNote}</aside>
          )}

          {/* Stark Framed Action Zone */}
          <div className="action-zone">
            <div className="action-zone-bar">
              <span>▸ MAKE YOUR DECISION (KEYS 1–{run.activeEvent.choices.length})</span>
              <span className="action-final-pill">FINAL · NO UNDO</span>
            </div>
            <div className="choice-list">
              {run.activeEvent.choices.map((choice, idx) => {
                const needsCash = choice.requireCash && run.cash < choice.requireCash;
                return (
                  <button
                    key={choice.id}
                    type="button"
                    className="spartan-choice-btn"
                    disabled={Boolean(needsCash)}
                    onClick={() => {
                      hapticTap();
                      const next = resolveEventChoice(run, choice);
                      commitRunWithFeedback(
                        next,
                        next.lastOutcome
                          ? `✓ COMMITTED: ${next.lastOutcome.title} (${next.lastOutcome.deltas.join(' · ')})`
                          : undefined
                      );
                    }}
                  >
                    <span className="choice-num">{idx + 1}</span>
                    <span className="choice-copy">
                      <span className="choice-label">{choice.label}</span>
                      <span className="choice-sub">
                        {choice.sublabel || ''}
                        {needsCash
                          ? ` · Need ${formatMoney(choice.requireCash!, trail)}`
                          : choice.requireCash
                            ? ` · Costs ${formatMoney(choice.requireCash, trail)}`
                            : ''}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </section>
      ) : (
        <section className="spartan-card" aria-label={`Stop menu for ${wp.name}`}>
          <div className="spartan-card-head">
            <div>
              <span className="stamp-tag">
                {wp.isResupply ? 'TRAIL TOWN / RESUPPLY' : wp.kind.toUpperCase()} · {wp.region}
              </span>
              <h2 className="spartan-title" style={{ marginTop: '0.3rem' }}>
                {wp.name}
              </h2>
            </div>
            <span className="stamp-tag">{run.weather}</span>
          </div>

          <TrailVignette trail={trail} waypoint={wp} weather={run.weather} />

          {/* Latest concise dispatch note */}
          {run.lastOutcome && (
            <div className={`outcome-banner ${run.lastOutcome.isWarning ? 'warning' : ''}`}>
              <p className="outcome-text" style={{ margin: 0 }}>
                <strong>{run.lastOutcome.title}:</strong> {run.lastOutcome.text}
              </p>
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

          {/* STARK, UNMISTAKABLE ACTION SECTION */}
          <div className="action-zone">
            <div className="action-zone-bar">
              <span>▸ YOUR ACTIONS AT {wp.name.toUpperCase()}</span>
              <span className="action-final-pill">COMMITTED IMMEDIATELY · NO UNDO</span>
            </div>

            {/* Instant Rubber-Stamp Receipt directly inside the Action Zone */}
            {actionReceipt && (
              <div className="committed-toast" key={actionReceipt.key} role="status" aria-live="polite">
                {actionReceipt.text}
              </div>
            )}

            <div className="choice-list">
              {/* Option 1: Always Hike On */}
              {nextWp && (
                <button
                  type="button"
                  className="spartan-choice-btn primary"
                  onClick={handleStartMarch}
                >
                  <span className="choice-num">1</span>
                  <span className="choice-copy">
                    <span className="choice-label">
                      Hike On → {nextWp.name}
                    </span>
                    <span className="choice-sub">
                      {nextWp.distance - wp.distance} {trail.distanceUnit} ·{' '}
                      {nextWp.elevationFt >= wp.elevationFt ? '▲ +' : '▼ '}
                      {Math.abs(nextWp.elevationFt - wp.elevationFt).toLocaleString()} ft · Pace:{' '}
                      {run.pace} · Rations: {run.rations}
                    </span>
                  </span>
                  <span className="action-cost-tag">DEPART →</span>
                </button>
              )}

              {/* Option 2: Real Food Bag / Town Grocery Resupply & Disgusting Combos */}
              <button
                type="button"
                className="spartan-choice-btn"
                onClick={() => {
                  hapticTap();
                  setShowFoodModal(true);
                }}
              >
                <span className="choice-num">2</span>
                <span className="choice-copy">
                  <span className="choice-label">
                    {wp.isResupply
                      ? 'Town Grocery & Food Bag (Stock Staples / Cook Combos)'
                      : 'Open Food Bag & Cook a Camp Combo'}
                  </span>
                  <span className="choice-sub">
                    Bag: {run.foodDays.toFixed(1)}/{MAX_FOOD_DAYS.toFixed(0)}d ·{' '}
                    {pantry.length > 0
                      ? pantry
                          .slice(0, 4)
                          .map((id) => getFoodName(id, trail.id))
                          .join(', ')
                      : 'Empty crumbs'}
                  </span>
                </span>
                <span className="action-cost-tag">
                  {wp.isResupply ? 'SHOP / COOK' : 'COOK'}
                </span>
              </button>

              {/* Town Choices vs. Wilderness Camp Rest */}
              {wp.isResupply ? (
                <>
                  <button
                    type="button"
                    className="spartan-choice-btn"
                    disabled={run.cash < zeroCost}
                    onClick={() => handleTown('zero-day')}
                  >
                    <span className="choice-num">3</span>
                    <span className="choice-copy">
                      <span className="choice-label">
                        Take a Zero Day (+22 Body, +20 Morale, Laundry &amp; Shower)
                      </span>
                      <span className="choice-sub">
                        {alreadyRestedHere
                          ? '✓ Already took a Zero here (can take a Double Zero)'
                          : '+1 Day · Cures active ailments · Irreversible'}
                      </span>
                    </span>
                    <span className="action-cost-tag">
                      -{formatMoney(zeroCost, trail)} · +1d
                    </span>
                  </button>

                  <button
                    type="button"
                    className="spartan-choice-btn"
                    disabled={run.cash < repairCost || run.gear >= 98}
                    onClick={() => handleTown('repair-gear')}
                  >
                    <span className="choice-num">4</span>
                    <span className="choice-copy">
                      <span className="choice-label">
                        Outfitter: Fresh Shoes &amp; Gear Tune-Up (+35% Shoes)
                      </span>
                      <span className="choice-sub">
                        {run.gear >= 98 ? '✓ Shoes & gear already at peak condition' : `Currently ${run.gear}% · Irreversible`}
                      </span>
                    </span>
                    <span className="action-cost-tag">
                      {run.gear >= 98 ? 'MAX' : `-${formatMoney(repairCost, trail)}`}
                    </span>
                  </button>

                  {run.conditions.length > 0 && (
                    <button
                      type="button"
                      className="spartan-choice-btn"
                      disabled={run.cash < clinicCost}
                      onClick={() => handleTown('cure-body')}
                    >
                      <span className="choice-num">!</span>
                      <span className="choice-copy">
                        <span className="choice-label">
                          Clinic &amp; Foot Care (Cure {run.conditions[0]}, +18 Body)
                        </span>
                        <span className="choice-sub">Irreversible town visit</span>
                      </span>
                      <span className="action-cost-tag">
                        -{formatMoney(clinicCost, trail)}
                      </span>
                    </button>
                  )}
                </>
              ) : (
                <button
                  type="button"
                  className="spartan-choice-btn"
                  disabled={run.foodDays < 0.7 || alreadyRestedHere}
                  onClick={handleRestAtCamp}
                >
                  <span className="choice-num">3</span>
                  <span className="choice-copy">
                    <span className="choice-label">
                      {alreadyRestedHere
                        ? '✓ Rested at This Camp'
                        : 'Camp Early & Rest (+14 Body, +10 Morale, Tape Feet)'}
                    </span>
                    <span className="choice-sub">
                      {alreadyRestedHere
                        ? 'Already rested here — time to hike on.'
                        : 'Free · +1 Day · Uses 0.7d food · Irreversible'}
                    </span>
                  </span>
                  <span className="action-cost-tag">
                    {alreadyRestedHere ? 'DONE' : '-0.7d FOOD · +1d'}
                  </span>
                </button>
              )}

              {/* Strategy Settings Toggle (Reversible Preferences) */}
              <button
                type="button"
                className="spartan-choice-btn"
                onClick={() => {
                  hapticTap();
                  setShowStrategy((s) => !s);
                }}
              >
                <span className="choice-num">{wp.isResupply ? '5' : '4'}</span>
                <span className="choice-copy">
                  <span className="choice-label">
                    {showStrategy ? 'Hide' : 'Adjust'} Pace, Rations &amp; Overnight Style
                  </span>
                  <span className="choice-sub">
                    {run.pace} pace · {run.rations} rations · {run.camp} camp (free to tweak)
                  </span>
                </span>
                <span className="action-cost-tag">{showStrategy ? 'CLOSE' : 'TWEAK'}</span>
              </button>

              {showStrategy && (
                <div className="lever-grid" style={{ margin: '0.2rem 0' }}>
                  <div className="lever-group">
                    <div className="lever-title">Pace</div>
                    <div className="lever-pills">
                      {(
                        [
                          ['cruising', 'Cruising'],
                          ['steady', 'Steady'],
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
                          ['lean', 'Lean'],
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
                          ['stealth', 'Stealth'],
                          ['shelter', 'Shelter/Hut'],
                          ['town', 'Bunk/Inn'],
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
              )}

              {/* Field Note & Shelter Register */}
              <button
                type="button"
                className="spartan-choice-btn"
                onClick={() => {
                  hapticTap();
                  setInspectedWp(wp);
                }}
              >
                <span className="choice-num">{wp.isResupply ? '6' : '5'}</span>
                <span className="choice-copy">
                  <span className="choice-label">
                    Read Field Note &amp; Sign Shelter Register
                  </span>
                  <span className="choice-sub">{wp.tag}</span>
                </span>
                <span className="action-cost-tag">INFO</span>
              </button>
            </div>
          </div>
        </section>
      )}

      {/* Town Grocery & Camp Kitchen Modal */}
      {showFoodModal && (
        <FoodBagModal
          trail={trail}
          run={run}
          isTown={Boolean(wp.isResupply)}
          onUpdateRun={(next, receipt) => commitRunWithFeedback(next, receipt)}
          onClose={() => setShowFoodModal(false)}
        />
      )}

      {/* Full Dual Topo Map & Elevation Profile Modal */}
      {showMapModal && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Topo Map and Elevation Profile"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowMapModal(false);
          }}
        >
          <div className="modal-sheet" style={{ maxWidth: '880px' }}>
            <div className="modal-header">
              <h2>
                {trail.name} — Topo &amp; GPS ({trail.waypoints.length} Stops)
              </h2>
              <button type="button" className="btn btn-sm" onClick={() => setShowMapModal(false)}>
                Close
              </button>
            </div>
            <TopoHeader
              trail={trail}
              run={run}
              onSelectWaypoint={(selected) => {
                setShowMapModal(false);
                setInspectedWp(selected);
              }}
              onOpenSaves={() => {
                setShowMapModal(false);
                onOpenSaves();
              }}
              onExitToTitle={() => {
                setShowMapModal(false);
                onExitToTitle();
              }}
            />
          </div>
        </div>
      )}

      {/* Trail Log Modal */}
      {showLogModal && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Trail Log"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowLogModal(false);
          }}
        >
          <div className="modal-sheet">
            <div className="modal-header">
              <h2>Trail Log ({run.log.length} Entries)</h2>
              <button type="button" className="btn btn-sm" onClick={() => setShowLogModal(false)}>
                Close
              </button>
            </div>
            <ul className="log-list" style={{ maxHeight: '60dvh' }}>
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
        </div>
      )}

      {/* Kit & Trail Identity Modal */}
      {showKitModal && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Pack and Trail Name"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowKitModal(false);
          }}
        >
          <div className="modal-sheet">
            <div className="modal-header">
              <h2>Trail Identity &amp; Kit</h2>
              <button type="button" className="btn btn-sm" onClick={() => setShowKitModal(false)}>
                Close
              </button>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem', marginBottom: '0.85rem' }}>
              <span className="stamp-tag stamp-accent">
                Trail Name: {run.trailName ? `"${run.trailName}"` : 'Unchristened'}
              </span>
              <span className="stamp-tag">{arch.name}</span>
              <span className="stamp-tag">Seed: {run.seed}</span>
              <span className="stamp-tag">Zero Days: {run.zeroDaysTaken}</span>
            </div>
            <div className="section-label">Equipped Outfitter Picks</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem', marginBottom: '1rem' }}>
              {run.gearIds.map((gid) => {
                const g = GEAR_ITEMS.find((x) => x.id === gid);
                return g ? (
                  <div key={gid} className="stat-box">
                    <strong>{g.name}</strong> ({g.weightOz} oz) — {g.description}
                  </div>
                ) : null;
              })}
            </div>
            <div className="section-label">Trail Signature Rule</div>
            <p className="mono" style={{ fontSize: '0.8rem', margin: 0 }}>
              <strong>{trail.signatureGauge.label}</strong>: {trail.signatureGauge.description}
            </p>
          </div>
        </div>
      )}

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
          onFinish={(res) => {
            const next = resolveMicroGame(run, res);
            commitRunWithFeedback(
              next,
              next.lastOutcome
                ? `✓ ${next.lastOutcome.title} (${next.lastOutcome.deltas.join(' · ')})`
                : undefined
            );
          }}
        />
      )}
    </main>
  );
}
