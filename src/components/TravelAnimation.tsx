import { useEffect, useMemo, useRef, useState } from 'react';
import { formatDayOfYear, formatMoney } from '../engine/simulation';
import { hapticTap } from '../engine/haptics';
import type { RunState, TrailConfig, Waypoint } from '../types/game';

interface Props {
  trail: TrailConfig;
  fromRun: RunState;
  toRun: RunState;
  fromWp: Waypoint;
  toWp: Waypoint;
  onComplete: () => void;
}

const BASE_DURATION_MS = 14500; // ~14.5 seconds Oregon-Trail-style march

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function fmtDelta(val: number, suffix = ''): string {
  const r = Math.round(val);
  if (r === 0) return '—';
  return `${r > 0 ? '+' : ''}${r}${suffix}`;
}

/**
 * 15-second Spartan Oregon-Trail-style traveling sequence between stops:
 * Animates the woodcut hiker striding across scrolling topo ridges while
 * live Day, Miles, Elevation, Body, Morale, Food, Water, Gear, and Funds update.
 */
export function TravelAnimation({ trail, fromRun, toRun, fromWp, toWp, onComplete }: Props) {
  const [progress, setProgress] = useState(0); // 0..1
  const [speed, setSpeed] = useState<1 | 2>(1);
  const [paused, setPaused] = useState(false);

  const progressRef = useRef(0);
  const speedRef = useRef<1 | 2>(1);
  const pausedRef = useRef(false);
  const finishedRef = useRef(false);

  speedRef.current = speed;
  pausedRef.current = paused;

  useEffect(() => {
    let raf = 0;
    let last = performance.now();

    function frame(now: number) {
      const dt = Math.min(0.08, (now - last) / 1000);
      last = now;
      if (!pausedRef.current && !finishedRef.current) {
        const next = Math.min(
          1,
          progressRef.current + (dt * 1000 * speedRef.current) / BASE_DURATION_MS
        );
        progressRef.current = next;
        setProgress(next);
        if (next >= 1) {
          finishedRef.current = true;
          window.setTimeout(() => onComplete(), 380);
          return;
        }
      }
      raf = requestAnimationFrame(frame);
    }

    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [onComplete]);

  // Keyboard / TV remote support: Space pauses, Enter skips ahead
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === ' ') {
        e.preventDefault();
        setPaused((p) => !p);
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (!finishedRef.current) {
          finishedRef.current = true;
          onComplete();
        }
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onComplete]);

  const legDist = Math.max(1, toWp.distance - fromWp.distance);
  const elevDiff = toWp.elevationFt - fromWp.elevationFt;
  const legDays = Math.max(1, toRun.day - fromRun.day);

  const curDist = Math.round(lerp(fromWp.distance, toWp.distance, progress));
  const curElev = Math.round(lerp(fromWp.elevationFt, toWp.elevationFt, progress));
  const curDay = Math.round(lerp(fromRun.day, toRun.day, progress));
  const curDayOfYear = Math.round(lerp(fromRun.dayOfYear, toRun.dayOfYear, progress));

  const curBody = Math.round(lerp(fromRun.body, toRun.body, progress));
  const curMorale = Math.round(lerp(fromRun.morale, toRun.morale, progress));
  const curFood = lerp(fromRun.foodDays, toRun.foodDays, progress);
  const curWater = Math.round(lerp(fromRun.water, toRun.water, progress));
  const curGear = Math.round(lerp(fromRun.gear, toRun.gear, progress));
  const curCash = Math.round(lerp(fromRun.cash, toRun.cash, progress));

  const dBody = toRun.body - fromRun.body;
  const dMorale = toRun.morale - fromRun.morale;
  const dFood = Math.round((toRun.foodDays - fromRun.foodDays) * 10) / 10;
  const dGear = toRun.gear - fromRun.gear;
  const dCash = toRun.cash - fromRun.cash;

  // Chronological trail dispatches revealed as the hiker walks (0%, 25%, 55%, 82%)
  const dispatches = useMemo(() => {
    const items: { at: number; text: string }[] = [
      {
        at: 0.04,
        text: `Breaking camp at ${fromWp.name} — ${legDist} ${trail.distanceUnit} ahead (${
          elevDiff >= 0 ? `▲ +${elevDiff.toLocaleString()} ft climb` : `▼ ${elevDiff.toLocaleString()} ft descent`
        }).`,
      },
      {
        at: 0.28,
        text:
          toRun.weather === 'Rain' || toRun.weather === 'Snow Squall' || toRun.weather === 'High Wind'
            ? `Weather turns rough (${toRun.weather}). Pack straps dig in (${fmtDelta(dBody)} Body, ${fmtDelta(dMorale)} Morale).`
            : `${toRun.weather} skies across ${toWp.region}. Steady rhythm (${fmtDelta(dGear, '%')} Shoes/Gear).`,
      },
      {
        at: 0.58,
        text:
          dCash < 0
            ? `Burned ${Math.abs(dFood).toFixed(1)}d rations & spent ${formatMoney(Math.abs(dCash), trail)} on bunk/food along the leg.`
            : `Cooked camp dinner & burned ${Math.abs(dFood).toFixed(1)}d of rations (${curFood.toFixed(1)}d left in pack).`,
      },
      {
        at: 0.84,
        text: `Closing in on ${toWp.name} (${toWp.elevationFt.toLocaleString()} ft) on Day ${toRun.day} (${formatDayOfYear(toRun.dayOfYear)}).`,
      },
    ];
    return items;
  }, [fromWp.name, legDist, trail, elevDiff, toRun.weather, toRun.day, toRun.dayOfYear, toWp.region, toWp.name, toWp.elevationFt, dBody, dMorale, dGear, dCash, dFood, curFood]);

  const activeDispatches = dispatches.filter((d) => progress >= d.at);
  const stridePhase = progress * 44;
  const legSwing = Math.sin(stridePhase) * 9;
  const bodyBob = Math.abs(Math.sin(stridePhase)) * 2.6;
  const scrollX = -((progress * 520) % 260);
  const secondsLeft = Math.max(
    0,
    Math.ceil(((1 - progress) * BASE_DURATION_MS) / (1000 * speed))
  );

  const ink = trail.theme.ink;
  const accent = trail.theme.accent;
  const stamp = trail.theme.stamp;
  const paper = trail.theme.paper;
  const paperDark = trail.theme.paperDark;

  return (
    <section className="spartan-card" aria-label="Hiking between stops">
      <div className="spartan-card-head">
        <div>
          <span className="stamp-tag stamp-accent">ON TRAIL · {toRun.weather}</span>
          <h2 className="spartan-title" style={{ marginTop: '0.3rem' }}>
            {fromWp.name} → {toWp.name}
          </h2>
        </div>
        <div className="mono" style={{ textAlign: 'right', fontSize: '0.8rem' }}>
          <strong>Day {curDay}</strong> ({formatDayOfYear(curDayOfYear)})
          <div style={{ color: 'var(--ink-muted)', fontSize: '0.72rem' }}>
            {curDist.toLocaleString()} {trail.distanceUnit} · {curElev.toLocaleString()} ft
          </div>
        </div>
      </div>

      {/* Animated Woodcut Trail March SVG */}
      <div className="vignette-frame" style={{ marginBottom: '0.75rem' }}>
        <svg className="vignette-svg" viewBox="0 0 640 155" preserveAspectRatio="xMidYMid slice">
          <rect width="640" height="155" fill={paper} />

          {/* Distant parallax contour mountains */}
          <g transform={`translate(${scrollX * 0.45}, 0)`}>
            {[0, 260, 520, 780].map((ox) => (
              <path
                key={ox}
                d={`M${ox} 118 L${ox + 58} 54 L${ox + 115} 92 L${ox + 182} 38 L${ox + 260} 118 Z`}
                fill={accent}
                fillOpacity="0.18"
                stroke={ink}
                strokeWidth="1.4"
                strokeLinejoin="round"
              />
            ))}
          </g>

          {/* Midground scrolling pines / trail markers */}
          <g transform={`translate(${scrollX}, 0)`}>
            {[0, 260, 520, 780].map((ox) => (
              <g key={ox}>
                <polygon points={`${ox + 44},84 ${ox + 34},118 ${ox + 54},118`} fill={ink} fillOpacity="0.72" />
                <polygon points={`${ox + 150},92 ${ox + 141},118 ${ox + 159},118`} fill={ink} fillOpacity="0.62" />
                {/* Trail blaze post scrolling past */}
                <rect x={ox + 215} y="96" width="6" height="24" fill={ink} />
                <rect x={ox + 216.5} y="99" width="3" height="9" fill={trail.theme.blaze} />
              </g>
            ))}
          </g>

          {/* Footpath ground */}
          <rect x="0" y="118" width="640" height="37" fill={paperDark} />
          <line x1="0" y1="118" x2="640" y2="118" stroke={ink} strokeWidth="2" />

          {/* Animated Woodcut Thru-Hiker marching from left toward destination */}
          <g transform={`translate(${90 + progress * 410}, ${74 - bodyBob})`}>
            {/* Backpack */}
            <rect x="-15" y="9" width="12" height="22" rx="3" fill={accent} stroke={ink} strokeWidth="2" />
            <line x1="-14" y1="15" x2="-4" y2="15" stroke={paper} strokeWidth="1.5" />
            {/* Head + brimmed trail hat */}
            <circle cx="3" cy="3" r="5" fill={ink} />
            <line x1="-3" y1="0" x2="10" y2="0" stroke={ink} strokeWidth="2" />
            {/* Torso */}
            <line x1="2" y1="8" x2="0" y2="27" stroke={ink} strokeWidth="3" strokeLinecap="round" />
            {/* Striding legs */}
            <line x1="0" y1="27" x2={legSwing} y2="45" stroke={ink} strokeWidth="2.8" strokeLinecap="round" />
            <line x1="0" y1="27" x2={-legSwing} y2="45" stroke={ink} strokeWidth="2.8" strokeLinecap="round" />
            {/* Trekking pole arm */}
            <line x1="2" y1="14" x2={12 - legSwing * 0.5} y2="24" stroke={ink} strokeWidth="2.2" strokeLinecap="round" />
            <line x1={12 - legSwing * 0.5} y1="24" x2={15 - legSwing * 0.7} y2="45" stroke={stamp} strokeWidth="1.8" strokeLinecap="round" />
          </g>

          {/* Destination cairn/signpost on right */}
          <g transform="translate(558, 92)">
            <rect x="0" y="0" width="5" height="28" fill={ink} />
            <polygon points="5,2 34,2 40,8 34,14 5,14" fill={stamp} stroke={ink} strokeWidth="1.4" />
          </g>

          {/* Live weather strokes */}
          {toRun.weather === 'Rain' && (
            <g stroke={ink} strokeWidth="1.1" strokeOpacity="0.35">
              {[50, 130, 210, 290, 370, 450, 530, 600].map((x) => (
                <line key={x} x1={x} y1="8" x2={x - 14} y2="54" />
              ))}
            </g>
          )}
          {toRun.weather === 'Snow Squall' && (
            <g fill="#ffffff" stroke={ink} strokeWidth="0.6">
              {[70, 160, 250, 340, 430, 520, 590].map((x, i) => (
                <circle key={x} cx={x} cy={22 + ((i * 23 + Math.round(progress * 90)) % 90)} r="2.6" />
              ))}
            </g>
          )}
        </svg>
      </div>

      {/* Progress Bar */}
      <div className="travel-progress-bar" aria-label={`Leg progress ${Math.round(progress * 100)}%`}>
        <div className="travel-progress-fill" style={{ width: `${Math.round(progress * 100)}%` }} />
      </div>

      {/* Live Ticking Body / Supplies / Funds Telemetry */}
      <div className="travel-live-grid">
        <div className="travel-cell">
          <span>BODY</span>
          <strong>{curBody}%</strong>
          <small className={dBody < 0 ? 'delta-neg' : 'delta-pos'}>{fmtDelta(dBody)}</small>
        </div>
        <div className="travel-cell">
          <span>MORALE</span>
          <strong>{curMorale}%</strong>
          <small className={dMorale < 0 ? 'delta-neg' : 'delta-pos'}>{fmtDelta(dMorale)}</small>
        </div>
        <div className="travel-cell">
          <span>FOOD</span>
          <strong>{curFood.toFixed(1)}d</strong>
          <small className="delta-neg">{dFood.toFixed(1)}d</small>
        </div>
        <div className="travel-cell">
          <span>WATER</span>
          <strong>{curWater}%</strong>
          <small>{toRun.water - fromRun.water >= 0 ? 'Refilled' : fmtDelta(toRun.water - fromRun.water, '%')}</small>
        </div>
        <div className="travel-cell">
          <span>SHOES/GEAR</span>
          <strong>{curGear}%</strong>
          <small className={dGear < 0 ? 'delta-neg' : 'delta-pos'}>{fmtDelta(dGear, '%')}</small>
        </div>
        <div className="travel-cell">
          <span>FUNDS</span>
          <strong>{formatMoney(curCash, trail)}</strong>
          <small className={dCash < 0 ? 'delta-neg' : ''}>
            {dCash === 0 ? 'No spend' : formatMoney(dCash, trail)}
          </small>
        </div>
      </div>

      {/* Chronological Trail Dispatch Feed */}
      <div className="travel-feed" aria-live="polite">
        {activeDispatches.map((item, i) => (
          <div key={i} className="travel-feed-line">
            <span className="mono" style={{ color: 'var(--stamp)', fontWeight: 700 }}>
              •
            </span>{' '}
            {item.text}
          </div>
        ))}
      </div>

      {/* Speed / Pause / Skip Bar */}
      <div className="travel-controls">
        <span className="mono" style={{ fontSize: '0.75rem', color: 'var(--ink-muted)' }}>
          {paused ? 'PAUSED' : `Hiking (${legDays}d leg · ~${secondsLeft}s)`}
        </span>
        <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => {
              hapticTap();
              setPaused((p) => !p);
            }}
          >
            {paused ? 'Resume' : 'Pause'}
          </button>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => {
              hapticTap();
              setSpeed((s) => (s === 1 ? 2 : 1));
            }}
          >
            Speed: {speed}x
          </button>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => {
              hapticTap();
              if (!finishedRef.current) {
                finishedRef.current = true;
                onComplete();
              }
            }}
          >
            Arrive Now →
          </button>
        </div>
      </div>
    </section>
  );
}
