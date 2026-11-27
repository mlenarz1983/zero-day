import { TRAIL_CARTOGRAPHY, type LatLon } from '../data/cartography';
import { getHikerAct } from '../data/story';
import { formatCoords } from '../engine/simulation';
import type { RunState, TrailConfig, Waypoint } from '../types/game';

interface Props {
  trail: TrailConfig;
  run: RunState;
  mode: 'strip' | 'atlas';
  onExpandAtlas?: () => void;
  onSelectWaypoint?: (wp: Waypoint) => void;
  onCloseAtlas?: () => void;
}

interface Projection {
  project: (lat: number, lon: number) => { x: number; y: number };
  scaleMilesPer100Px: number;
}

function buildProjection(
  minLat: number,
  maxLat: number,
  minLon: number,
  maxLon: number,
  width: number,
  height: number,
  padX: number,
  padY: number
): Projection {
  const midLat = (minLat + maxLat) / 2;
  const cosLat = Math.max(0.25, Math.cos((midLat * Math.PI) / 180));
  const geoW = Math.max(0.2, (maxLon - minLon) * cosLat);
  const geoH = Math.max(0.2, maxLat - minLat);
  const availW = width - padX * 2;
  const availH = height - padY * 2;
  const scale = Math.min(availW / geoW, availH / geoH);
  const offX = padX + (availW - geoW * scale) / 2;
  const offY = padY + (availH - geoH * scale) / 2;

  const project = (lat: number, lon: number) => ({
    x: offX + (lon - minLon) * cosLat * scale,
    y: offY + (maxLat - lat) * scale,
  });

  // 1 deg latitude ≈ 69.05 miles
  const degPer100Px = 100 / scale;
  const scaleMilesPer100Px = Math.max(1, Math.round(degPer100Px * 69.05));

  return { project, scaleMilesPer100Px };
}

function toPoints(coords: LatLon[], project: Projection['project']): string {
  return coords
    .map(([lat, lon]) => {
      const p = project(lat, lon);
      return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
    })
    .join(' ');
}

function formatScaleBar(milesPer100Px: number, unit: 'mi' | 'km'): { widthPx: number; label: string } {
  const raw = unit === 'km' ? milesPer100Px * 1.609 : milesPer100Px;
  const niceSteps = [5, 10, 20, 25, 50, 100, 150, 200, 300, 500];
  let chosen = niceSteps[0];
  for (const s of niceSteps) {
    if (s <= raw * 1.15) chosen = s;
  }
  const widthPx = Math.max(36, Math.min(115, (chosen / raw) * 100));
  return { widthPx, label: `${chosen} ${unit}` };
}

/**
 * Illustrated USGS / Cartographic Trail Map:
 *  - mode="strip": Always-visible regional corridor map centered on the hiker's current stretch
 *  - mode="atlas": Expandable Full-Trail Continental/Island Atlas with scale & wonder metrics
 */
