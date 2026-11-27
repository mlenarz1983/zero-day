import { useEffect, useMemo, useRef, useState } from 'react';
import { describeBody, describeGear, describeMorale, describePack } from '../data/story';
import { formatDayOfYear, formatMoney } from '../engine/simulation';
import { hapticTap } from '../engine/haptics';
import { LivingHiker } from './LivingHiker';
import type { RunState, TrailConfig, Waypoint } from '../types/game';

interface Props {
  trail: TrailConfig;
  fromRun: RunState;
  toRun: RunState;
  fromWp: Waypoint;
  toWp: Waypoint;
  onComplete: () => void;
}

const BASE_DURATION_MS = 6500; // Snappy 6.5s animated march (3.2s at 2x)

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/**
 * Snappy 6.5-second Visual-First Travel Sequence:
 *  - Animates the Living Woodcut Hiker striding across scrolling topo ridges with live pack weight,
 *    posture hunch, weather gear, duct-taped shoes, and shifting facial expression.
 *  - Shows only real hiker numbers (Day, Miles, Elev, Food days, Funds) + human status shifts
 *    instead of raw percentage spreadsheets.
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
          window.setTimeout(() => onComplete(), 220);
          return;
        }
      }
      raf = requestAnimationFrame(frame);
    }

    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [onComplete]);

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

  const curDist = Math.round(lerp(fromWp.distance, toWp.distance, progress));
  const curElev = Math.round(lerp(fromWp.elevationFt, toWp.elevationFt, progress));
  const curDay = Math.round(lerp(fromRun.day, toRun.day, progress));
  const curDayOfYear = Math.round(lerp(fromRun.dayOfYear, toRun.dayOfYear, progress));

  const curBody = Math.round(lerp(fromRun.body, toRun.body, progress));
  const curMorale = Math.round(lerp(fromRun.morale, toRun.morale, progress));
  const curFood = lerp(fromRun.foodDays, toRun.foodDays, progress);
  const curGear = Math.round(lerp(fromRun.gear, toRun.gear, progress));
  const curCash = Math.round(lerp(fromRun.cash, toRun.cash, progress));

  const bodyState = describeBody(curBody, toRun.conditions);
  const moraleState = describeMorale(curMorale);
  const packState = describePack(curFood);
  const gearState = describeGear(curGear);

  const fromBodyLabel = describeBody(fromRun.body, fromRun.conditions).label;
  const toBodyLabel = describeBody(toRun.body, toRun.conditions).label;
  const fromMoraleLabel = describeMorale(fromRun.morale).label;
  const toMoraleLabel = describeMorale(toRun.morale).label;

  const dFood = Math.round((toRun.foodDays - fromRun.foodDays) * 10) / 10;
  const dCash = toRun.cash - fromRun.cash;

  const campLine = useMemo(() => {
    const raw = toRun.lastOutcome?.text ?? '';
    const idx = raw.indexOf('Camp ');
    return idx >= 0 ? raw.slice(idx) : null;
  }, [toRun.lastOutcome?.text]);

  const dispatches = useMemo(() => {
    const bodyShift =
      fromBodyLabel !== toBodyLabel ? `Body: ${fromBodyLabel} → ${toBodyLabel}` : `Body holding ${toBodyLabel.toLowerCase()}`;
    const moraleShift =
      fromMoraleLabel !== toMoraleLabel ? ` · Mind: ${fromMoraleLabel} → ${toMoraleLabel}` : '';
    return [
      {
        at: 0.02,
        text: `Breaking camp at ${fromWp.name} — ${legDist} ${trail.distanceUnit} (${
          elevDiff >= 0 ? `▲ +${elevDiff.toLocaleString()} ft` : `▼ ${elevDiff.toLocaleString()} ft`
        }).`,
      },
      {
        at: 0.32,
        text: `${toRun.weather} across ${toWp.region}: ${bodyShift}${moraleShift}${
          dCash < 0 ? ` · Spent ${formatMoney(Math.abs(dCash), trail)}` : ''
        }.`,
      },
      {
        at: 0.62,
        text:
          campLine ??
          `Ate ${Math.abs(dFood).toFixed(1)}d from the dry bag (${toRun.foodDays.toFixed(1)}d remaining).`,
      },
    ];
  }, [
    fromBodyLabel,
    toBodyLabel,
    fromMoraleLabel,
    toMoraleLabel,
    fromWp.name,
    legDist,
    trail,
    elevDiff,
    toRun.weather,
    toWp.region,
    dCash,
    campLine,
    dFood,
    toRun.foodDays,
  ]);

  const activeDispatches = dispatches.filter((d) => progress >= d.at);
  const stridePhase = progress * 40;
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

  const isStorm =
    toRun.weather === 'Rain' || toRun.weather === 'Snow Squall' || toRun.weather === 'High Wind';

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

      {/* Animated Woodcut Trail March with Living Hiker */}
      <div className="vignette-frame" style={{ marginBottom: '0.75rem' }}>
        <svg className="vignette-svg" viewBox="0 0 640 165" preserveAspectRatio="xMidYMid slice">
          <rect width="640" height="165" fill={isStorm ? paperDark : paper} />

          {/* Sun / Weather sky */}
          {toRun.weather === 'Heatwave' && (
            <circle cx="560" cy="30" r="18" fill={stamp} fillOpacity="0.8" />
          )}

          {/* Distant parallax contour mountains */}
          <g transform={`translate(${scrollX * 0.45}, 0)`}>
            {[0, 260, 520, 780].map((ox) => (
              <path
                key={ox}
                d={`M${ox} 122 L${ox + 58} 54 L${ox + 115} 94 L${ox + 182} 38 L${ox + 260} 122 Z`}
                fill={accent}
                fillOpacity="0.18"
                stroke={ink}
                strokeWidth="1.4"
                strokeLinejoin="round"
              />
            ))}
          </g>

          {/* Midground scrolling pines & trail blaze markers */}
          <g transform={`translate(${scrollX}, 0)`}>
            {[0, 260, 520, 780].map((ox) => (
              <g key={ox}>
                <polygon points={`${ox + 44},86 ${ox + 34},122 ${ox + 54},122`} fill={ink} fillOpacity="0.7" />
                <polygon points={`${ox + 150},94 ${ox + 141},122 ${ox + 159},122`} fill={ink} fillOpacity="0.58" />
                <rect x={ox + 215} y="100" width="6" height="24" fill={ink} />
                <rect x={ox + 216.5} y="103" width="3" height="9" fill={trail.theme.blaze} />
              </g>
            ))}
          </g>

          {/* Footpath ground */}
          <rect x="0" y="122" width="640" height="43" fill={paperDark} />
          <line x1="0" y1="122" x2="640" y2="122" stroke={ink} strokeWidth="2" />

          {/* Destination signpost */}
          <g transform="translate(566, 90)">
            <rect x="0" y="0" width="5" height="34" fill={ink} />
            <rect x="-12" y="4" width="32" height="12" fill={paper} stroke={ink} strokeWidth="1.4" />
            <text x="4" y="12.5" textAnchor="middle" fontFamily="IBM Plex Mono, monospace" fontSize="7" fontWeight="700" fill={ink}>
              STOP
            </text>
          </g>

          {/* Living Woodcut Hiker marching with real pack weight, fatigue & expression */}
          <g transform={`translate(${92 + progress * 410}, 78)`}>
            <LivingHiker
              trail={trail}
              body={curBody}
              morale={curMorale}
              foodDays={curFood}
              gear={curGear}
              weather={toRun.weather}
              conditions={toRun.conditions}
              mode="march"
              stridePhase={stridePhase}
            />
          </g>

          {/* Live weather streaks */}
          {toRun.weather === 'Rain' && (
            <g stroke={ink} strokeOpacity="0.34" strokeWidth="1.2">
              {[40, 100, 160, 220, 280, 340, 400, 460, 520, 580].map((x) => (
                <line key={x} x1={x} y1="10" x2={x - 16} y2="62" />
              ))}
            </g>
          )}
          {toRun.weather === 'Snow Squall' && (
            <g fill="#ffffff" stroke={ink} strokeOpacity="0.25" strokeWidth="0.6">
              {[50, 120, 190, 260, 330, 410, 480, 550].map((x, i) => (
                <circle key={x} cx={x} cy={22 + ((i * 23 + Math.round(progress * 60)) % 75)} r="2.6" />
              ))}
            </g>
          )}

          {/* Mini progress track embedded in footpath */}
          <line x1="22" y1="149" x2="618" y2="149" stroke={ink} strokeOpacity="0.22" strokeWidth="4" strokeLinecap="round" />
          <line
            x1="22"
            y1="149"
            x2={22 + progress * 596}
            y2="149"
            stroke={stamp}
            strokeWidth="4"
            strokeLinecap="round"
          />
          <text x="22" y="140" fontFamily="IBM Plex Mono, monospace" fontSize="8.5" fontWeight="700" fill={ink}>
            {fromWp.name}
          </text>
          <text x="618" y="140" textAnchor="end" fontFamily="IBM Plex Mono, monospace" fontSize="8.5" fontWeight="700" fill={ink}>
            {toWp.name}
          </text>
        </svg>
      </div>

      {/* Human State Tells + Real Hiker Numbers (Zero % Spreadsheet) */}
      <div className="march-human-strip">
        <div className="march-human-chip">
          <span>BODY</span>
          <strong className={`tone-${bodyState.tone}`}>{bodyState.label}</strong>
        </div>
        <div className="march-human-chip">
          <span>MIND</span>
          <strong className={`tone-${moraleState.tone}`}>{moraleState.label}</strong>
        </div>
        <div className="march-human-chip">
          <span>PACK</span>
          <strong className={`tone-${packState.tone}`}>{curFood.toFixed(1)}d ({packState.label})</strong>
        </div>
        <div className="march-human-chip">
          <span>SHOES</span>
          <strong className={`tone-${gearState.tone}`}>{gearState.label}</strong>
        </div>
        <div className="march-human-chip">
          <span>FUNDS</span>
          <strong>{formatMoney(curCash, trail)}</strong>
        </div>
      </div>

      {/* Chronological Trail Dispatches */}
      <div className="travel-dispatch-box" aria-live="polite">
        {activeDispatches.map((d, i) => (
          <p key={i} className="travel-dispatch-line">
            {d.text}
          </p>
        ))}
      </div>

      {/* Controls */}
      <div className="travel-controls">
        <span className="mono" style={{ fontSize: '0.75rem', color: 'var(--ink-muted)' }}>
          {paused ? 'Paused' : `Arriving in ~${secondsLeft}s`}
        </span>
        <div style={{ display: 'flex', gap: '0.45rem' }}>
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
            className={`btn btn-sm ${speed === 2 ? 'btn-primary' : ''}`}
            onClick={() => {
              hapticTap();
              setSpeed((s) => (s === 1 ? 2 : 1));
            }}
          >
            {speed === 2 ? '2× Fast' : '1× Pace'}
          </button>
          <button
            type="button"
            className="btn btn-stamp btn-sm"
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
