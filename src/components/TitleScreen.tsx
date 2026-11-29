import { ALL_TRAILS, getTrail } from '../data/trails';
import { generateTrailSeed } from '../engine/rng';
import { hapticTap } from '../engine/haptics';
import type { PassportRecord, RunState, TrailConfig, TrailId } from '../types/game';

interface Props {
  savedRuns: RunState[];
  passport: Record<string, PassportRecord>;
  seedInput: string;
  isStandalone: boolean;
  canNativeInstall: boolean;
  onChangeSeed: (seed: string) => void;
  onSelectTrail: (trailId: TrailId) => void;
  onResumeRun: (run: RunState) => void;
  onOpenPassport: () => void;
  onOpenSaves: () => void;
  onOpenHelp: () => void;
  onInstallClick: () => void;
}

function MiniElevationSpark({ trail }: { trail: TrailConfig }) {
  const w = 260;
  const h = 42;
  const maxE = Math.max(...trail.waypoints.map((wp) => wp.elevationFt), 1000);
  const minE = Math.min(...trail.waypoints.map((wp) => wp.elevationFt), 0);
  const span = Math.max(400, maxE - minE);

  const pts = trail.waypoints
    .map((wp) => {
      const x = 4 + (wp.distance / trail.totalDistance) * (w - 8);
      const y = h - 5 - ((wp.elevationFt - minE) / span) * (h - 11);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
  const area = `4,${h - 5} ${pts} ${w - 4},${h - 5}`;

  return (
    <svg className="trail-mini-elev" viewBox={`0 0 ${w} ${h}`} aria-hidden="true">
      <polygon points={area} fill={trail.theme.accent} fillOpacity="0.18" />
      <polyline
        points={pts}
        fill="none"
        stroke={trail.theme.accent}
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function TitleScreen({
  savedRuns,
  passport,
  seedInput,
  isStandalone,
  canNativeInstall,
  onChangeSeed,
  onSelectTrail,
  onResumeRun,
  onOpenPassport,
  onOpenSaves,
  onOpenHelp,
  onInstallClick,
}: Props) {
  const latestActive = savedRuns.find((r) => r.status === 'active');
  const completedCount = Object.keys(passport).length;

  return (
    <main className="page-wrap">
      <header className="zine-masthead">
        <div className="masthead-left">
          <img
            src="./favicon.svg"
            alt="ZERO DAY White Blaze Emblem"
            className="masthead-emblem"
            width={52}
            height={52}
          />
          <div>
            <h1 className="masthead-title">ZERO DAY</h1>
            <p className="masthead-sub">
              Long-Distance Thru-Hiking Field Sim · Offline Zine Edition · Real GPS &amp; Elevation
            </p>
          </div>
        </div>
        <div className="masthead-actions">
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => {
              hapticTap();
              onOpenHelp();
            }}
            aria-label="How to Play"
          >
            ? How to Play
          </button>
          {!isStandalone && (
            <button
              type="button"
              className={`btn btn-sm ${canNativeInstall ? 'btn-primary' : ''}`}
              onClick={() => {
                hapticTap();
                onInstallClick();
              }}
            >
              Install App
            </button>
          )}
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => {
              hapticTap();
              onOpenPassport();
            }}
          >
            Trail Passport ({completedCount}/7)
          </button>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => {
              hapticTap();
              onOpenSaves();
            }}
          >
            Saved Hikes ({savedRuns.length})
          </button>
        </div>
      </header>

      {latestActive && (
        <section className="resume-strip" aria-label="Resume saved hike">
          <div className="resume-meta">
            <strong>
              Resume: {getTrail(latestActive.trailId).name}{' '}
              {latestActive.trailName ? `("${latestActive.trailName}")` : ''}
            </strong>
            <small>
              Day {latestActive.day} ·{' '}
              {getTrail(latestActive.trailId).waypoints[latestActive.waypointIndex].name} · Seed{' '}
              {latestActive.seed}
            </small>
          </div>
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <button
              type="button"
              className="btn btn-stamp btn-sm"
              onClick={() => {
                hapticTap();
                onResumeRun(latestActive);
              }}
            >
              Continue Hike →
            </button>
          </div>
        </section>
      )}

      <section className="seed-bar" aria-label="Shareable trail seed">
        <span className="mono" style={{ fontSize: '0.78rem', fontWeight: 700 }}>
          TRAIL SEED (CLASS OF &apos;26):
        </span>
        <input
          type="text"
          className="seed-input"
          value={seedInput}
          maxLength={6}
          aria-label="6-character trail seed"
          onChange={(e) => onChangeSeed(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
        />
        <button
          type="button"
          className="btn btn-sm"
          onClick={() => {
            hapticTap();
            onChangeSeed(generateTrailSeed());
          }}
        >
          Roll Seed
        </button>
        <span className="mono" style={{ fontSize: '0.74rem', color: 'var(--ink-muted)' }}>
          Share a seed with a friend to hike identical weather, trail magic &amp; hazards.
        </span>
      </section>

      <div className="section-label">Choose Your Footpath (7 Iconic Long-Distance Trails · ~15–20 Min Runs)</div>

      <section className="trail-grid" aria-label="Trail selection">
        {ALL_TRAILS.map((trail) => {
          const rec = passport[trail.id];
          const maxElev = Math.max(...trail.waypoints.map((w) => w.elevationFt));
          return (
            <button
              key={trail.id}
              type="button"
              className="trail-card"
              onClick={() => {
                hapticTap();
                onSelectTrail(trail.id);
              }}
            >
              {rec && (
                <span className="passport-stamp-mark">
                  THRU-HIKED ×{rec.completions}
                </span>
              )}
              <div className="trail-card-top">
                <div style={{ display: 'flex', gap: '0.65rem', alignItems: 'center' }}>
                  <span
                    className="trail-code-badge"
                    style={{
                      background: trail.theme.accent,
                      color: '#faf6ed',
                    }}
                  >
                    {trail.shortCode}
                  </span>
                  <div>
                    <h2>{trail.name}</h2>
                    <div className="trail-card-country">{trail.country}</div>
                  </div>
                </div>
              </div>

              <MiniElevationSpark trail={trail} />

              <p className="trail-pitch">{trail.pitch}</p>

              <div className="trail-stats-row">
                <span className="stamp-tag">
                  {trail.totalDistance.toLocaleString()} {trail.distanceUnit}
                </span>
                <span className="stamp-tag">Peak {maxElev.toLocaleString()} ft</span>
                <span className="stamp-tag stamp-accent">{trail.difficulty}</span>
              </div>
            </button>
          );
        })}
      </section>

      <footer
        className="mono"
        style={{
          marginTop: '1.75rem',
          paddingTop: '0.9rem',
          borderTop: '1px dashed rgba(30,39,31,0.3)',
          fontSize: '0.74rem',
          color: 'var(--ink-muted)',
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          gap: '0.5rem',
        }}
      >
        <span>
          100% offline once loaded · Installable on Mac, Windows, iOS &amp; Android · Touch &amp; keyboard friendly.
        </span>
        <span>Real WGS84 waypoints &amp; elevations inspired by Wikitrail.org, USGS &amp; OpenStreetMap.</span>
      </footer>
    </main>
  );
}