export function TrailMap({
  trail,
  run,
  mode,
  onExpandAtlas,
  onSelectWaypoint,
  onCloseAtlas,
}: Props) {
  const carto = TRAIL_CARTOGRAPHY[trail.id];
  const waypoints = trail.waypoints;
  const wp = waypoints[run.waypointIndex];
  const nextWp = waypoints[run.waypointIndex + 1];
  const terminus = waypoints[waypoints.length - 1];
  const tramily = run.tramily ?? [];
  const threat = run.activeThreat ?? null;

  const isStrip = mode === 'strip';
  const mapW = isStrip ? 640 : 680;
  const mapH = isStrip ? 148 : 320;

  // Determine viewport geographic bounds
  let minLat = carto.bounds.minLat;
  let maxLat = carto.bounds.maxLat;
  let minLon = carto.bounds.minLon;
  let maxLon = carto.bounds.maxLon;

  if (isStrip) {
    const startIdx = Math.max(0, run.waypointIndex - 2);
    const endIdx = Math.min(waypoints.length - 1, run.waypointIndex + 4);
    const slice = waypoints.slice(startIdx, endIdx + 1);
    const sLats = slice.map((w) => w.lat);
    const sLons = slice.map((w) => w.lon);
    const latRange = Math.max(0.9, Math.max(...sLats) - Math.min(...sLats));
    const lonRange = Math.max(1.6, Math.max(...sLons) - Math.min(...sLons));
    const cLat = (Math.max(...sLats) + Math.min(...sLats)) / 2;
    const cLon = (Math.max(...sLons) + Math.min(...sLons)) / 2;
    minLat = cLat - latRange * 0.72;
    maxLat = cLat + latRange * 0.72;
    minLon = cLon - lonRange * 0.85;
    maxLon = cLon + lonRange * 0.85;
  }

  const { project, scaleMilesPer100Px } = buildProjection(
    minLat,
    maxLat,
    minLon,
    maxLon,
    mapW,
    mapH,
    isStrip ? 26 : 32,
    isStrip ? 20 : 24
  );

  const wpPts = waypoints.map((w) => ({ ...project(w.lat, w.lon), wp: w }));
  const fullLine = wpPts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  const doneLine = wpPts
    .slice(0, run.waypointIndex + 1)
    .map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`)
    .join(' ');
  const threatPt =
    threat && threat.targetWaypointIndex >= 0 && threat.targetWaypointIndex < wpPts.length
      ? wpPts[threat.targetWaypointIndex]
      : null;

  const scaleBar = formatScaleBar(scaleMilesPer100Px, trail.distanceUnit);

  const ink = trail.theme.ink;
  const accent = trail.theme.accent;
  const stamp = trail.theme.stamp;
  const paper = trail.theme.paper;
  const paperDark = trail.theme.paperDark;

  const pctDone = Math.round((wp.distance / trail.totalDistance) * 100);
  const remainingDist = Math.max(0, trail.totalDistance - wp.distance);
  const climbedFt = Math.max(
    run.cumulativeElevGainFt ?? 0,
    Math.round((wp.distance / trail.totalDistance) * trail.totalElevGainFt)
  );
  const everestRatio = (climbedFt / 29032).toFixed(1);
  const act = getHikerAct(run.waypointIndex / Math.max(1, waypoints.length - 1));

  // Elevation profile for full Atlas modal
  const elevW = 680;
  const elevH = 112;
  const ePadX = 24;
  const ePadTop = 16;
  const ePadBot = 20;
  const maxElev = Math.max(...waypoints.map((w) => w.elevationFt), 1000);
  const minElev = Math.min(...waypoints.map((w) => w.elevationFt), 0);
  const elevSpan = Math.max(500, maxElev - minElev);
  const elevPts = waypoints.map((w) => ({
    x: ePadX + (w.distance / trail.totalDistance) * (elevW - ePadX * 2),
    y: elevH - ePadBot - ((w.elevationFt - minElev) / elevSpan) * (elevH - ePadTop - ePadBot),
    wp: w,
  }));
  const fullElevLine = elevPts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  const fullElevArea = `${ePadX},${elevH - ePadBot} ${fullElevLine} ${(elevW - ePadX).toFixed(1)},${elevH - ePadBot}`;
  const doneElevLine = elevPts
    .slice(0, run.waypointIndex + 1)
    .map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`)
    .join(' ');

  const svgMap = (
    <svg
      className={isStrip ? 'trail-map-strip-svg' : 'trail-map-atlas-svg'}
      viewBox={`0 0 ${mapW} ${mapH}`}
      role="img"
      aria-label={`${trail.name} ${isStrip ? 'regional' : 'full'} trail map`}
    >
      <defs>
        <pattern id={`water-hatch-${mode}-${trail.id}`} width="8" height="8" patternUnits="userSpaceOnUse">
          <line x1="0" y1="4" x2="8" y2="4" stroke={ink} strokeOpacity="0.09" strokeWidth="0.9" />
        </pattern>
        <pattern id={`topo-dots-${mode}-${trail.id}`} width="10" height="10" patternUnits="userSpaceOnUse">
          <circle cx="2" cy="2" r="0.6" fill={ink} fillOpacity="0.1" />
        </pattern>
      </defs>

      {/* Ocean / cartographic base paper */}
      <rect width={mapW} height={mapH} fill={paperDark} />
      <rect width={mapW} height={mapH} fill={`url(#water-hatch-${mode}-${trail.id})`} />

      {/* Subtle lat/lon graticule grid */}
      {[0.25, 0.5, 0.75].map((f) => (
        <g key={f} stroke={ink} strokeOpacity="0.09" strokeWidth="0.8" strokeDasharray="3 4">
          <line x1={mapW * f} y1="0" x2={mapW * f} y2={mapH} />
          <line x1="0" y1={mapH * f} x2={mapW} y2={mapH * f} />
        </g>
      ))}

      {/* Real Landmass Polygons */}
      {carto.landPolygons.map((poly, idx) => (
        <polygon
          key={`land-${idx}`}
          points={toPoints(poly, project)}
          fill={paper}
          stroke={ink}
          strokeOpacity="0.48"
          strokeWidth={isStrip ? '1.3' : '1.5'}
          strokeLinejoin="round"
        />
      ))}
      {carto.landPolygons.map((poly, idx) => (
        <polygon
          key={`land-tex-${idx}`}
          points={toPoints(poly, project)}
          fill={`url(#topo-dots-${mode}-${trail.id})`}
        />
      ))}

      {/* State / Border / Arctic Circle lines */}
      {carto.borderLines.map((line, idx) => (
        <polyline
          key={`border-${idx}`}
          points={toPoints(line, project)}
          fill="none"
          stroke={ink}
          strokeOpacity="0.28"
          strokeWidth="1"
          strokeDasharray="5 4"
        />
      ))}

      {/* Mountain Ridge Cartographic Chevrons */}
      {carto.ridgeLines.map((ridge, rIdx) => (
        <g key={`ridge-${rIdx}`} opacity="0.32">
          <polyline
            points={toPoints(ridge, project)}
            fill="none"
            stroke={ink}
            strokeWidth="1.2"
            strokeDasharray="2 5"
          />
          {ridge.map(([lat, lon], i) => {
            const p = project(lat, lon);
            return (
              <path
                key={i}
                d={`M${p.x - 5} ${p.y + 3} L${p.x} ${p.y - 4} L${p.x + 5} ${p.y + 3}`}
                fill="none"
                stroke={ink}
                strokeWidth="1.1"
              />
            );
          })}
        </g>
      ))}

      {/* Geographic Labels (Oceans, Ranges, States, Cities) */}
      {carto.labels.map((lbl, idx) => {
        const p = project(lbl.lat, lbl.lon);
        if (p.x < 10 || p.x > mapW - 10 || p.y < 10 || p.y > mapH - 10) return null;
        if (lbl.kind === 'city') {
          return (
            <g key={`lbl-${idx}`} opacity="0.65">
              <circle cx={p.x} cy={p.y} r="2.2" fill={ink} />
              <text
                x={p.x + 4.5}
                y={p.y + 3}
                fontFamily="IBM Plex Mono, monospace"
                fontSize={isStrip ? '8.5' : '9.5'}
                fill={ink}
              >
                {lbl.text}
              </text>
            </g>
          );
        }
        return (
          <text
            key={`lbl-${idx}`}
            x={p.x}
            y={p.y}
            textAnchor="middle"
            fontFamily={lbl.kind === 'ocean' ? 'Newsreader, Georgia, serif' : 'IBM Plex Mono, monospace'}
            fontStyle={lbl.kind === 'ocean' ? 'italic' : 'normal'}
            fontSize={lbl.kind === 'state' ? (isStrip ? '10' : '11') : isStrip ? '8.2' : '9'}
            fontWeight={lbl.kind === 'range' ? '700' : '600'}
            letterSpacing="0.08em"
            fill={ink}
            fillOpacity={lbl.kind === 'state' ? '0.28' : '0.46'}
          >
            {lbl.text}
          </text>
        );
      })}

      {/* Pulsing Looming Threat Zone on Map */}
      {threatPt && (
        <g>
          <circle
            cx={threatPt.x}
            cy={threatPt.y}
            r={isStrip ? 20 : 16}
            fill={stamp}
            fillOpacity="0.18"
            stroke={stamp}
            strokeWidth="1.5"
            strokeDasharray="3 3"
          />
          <text
            x={threatPt.x}
            y={threatPt.y - (isStrip ? 23 : 19)}
            textAnchor="middle"
            fontFamily="IBM Plex Mono, monospace"
            fontSize="8.5"
            fontWeight="700"
            fill={stamp}
          >
            ▲ {threat?.kind.toUpperCase()}
          </text>
        </g>
      )}

      {/* Full Route Dashed Line Ahead + Inked Completed Blaze Behind */}
      <polyline
        points={fullLine}
        fill="none"
        stroke={ink}
        strokeOpacity="0.45"
        strokeWidth={isStrip ? '2.2' : '2'}
        strokeDasharray="5 4"
        strokeLinejoin="round"
      />
      <polyline
        points={doneLine}
        fill="none"
        stroke={accent}
        strokeWidth={isStrip ? '3.6' : '3.4'}
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Waypoint Pins */}
      {wpPts.map((pt, idx) => {
        const isCurrent = idx === run.waypointIndex;
        const isNext = idx === run.waypointIndex + 1;
        const isDone = idx <= run.waypointIndex;
        const isEnd = idx === 0 || idx === waypoints.length - 1;
        const showLabel =
          isCurrent ||
          isEnd ||
          (isStrip && isNext) ||
          (isStrip && pt.wp.isResupply && Math.abs(idx - run.waypointIndex) <= 3);

        return (
          <g
            key={pt.wp.id}
            style={{ cursor: onSelectWaypoint ? 'pointer' : 'default' }}
            onClick={() => onSelectWaypoint?.(pt.wp)}
          >
            <title>
              {pt.wp.name} · {pt.wp.distance.toLocaleString()} {trail.distanceUnit} ·{' '}
              {pt.wp.elevationFt.toLocaleString()} ft
            </title>
            {onSelectWaypoint && <circle cx={pt.x} cy={pt.y} r="10" fill="transparent" />}
            {pt.wp.isResupply && !isCurrent ? (
              <rect
                x={pt.x - 3.6}
                y={pt.y - 3.6}
                width="7.2"
                height="7.2"
                fill={isDone ? accent : '#fbf8f1'}
                stroke={ink}
                strokeWidth="1.5"
              />
            ) : (
              <circle
                cx={pt.x}
                cy={pt.y}
                r={isCurrent ? 6.2 : isEnd ? 4.5 : 2.8}
                fill={isCurrent ? stamp : isDone ? accent : paper}
                stroke={ink}
                strokeWidth={isCurrent ? 2.2 : 1.3}
              />
            )}
            {isCurrent && (
              <circle
                cx={pt.x}
                cy={pt.y}
                r="11.5"
                fill="none"
                stroke={stamp}
                strokeWidth="1.6"
                strokeOpacity="0.7"
              />
            )}
            {showLabel && (
              <text
                x={pt.x + (pt.x > mapW * 0.7 ? -8 : 8)}
                y={pt.y + (isCurrent ? -9 : 4)}
                textAnchor={pt.x > mapW * 0.7 ? 'end' : 'start'}
                fontFamily="IBM Plex Mono, monospace"
                fontSize={isCurrent ? '9.5' : '8.2'}
                fontWeight={isCurrent || isNext ? '700' : '600'}
                fill={isCurrent ? stamp : ink}
                stroke={paper}
                strokeWidth="3"
                paintOrder="stroke"
              >
                {pt.wp.name}
                {pt.wp.isResupply && !isCurrent ? ' [Town]' : ''}
              </text>
            )}
          </g>
        );
      })}

      {/* Tramily Pins on the Map */}
      {tramily
        .filter((m) => m.status === 'hiking' && m.waypointIndex !== run.waypointIndex)
        .map((m, i) => {
          const pt = wpPts[Math.min(wpPts.length - 1, Math.max(0, m.waypointIndex))];
          if (!pt) return null;
          const offsetY = 12 + i * 9;
          return (
            <g key={m.id}>
              <circle cx={pt.x} cy={pt.y} r="3.4" fill="#d99b26" stroke={ink} strokeWidth="1.3" />
              <text
                x={pt.x}
                y={pt.y + offsetY}
                textAnchor="middle"
                fontFamily="IBM Plex Mono, monospace"
                fontSize="7.8"
                fontWeight="700"
                fill="#7a5108"
                stroke={paper}
                strokeWidth="2.6"
                paintOrder="stroke"
              >
                ● {m.trailName}
              </text>
            </g>
          );
        })}

      {/* Compass Rose (top-right) */}
      <g transform={`translate(${mapW - 22}, 22)`} opacity="0.65">
        <circle cx="0" cy="0" r="10" fill={paper} fillOpacity="0.82" stroke={ink} strokeWidth="1" />
        <polygon points="0,-8 -2.5,0 2.5,0" fill={stamp} />
        <polygon points="0,8 -2.5,0 2.5,0" fill={ink} />
        <text
          x="0"
          y="-11"
          textAnchor="middle"
          fontFamily="IBM Plex Mono, monospace"
          fontSize="7.5"
          fontWeight="700"
          fill={ink}
        >
          N
        </text>
      </g>

      {/* Real-world Scale Bar (bottom-left) */}
      <g transform={`translate(12, ${mapH - 14})`}>
        <rect x="-4" y="-12" width={scaleBar.widthPx + 42} height="16" rx="2" fill={paper} fillOpacity="0.86" />
        <line x1="0" y1="-2" x2={scaleBar.widthPx} y2="-2" stroke={ink} strokeWidth="2" />
        <line x1="0" y1="-6" x2="0" y2="1" stroke={ink} strokeWidth="1.5" />
        <line x1={scaleBar.widthPx} y1="-6" x2={scaleBar.widthPx} y2="1" stroke={ink} strokeWidth="1.5" />
        <text
          x={scaleBar.widthPx + 6}
          y="0"
          fontFamily="IBM Plex Mono, monospace"
          fontSize="8.5"
          fontWeight="700"
          fill={ink}
        >
          {scaleBar.label}
        </text>
      </g>
    </svg>
  );

  if (isStrip) {
    return (
      <section className="regional-map-strip" aria-label="Regional trail corridor map">
        <div className="regional-map-bar">
          <div className="regional-map-meta">
            <strong>
              {wp.name} → {nextWp ? nextWp.name : terminus.name}
            </strong>
            <span>
              {pctDone}% · {remainingDist.toLocaleString()} {trail.distanceUnit} to {terminus.name}
            </span>
          </div>
          {onExpandAtlas && (
            <button
              type="button"
              className="btn btn-sm map-expand-btn"
              onClick={onExpandAtlas}
            >
              Full Atlas ↗
            </button>
          )}
        </div>
        <div className="regional-map-canvas" onClick={onExpandAtlas} title="Click to open Full-Trail Atlas">
          {svgMap}
        </div>
      </section>
    );
  }

  // FULL-TRAIL CONTINENTAL / ISLAND ATLAS MODAL
  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="atlas-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onCloseAtlas?.();
      }}
    >
      <div className="modal-sheet atlas-sheet">
        <div className="modal-header">
          <div>
            <span className="stamp-tag">{act.label}</span>
            <h2 id="atlas-title" style={{ marginTop: '0.25rem' }}>
              {trail.name} — Full Trail Atlas
            </h2>
            <div className="mono" style={{ fontSize: '0.75rem', color: 'var(--ink-muted)' }}>
              {wp.name} · {formatCoords(wp.lat, wp.lon)} · {wp.elevationFt.toLocaleString()} ft
            </div>
          </div>
          <button type="button" className="btn btn-sm" onClick={onCloseAtlas}>
            Close
          </button>
        </div>

        {/* Scale & Wonder Ribbon */}
        <div className="atlas-wonder-strip">
          <div className="atlas-wonder-cell">
            <span>DISTANCE COVERED</span>
            <strong>
              {wp.distance.toLocaleString()} / {trail.totalDistance.toLocaleString()} {trail.distanceUnit}
            </strong>
          </div>
          <div className="atlas-wonder-cell">
            <span>TO {terminus.name.toUpperCase()}</span>
            <strong>
              {remainingDist.toLocaleString()} {trail.distanceUnit} left
            </strong>
          </div>
          <div className="atlas-wonder-cell">
            <span>VERTICAL CLIMBED</span>
            <strong>
              {climbedFt.toLocaleString()} ft ({everestRatio}× Everest)
            </strong>
          </div>
        </div>

        {/* Full Continental / Island Cartographic Map */}
        <div className="atlas-map-wrap">
          {svgMap}
          <div className="atlas-legend mono">
            <span>■ Trail Town</span>
            <span>● You ({wp.name})</span>
            <span style={{ color: '#7a5108' }}>● Tramily Bubble</span>
            <span>Tap any pin for Field Notes</span>
          </div>
        </div>

        {/* Real-World Elevation Profile */}
        <div className="atlas-elev-box">
          <div className="topo-panel-head">
            <span>Elevation Profile ({waypoints.length} stops)</span>
            <span>High Point {maxElev.toLocaleString()} ft</span>
          </div>
          <svg viewBox={`0 0 ${elevW} ${elevH}`} className="topo-svg" role="img" aria-label="Trail elevation profile">
            <polygon points={fullElevArea} fill={accent} fillOpacity="0.14" />
            <polyline
              points={fullElevLine}
              fill="none"
              stroke={ink}
              strokeOpacity="0.38"
              strokeWidth="1.6"
              strokeDasharray="4 3"
            />
            <polyline points={doneElevLine} fill="none" stroke={accent} strokeWidth="2.8" />
            {elevPts.map((pt, idx) => {
              const isCurrent = idx === run.waypointIndex;
              return (
                <g
                  key={pt.wp.id}
                  style={{ cursor: 'pointer' }}
                  onClick={() => onSelectWaypoint?.(pt.wp)}
                >
                  <title>
                    {pt.wp.name} ({pt.wp.elevationFt.toLocaleString()} ft)
                  </title>
                  <circle cx={pt.x} cy={pt.y} r="8" fill="transparent" />
                  <circle
                    cx={pt.x}
                    cy={pt.y}
                    r={isCurrent ? 5 : pt.wp.isResupply ? 3.2 : 2.3}
                    fill={isCurrent ? stamp : idx <= run.waypointIndex ? accent : paper}
                    stroke={ink}
                    strokeWidth={isCurrent ? 2 : 1.1}
                  />
                </g>
              );
            })}
          </svg>
        </div>

        {/* Tramily Bubble Ledger */}
        {tramily.length > 0 && (
          <div className="atlas-tramily-bar">
            <div className="section-label" style={{ marginBottom: '0.35rem' }}>
              Your Trail Bubble (Tramily)
            </div>
            <div className="atlas-tramily-grid">
              {tramily.map((m) => {
                const mWp = waypoints[Math.min(waypoints.length - 1, Math.max(0, m.waypointIndex))];
                const diff = m.waypointIndex - run.waypointIndex;
                const posText =
                  m.status === 'dropped'
                    ? 'Stepped off trail'
                    : diff === 0
                      ? `Here at ${mWp.name}`
                      : diff > 0
                        ? `${diff} stop${diff > 1 ? 's' : ''} ahead (${mWp.name})`
                        : `${Math.abs(diff)} stop${Math.abs(diff) > 1 ? 's' : ''} behind (${mWp.name})`;
                return (
                  <div key={m.id} className="atlas-tramily-card">
                    <strong>
                      &ldquo;{m.trailName}&rdquo; <small>({m.name})</small>
                    </strong>
                    <span className="mono">{posText}</span>
                    <small>{m.vibe}</small>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
