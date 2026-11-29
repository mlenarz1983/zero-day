import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ARCHETYPES, GEAR_ITEMS } from '../data/archetypes';
import { getFoodName, MAX_FOOD_DAYS, type FoodItemId } from '../data/food';
import {
  describeBody,
  describeGear,
  describeMorale,
  describePack,
  getHikerAct,
  getHikerMonologue,
} from '../data/story';
import {
  acceptTrailName,
  advanceLeg,
  estimateNextStretch,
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
import { LivingHiker } from './LivingHiker';
import { TrailMap } from './TrailMap';
import { TrailVignette } from './TrailVignette';
import { TravelAnimation } from './TravelAnimation';
import { FieldNoteModal } from './FieldNoteModal';
import { FoodBagDrawer } from './FoodBagModal';
import { MicroGameModal } from './MicroGameModal';
import type { CampMode, PaceMode, RationMode, RunState, TrailConfig, Waypoint } from '../types/game';

interface Props {
  trail: TrailConfig;
  run: RunState;
  onUpdateRun: (next: RunState) => void;
  onOpenSaves: () => void;
  onOpenHelp: () => void;
  onExitToTitle: () => void;
}

interface ActiveMarch {
  fromRun: RunState;
  toRun: RunState;
  fromWp: Waypoint;
  toWp: Waypoint;
}

interface StatFlash {
  food?: number;
  cash?: number;
  day?: number;
  key: number;
}

type PendingConfirm = 'zero-day' | 'repair-gear' | 'cure-body' | 'camp-rest' | null;

/**
 * Visual-First, Story-Driven Hike Screen:
 *  - Sticky Real-Numbers Bar: Funds, Dry Bag Food (0–5d), Day & Season Window, Progress — with live ghost previews
 *  - Always-Visible Regional Map Strip + 1-Tap Full-Trail Continental Atlas
 *  - Living Woodcut Hiker Hero Panel (pack bulk, posture fatigue, facial expression, inner monologue, human tells)
 *  - Organic Continuity Weave: Tramily Shelter Register margin notes & Looming Threat banner
 *  - Inline Town Grocery Basket & Culinary Roulette Camp Kitchen directly below the sticky bar
 *  - 2-step Before→After Confirm/Cancel on Town Services & Camp Rest
 *  - 1-tap Oregon Trail suspense on trail encounters (no stat-spoiling previews)
 */
export function HikeScreen({ trail, run, onUpdateRun, onOpenSaves, onOpenHelp, onExitToTitle }: Props) {
  const [march, setMarch] = useState<ActiveMarch | null>(null);
  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirm>(null);
  const [showFoodDrawer, setShowFoodDrawer] = useState(false);
  const [cartPreview, setCartPreview] = useState<{ cost: number; foodDays: number } | null>(null);
  const [showStrategy, setShowStrategy] = useState(false);
  const [showAtlas, setShowAtlas] = useState(false);
  const [showLogModal, setShowLogModal] = useState(false);
  const [showKitModal, setShowKitModal] = useState(false);
  const [inspectedWp, setInspectedWp] = useState<Waypoint | null>(null);
  const [customTrailName, setCustomTrailName] = useState('');
  const [actionReceipt, setActionReceipt] = useState<{ text: string; key: number } | null>(null);
  const [statFlash, setStatFlash] = useState<StatFlash | null>(null);

  const flashTimer = useRef<number | null>(null);

  const wp = trail.waypoints[run.waypointIndex];
  const nextWp = trail.waypoints[run.waypointIndex + 1];
  const arch = ARCHETYPES.find((a) => a.id === run.archetypeId) ?? ARCHETYPES[0];
  const daysLeft = Math.max(0, trail.seasonDeadlineDay - run.dayOfYear);
  const progressRatio = run.waypointIndex / Math.max(1, trail.waypoints.length - 1);
  const act = getHikerAct(progressRatio);
  const pantry = (run.pantry ?? []) as FoodItemId[];
  const alreadyRestedHere = run.lastRestedWaypointIndex === run.waypointIndex;

  const zeroCost = scaleCurrency(70, trail);
  const repairCost = scaleCurrency(85, trail);
  const clinicCost = scaleCurrency(45, trail);

  const forecast = useMemo(() => estimateNextStretch(run, trail), [run, trail]);

  // Compute live ghost-preview state when a Town Service, Camp Rest, or Grocery Cart is active
  const preview = useMemo(() => {
    if (cartPreview && (cartPreview.cost > 0 || cartPreview.foodDays > 0)) {
      return {
        cash: run.cash - cartPreview.cost,
        foodDays: Math.min(MAX_FOOD_DAYS, Math.round((run.foodDays + cartPreview.foodDays) * 10) / 10),
        day: run.day,
        body: run.body,
        morale: run.morale,
        gear: run.gear,
        conditions: run.conditions,
        label: 'Basket preview',
      };
    }
    if (pendingConfirm === 'zero-day') {
      return {
        cash: run.cash - zeroCost,
        foodDays: run.foodDays,
        day: run.day + 1,
        body: Math.min(100, run.body + 22),
        morale: Math.min(100, run.morale + 20),
        gear: run.gear,
        conditions: [],
        label: `Zero Day in ${wp.name}`,
      };
    }
    if (pendingConfirm === 'repair-gear') {
      return {
        cash: run.cash - repairCost,
        foodDays: run.foodDays,
        day: run.day,
        body: run.body,
        morale: Math.min(100, run.morale + 6),
        gear: Math.min(100, run.gear + 35),
        conditions: run.conditions,
        label: 'Outfitter Shoes & Gear',
      };
    }
    if (pendingConfirm === 'cure-body') {
      return {
        cash: run.cash - clinicCost,
        foodDays: run.foodDays,
        day: run.day,
        body: Math.min(100, run.body + 18),
        morale: run.morale,
        gear: run.gear,
        conditions: run.conditions.slice(1),
        label: 'Town Clinic Visit',
      };
    }
    if (pendingConfirm === 'camp-rest') {
      return {
        cash: run.cash,
        foodDays: Math.max(0, Math.round((run.foodDays - 0.7) * 10) / 10),
        day: run.day + 1,
        body: Math.min(100, run.body + 14),
        morale: Math.min(100, run.morale + 10),
        gear: run.gear,
        conditions: run.conditions,
        label: 'Camp Early & Rest',
      };
    }
    return null;
  }, [cartPreview, clinicCost, pendingConfirm, repairCost, run, wp.name, zeroCost]);

  // Human status tells (current vs preview)
  const currBodyState = describeBody(run.body, run.conditions);
  const currMoraleState = describeMorale(run.morale);
  const currPackState = describePack(run.foodDays);
  const currGearState = describeGear(run.gear);

  const prevBodyState = preview ? describeBody(preview.body, preview.conditions) : null;
  const prevMoraleState = preview ? describeMorale(preview.morale) : null;
  const prevPackState = preview ? describePack(preview.foodDays) : null;
  const prevGearState = preview ? describeGear(preview.gear) : null;

  const monologue = useMemo(() => getHikerMonologue(run, trail, wp), [run, trail, wp]);

  const commitRunWithFeedback = useCallback(
    (next: RunState, receiptMsg?: string) => {
      const flash: StatFlash = {
        food: Math.round((next.foodDays - run.foodDays) * 10) / 10,
        cash: next.cash - run.cash,
        day: next.day - run.day,
        key: Date.now(),
      };
      setStatFlash(flash);
      setPendingConfirm(null);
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
    setPendingConfirm(null);
    setShowFoodDrawer(false);
    setCartPreview(null);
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

  const executeTown = useCallback(
    (action: TownActionKind) => {
      hapticStamp();
      const next = performTownAction(run, action);
      if (next === run) return;
      const receipt =
        action === 'zero-day'
          ? `Zero Day in ${wp.name} · -${formatMoney(zeroCost, trail)} · Day ${next.day}`
          : action === 'repair-gear'
            ? `Fresh Outfitter Shoes & Kit · -${formatMoney(repairCost, trail)}`
            : `Treated at Clinic · -${formatMoney(clinicCost, trail)}`;
      commitRunWithFeedback(next, receipt);
    },
    [clinicCost, commitRunWithFeedback, repairCost, run, trail, wp.name, zeroCost]
  );

  const executeCampRest = useCallback(() => {
    hapticStamp();
    const next = restAtCamp(run);
    if (next === run) return;
    commitRunWithFeedback(next, `Rested in camp · -0.7d Food · Day ${next.day}`);
  }, [commitRunWithFeedback, run]);

  // Number key shortcuts (1-3) for Event dilemmas
  useEffect(() => {
    if (
      march ||
      run.pendingMicroGame ||
      showAtlas ||
      showLogModal ||
      showKitModal ||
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
            commitRunWithFeedback(next, next.lastOutcome?.title);
          }
        }
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [commitRunWithFeedback, inspectedWp, march, run, showAtlas, showKitModal, showLogModal]);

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

  const displayedFood = preview ? preview.foodDays : run.foodDays;
  const foodBarPct = Math.min(100, (run.foodDays / MAX_FOOD_DAYS) * 100);
  const previewFoodPct = Math.min(100, (displayedFood / MAX_FOOD_DAYS) * 100);
  const dayPreviewDiff = preview ? preview.day - run.day : 0;
  const cashPreviewDiff = preview ? preview.cash - run.cash : 0;

  return (
    <main className="spartan-wrap">
      {/* 1. Compact Header Nav */}
      <header className="spartan-topbar">
        <div className="spartan-topbar-title">
          <strong>{trail.shortCode}</strong>
          <span className="spartan-dot">·</span>
          <span>{act.label}</span>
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
              setShowAtlas(true);
            }}
          >
            Atlas
          </button>
          <button
            type="button"
            className="topo-topbar-btn"
            onClick={() => {
              hapticTap();
              setShowLogModal(true);
            }}
          >
            Journal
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
              onOpenHelp();
            }}
            aria-label="How to Play"
            title="How to Play"
          >
            ?
          </button>
          <button
            type="button"
            className="topo-topbar-btn"
            onClick={() => {
              hapticTap();
              onOpenSaves();
            }}
          >
            Saves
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

      {/* 2. STICKY REAL-NUMBERS BAR (Funds, Dry Bag Food, Day & Season Window — with live ghost preview) */}
      {!march && (
        <section className="sticky-real-bar" aria-label="Expedition budget and calendar">
          <div className={`real-cell ${run.cash <= scaleCurrency(90, trail) ? 'danger' : ''} ${cashPreviewDiff !== 0 ? 'ghosting' : ''}`}>
            <span className="real-cell-label">FUNDS</span>
            <strong className="real-cell-val">
              {formatMoney(run.cash, trail)}
              {cashPreviewDiff !== 0 && preview && (
                <em className="ghost-arrow"> → {formatMoney(preview.cash, trail)}</em>
              )}
            </strong>
            {renderFlashBadge(statFlash?.cash, '', true)}
          </div>

          <button
            type="button"
            className={`real-cell real-cell-btn ${run.foodDays <= 1.2 ? 'danger' : ''} ${preview && preview.foodDays !== run.foodDays ? 'ghosting' : ''} ${showFoodDrawer ? 'active-cell' : ''}`}
            onClick={() => {
              if (run.activeEvent) return;
              hapticTap();
              setPendingConfirm(null);
              setShowFoodDrawer((v) => !v);
            }}
            title="Toggle Dry Bag & Town Grocery"
          >
            <span className="real-cell-label">
              DRY BAG {showFoodDrawer ? '▴' : '▾'}
            </span>
            <strong className="real-cell-val">
              {run.foodDays.toFixed(1)}
              {preview && Math.abs(preview.foodDays - run.foodDays) >= 0.05 && (
                <em className="ghost-arrow"> → {preview.foodDays.toFixed(1)}</em>
              )}
              /{MAX_FOOD_DAYS.toFixed(0)}d
            </strong>
            <div className="mini-meter-track">
              <div className="mini-meter-fill" style={{ width: `${Math.min(foodBarPct, previewFoodPct)}%` }} />
              {preview && preview.foodDays > run.foodDays && (
                <div
                  className="mini-meter-ghost-add"
                  style={{
                    left: `${foodBarPct}%`,
                    width: `${Math.max(0, previewFoodPct - foodBarPct)}%`,
                  }}
                />
              )}
              {preview && preview.foodDays < run.foodDays && (
                <div
                  className="mini-meter-ghost-sub"
                  style={{
                    left: `${previewFoodPct}%`,
                    width: `${Math.max(0, foodBarPct - previewFoodPct)}%`,
                  }}
                />
              )}
            </div>
            {renderFlashBadge(statFlash?.food, 'd')}
          </button>

          <div className={`real-cell ${daysLeft <= 18 ? 'danger' : ''} ${dayPreviewDiff !== 0 ? 'ghosting' : ''}`}>
            <span className="real-cell-label">CALENDAR</span>
            <strong className="real-cell-val">
              Day {run.day}
              {dayPreviewDiff > 0 && preview && (
                <em className="ghost-arrow"> → {preview.day}</em>
              )}
              <small className="real-cell-sub">
                {' '}· {formatDayOfYear(run.dayOfYear)} ({daysLeft}d left)
              </small>
            </strong>
            {renderFlashBadge(statFlash?.day, 'd')}
          </div>

          <div className="real-cell">
            <span className="real-cell-label">MILEAGE</span>
            <strong className="real-cell-val">
              {wp.distance.toLocaleString()}/{trail.totalDistance.toLocaleString()} {trail.distanceUnit}
              <small className="real-cell-sub"> · {wp.elevationFt.toLocaleString()} ft</small>
            </strong>
          </div>
        </section>
      )}

      {/* 3. Always-Visible Illustrated Regional Map Strip (1-tap expands Full-Trail Atlas) */}
      {!march && (
        <TrailMap
          trail={trail}
          run={run}
          mode="strip"
          onExpandAtlas={() => {
            hapticTap();
            setShowAtlas(true);
          }}
        />
      )}

      {/* Organic / Earned Trail Name Proposal Banner */}
      {!march && !run.trailName && run.trailNameCandidate && (
        <div className="trail-name-banner" role="region" aria-label="Trail Name Proposal">
          <div style={{ flex: 1, minWidth: '220px' }}>
            <span className="stamp-tag stamp-accent">TRAIL NAME OFFERED</span>
            <h3 style={{ margin: '0.3rem 0 0.2rem', fontSize: '1.12rem' }}>
              The hikers at camp want to call you &ldquo;{run.trailNameCandidate.name}&rdquo;
            </h3>
            <p className="field-note-text" style={{ margin: 0 }}>
              {run.trailNameCandidate.reason}
            </p>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem', minWidth: '220px' }}>
            <div style={{ display: 'flex', gap: '0.45rem' }}>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => {
                  hapticStamp();
                  commitRunWithFeedback(
                    acceptTrailName(run, run.trailNameCandidate!.name),
                    `Trail Name: "${run.trailNameCandidate!.name}"`
                  );
                }}
              >
                Accept &ldquo;{run.trailNameCandidate.name}&rdquo;
              </button>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => {
                  hapticTap();
                  onUpdateRun(vetoTrailName(run));
                }}
              >
                Veto
              </button>
            </div>
            <div style={{ display: 'flex', gap: '0.35rem' }}>
              <input
                type="text"
                maxLength={20}
                value={customTrailName}
                onChange={(e) => setCustomTrailName(e.target.value)}
                placeholder="Or enter your own..."
                aria-label="Custom trail name"
                style={{
                  flex: 1,
                  padding: '0.28rem 0.45rem',
                  fontFamily: 'var(--font-mono)',
                  fontSize: '0.78rem',
                  border: '1.5px solid var(--ink)',
                  borderRadius: '2px',
                  background: '#fbf9f4',
                }}
              />
              <button
                type="button"
                className="btn btn-sm"
                disabled={!customTrailName.trim()}
                onClick={() => {
                  hapticStamp();
                  const chosen = customTrailName.trim();
                  commitRunWithFeedback(acceptTrailName(run, chosen), `Trail Name: "${chosen}"`);
                  setCustomTrailName('');
                }}
              >
                Claim
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 4. SINGLE FOCAL STAGE: Travel March OR On-Trail Encounter OR Stop Stage */}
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

          {/* Classic Oregon Trail 1-tap decisive choices (no stat-spoiling previews!) */}
          <div className="choice-list" style={{ marginTop: '0.85rem' }}>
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
                    commitRunWithFeedback(next, next.lastOutcome?.title);
                  }}
                >
                  <span className="choice-num">{idx + 1}</span>
                  <span className="choice-copy">
                    <span className="choice-label">{choice.label}</span>
                    {choice.sublabel && <span className="choice-sub">{choice.sublabel}</span>}
                  </span>
                  {choice.requireCash && (
                    <span className="action-cost-tag">
                      {needsCash
                        ? `Need ${formatMoney(choice.requireCash, trail)}`
                        : formatMoney(choice.requireCash, trail)}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </section>
      ) : (
        <section className="spartan-card" aria-label={`Stop menu for ${wp.name}`}>
          <div className="spartan-card-head">
            <div>
              <span className="stamp-tag">
                {wp.isResupply ? 'TRAIL TOWN' : wp.kind.toUpperCase()} · {wp.region}
              </span>
              <h2 className="spartan-title" style={{ marginTop: '0.28rem' }}>
                {wp.name}
              </h2>
            </div>
            <span className="stamp-tag">{run.weather}</span>
          </div>

          {/* VISUAL-FIRST LIVING HIKER HERO PANEL (Replaces % spreadsheets with a real human) */}
          <div className="hiker-hero-panel">
            <LivingHiker
              trail={trail}
              body={preview ? preview.body : run.body}
              morale={preview ? preview.morale : run.morale}
              foodDays={preview ? preview.foodDays : run.foodDays}
              gear={preview ? preview.gear : run.gear}
              weather={run.weather}
              conditions={preview ? preview.conditions : run.conditions}
              mode="portrait"
              previewing={Boolean(preview)}
            />
            <div className="hiker-hero-copy">
              <div className="hiker-identity-row">
                <strong>{run.trailName ? `"${run.trailName}"` : arch.name}</strong>
                {preview && <span className="preview-pill">Preview: {preview.label}</span>}
              </div>

              <p className="hiker-monologue">&ldquo;{monologue}&rdquo;</p>

              <div className="human-tells-grid">
                <div className="human-tell">
                  <span>BODY</span>
                  <strong className={`tone-${(prevBodyState ?? currBodyState).tone}`}>
                    {currBodyState.label}
                    {prevBodyState && prevBodyState.label !== currBodyState.label && (
                      <em> → {prevBodyState.label}</em>
                    )}
                  </strong>
                </div>
                <div className="human-tell">
                  <span>MIND</span>
                  <strong className={`tone-${(prevMoraleState ?? currMoraleState).tone}`}>
                    {currMoraleState.label}
                    {prevMoraleState && prevMoraleState.label !== currMoraleState.label && (
                      <em> → {prevMoraleState.label}</em>
                    )}
                  </strong>
                </div>
                <div className="human-tell">
                  <span>PACK</span>
                  <strong className={`tone-${(prevPackState ?? currPackState).tone}`}>
                    {currPackState.label}
                    {prevPackState && prevPackState.label !== currPackState.label && (
                      <em> → {prevPackState.label}</em>
                    )}
                  </strong>
                </div>
                <div className="human-tell">
                  <span>SHOES &amp; KIT</span>
                  <strong className={`tone-${(prevGearState ?? currGearState).tone}`}>
                    {currGearState.label}
                    {prevGearState && prevGearState.label !== currGearState.label && (
                      <em> → {prevGearState.label}</em>
                    )}
                  </strong>
                </div>
              </div>
            </div>
          </div>

          {/* Looming Multi-Leg Threat Warning Strip */}
          {run.activeThreat && (
            <div className={`threat-banner ${run.activeThreat.severity}`}>
              <strong>
                ▲ {run.activeThreat.severity === 'warning' ? 'IMMINENT' : 'AHEAD ON TRAIL'}:{' '}
                {run.activeThreat.title}
              </strong>
              <span>{run.activeThreat.detail}</span>
            </div>
          )}

          {/* Handwritten Tramily Shelter Register Margin Note */}
          {run.registerNote && (
            <aside className="register-margin-note" aria-label="Shelter register margin note">
              <div className="register-margin-eyebrow">PENCILED IN THE SHELTER REGISTER</div>
              <p>&ldquo;{run.registerNote.text}&rdquo;</p>
              <span className="register-margin-sig">— {run.registerNote.author}</span>
            </aside>
          )}

          {/* Latest concise dispatch note */}
          {run.lastOutcome && (
            <div className={`outcome-banner ${run.lastOutcome.isWarning ? 'warning' : ''}`}>
              <p className="outcome-text" style={{ margin: 0 }}>
                <strong>{run.lastOutcome.title}:</strong> {run.lastOutcome.text}
              </p>
            </div>
          )}

          {/* Receipt toast when player just completed a service */}
          {actionReceipt && (
            <div className="committed-toast" key={actionReceipt.key} role="status" aria-live="polite">
              ✓ {actionReceipt.text}
            </div>
          )}

          {/* INLINE TOWN GROCERY & CAMP KITCHEN DRAWER (Lives directly under sticky bar!) */}
          {showFoodDrawer && (
            <FoodBagDrawer
              trail={trail}
              run={run}
              isTown={Boolean(wp.isResupply)}
              forecast={forecast}
              onPreviewCart={setCartPreview}
              onUpdateRun={(next, receipt) => commitRunWithFeedback(next, receipt)}
              onClose={() => {
                setCartPreview(null);
                setShowFoodDrawer(false);
              }}
            />
          )}

          {/* TIER 1: PRIMARY DEPARTURE + ATTACHED COLLAPSIBLE STRATEGY PILL */}
          {nextWp && forecast && (
            <div className="depart-cluster">
              <button
                type="button"
                className="depart-cta"
                onClick={handleStartMarch}
              >
                <div className="depart-cta-copy">
                  <span className="depart-cta-eyebrow">CONTINUE HIKE</span>
                  <strong>Hike On → {nextWp.name}</strong>
                  <small>
                    {forecast.legDist} {trail.distanceUnit} ·{' '}
                    {forecast.elevDiff >= 0 ? '▲ +' : '▼ '}
                    {Math.abs(forecast.elevDiff).toLocaleString()} ft · ~{forecast.estDays}d · ~{forecast.estFoodBurn.toFixed(1)}d food
                    {forecast.estCampCost > 0 ? ` · -${formatMoney(forecast.estCampCost, trail)} bunk` : ''}
                  </small>
                  {forecast.nextResupplyWp && (
                    <small className={`resupply-foresight ${forecast.lowFoodWarning ? 'warn' : ''}`}>
                      {forecast.lowFoodWarning ? '⚠ Low food for ' : 'Next town: '}
                      <strong>{forecast.nextResupplyWp.name}</strong> ({forecast.distToResupply}{' '}
                      {trail.distanceUnit} · ~{forecast.estDaysToResupply}d · needs ~
                      {forecast.estFoodToResupply.toFixed(1)}d food)
                    </small>
                  )}
                </div>
                <span className="depart-arrow">→</span>
              </button>

              {/* Compact collapsible Strategy Pill directly attached to Hike On */}
              <button
                type="button"
                className="strategy-attach-bar"
                onClick={() => {
                  hapticTap();
                  setShowStrategy((s) => !s);
                }}
              >
                <span>
                  Pace &amp; Rations: <strong>{run.pace}</strong> · <strong>{run.rations}</strong> ·{' '}
                  <strong>{run.camp}</strong>
                </span>
                <span>{showStrategy ? 'Hide ▴' : 'Adjust ▾'}</span>
              </button>

              {showStrategy && (
                <div className="strategy-drawer strategy-attached">
                  <div className="lever-group">
                    <div className="lever-title">Pace</div>
                    <div className="lever-pills">
                      {(
                        [
                          ['cruising', 'Cruising'],
                          ['steady', 'Steady'],
                          ['crushing', 'Crushing'],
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
                          ['feast', 'Feast'],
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
            </div>
          )}

          {/* TIER 2: STOP SERVICES WITH LIVE STICKY-BAR & HIKER PREVIEW + TIGHT CONFIRM BAR */}
          <div className="services-zone">
            <div className="section-label" style={{ marginBottom: '0.5rem' }}>
              {wp.isResupply ? 'Town Services & Resupply' : 'Camp Actions'}
            </div>

            {pendingConfirm && (
              <div className="confirm-economics-box" role="alertdialog" aria-label="Confirm action">
                <div className="confirm-econ-top">
                  <div className="confirm-econ-title">
                    {pendingConfirm === 'zero-day' && `Take a Zero Day in ${wp.name}?`}
                    {pendingConfirm === 'repair-gear' && 'Replace Blown Shoes & Tune Gear?'}
                    {pendingConfirm === 'cure-body' && `Visit Town Clinic for ${run.conditions[0]}?`}
                    {pendingConfirm === 'camp-rest' && 'Camp Early & Rest Here?'}
                  </div>
                  <div className="confirm-econ-actions">
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => setPendingConfirm(null)}
                    >
                      Cancel
                    </button>
                    {pendingConfirm === 'zero-day' && (
                      <button
                        type="button"
                        className="btn btn-stamp btn-sm"
                        onClick={() => executeTown('zero-day')}
                      >
                        Confirm (-{formatMoney(zeroCost, trail)} · +1d)
                      </button>
                    )}
                    {pendingConfirm === 'repair-gear' && (
                      <button
                        type="button"
                        className="btn btn-stamp btn-sm"
                        onClick={() => executeTown('repair-gear')}
                      >
                        Confirm (-{formatMoney(repairCost, trail)})
                      </button>
                    )}
                    {pendingConfirm === 'cure-body' && (
                      <button
                        type="button"
                        className="btn btn-stamp btn-sm"
                        onClick={() => executeTown('cure-body')}
                      >
                        Confirm (-{formatMoney(clinicCost, trail)})
                      </button>
                    )}
                    {pendingConfirm === 'camp-rest' && (
                      <button
                        type="button"
                        className="btn btn-stamp btn-sm"
                        onClick={executeCampRest}
                      >
                        Confirm (-0.7d Food · +1d)
                      </button>
                    )}
                  </div>
                </div>
                <small className="mono" style={{ color: 'var(--ink-muted)' }}>
                  Projected Funds, Calendar, and Hiker relief are previewing above.
                </small>
              </div>
            )}

            <div className="service-grid">
              <button
                type="button"
                className={`service-tile ${showFoodDrawer ? 'armed' : ''}`}
                onClick={() => {
                  hapticTap();
                  setPendingConfirm(null);
                  setShowFoodDrawer((v) => !v);
                }}
              >
                <div className="service-tile-top">
                  <strong>{wp.isResupply ? 'Town Grocery & Dry Bag' : 'Dry Bag & Camp Kitchen'}</strong>
                  <span className="service-badge">
                    {run.foodDays.toFixed(1)}/{MAX_FOOD_DAYS.toFixed(0)}d
                  </span>
                </div>
                <small>
                  {wp.isResupply
                    ? 'Build your resupply basket or try camp culinary roulette'
                    : pantry.length > 0
                      ? `In bag: ${pantry.slice(0, 3).map((id) => getFoodName(id, trail.id)).join(', ')}`
                      : 'Open your dry bag'}
                </small>
              </button>

              {wp.isResupply ? (
                <>
                  <button
                    type="button"
                    className={`service-tile ${pendingConfirm === 'zero-day' ? 'armed' : ''}`}
                    disabled={run.cash < zeroCost}
                    onClick={() => {
                      hapticTap();
                      setShowFoodDrawer(false);
                      setCartPreview(null);
                      setPendingConfirm((p) => (p === 'zero-day' ? null : 'zero-day'));
                    }}
                  >
                    <div className="service-tile-top">
                      <strong>Take a Zero Day</strong>
                      <span className="service-badge">-{formatMoney(zeroCost, trail)} · +1d</span>
                    </div>
                    <small>
                      Real bed, laundry &amp; town food · heals ailments
                      {alreadyRestedHere ? ' (Double Zero)' : ''}
                    </small>
                  </button>

                  <button
                    type="button"
                    className={`service-tile ${pendingConfirm === 'repair-gear' ? 'armed' : ''}`}
                    disabled={run.cash < repairCost || run.gear >= 96}
                    onClick={() => {
                      hapticTap();
                      setShowFoodDrawer(false);
                      setCartPreview(null);
                      setPendingConfirm((p) => (p === 'repair-gear' ? null : 'repair-gear'));
                    }}
                  >
                    <div className="service-tile-top">
                      <strong>Outfitter Shoes &amp; Gear</strong>
                      <span className="service-badge">
                        {run.gear >= 96 ? 'FRESH' : `-${formatMoney(repairCost, trail)}`}
                      </span>
                    </div>
                    <small>Swap worn tread &amp; torn straps (now {currGearState.label.toLowerCase()})</small>
                  </button>

                  {run.conditions.length > 0 && (
                    <button
                      type="button"
                      className={`service-tile ${pendingConfirm === 'cure-body' ? 'armed' : ''}`}
                      disabled={run.cash < clinicCost}
                      onClick={() => {
                        hapticTap();
                        setShowFoodDrawer(false);
                        setCartPreview(null);
                        setPendingConfirm((p) => (p === 'cure-body' ? null : 'cure-body'));
                      }}
                    >
                      <div className="service-tile-top">
                        <strong>Town Clinic</strong>
                        <span className="service-badge">-{formatMoney(clinicCost, trail)}</span>
                      </div>
                      <small>Treat {run.conditions[0]} &amp; patch up legs</small>
                    </button>
                  )}
                </>
              ) : (
                <button
                  type="button"
                  className={`service-tile ${pendingConfirm === 'camp-rest' ? 'armed' : ''}`}
                  disabled={run.foodDays < 0.7 || alreadyRestedHere}
                  onClick={() => {
                    hapticTap();
                    setShowFoodDrawer(false);
                    setCartPreview(null);
                    setPendingConfirm((p) => (p === 'camp-rest' ? null : 'camp-rest'));
                  }}
                >
                  <div className="service-tile-top">
                    <strong>{alreadyRestedHere ? '✓ Rested Here' : 'Camp Early & Rest'}</strong>
                    <span className="service-badge">
                      {alreadyRestedHere ? 'DONE' : '-0.7d Food · +1d'}
                    </span>
                  </div>
                  <small>Pitch early, tape heels, dry socks &amp; catch your breath</small>
                </button>
              )}
            </div>
          </div>

          {/* Quiet Footer Link to Field Notes & Shelter Register */}
          <div className="utility-strip">
            <button
              type="button"
              className="utility-link-btn"
              onClick={() => {
                hapticTap();
                setInspectedWp(wp);
              }}
            >
              Read Field Note &amp; Shelter Register for {wp.name} ↗
            </button>
          </div>
        </section>
      )}

      {/* Full-Trail Continental / Island Atlas Modal */}
      {showAtlas && (
        <TrailMap
          trail={trail}
          run={run}
          mode="atlas"
          onSelectWaypoint={(selected) => {
            setShowAtlas(false);
            setInspectedWp(selected);
          }}
          onCloseAtlas={() => setShowAtlas(false)}
        />
      )}

      {/* Trail Journal Modal */}
      {showLogModal && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Trail Journal"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowLogModal(false);
          }}
        >
          <div className="modal-sheet">
            <div className="modal-header">
              <h2>Trail Journal ({run.log.length} Entries)</h2>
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
            commitRunWithFeedback(next, next.lastOutcome?.title);
          }}
        />
      )}
    </main>
  );
}
