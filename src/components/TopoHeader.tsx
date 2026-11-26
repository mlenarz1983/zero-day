import { formatCoords, formatDayOfYear } from '../engine/simulation';
import type { RunState, TrailConfig, Waypoint } from '../types/game';

interface Props {
  trail: TrailConfig;
  run: RunState;
  onSelectWaypoint: (wp: Waypoint) => void;
  onOpenSaves: () => void;
  onExitToTitle: () => void;
}

/**
 * Dual Topo Strip:
 *  1) Live real-world SVG Elevation Profile with clickable landmark nodes
 *  2) Simplified real-world WGS84 GPS Route Map with contour lines & moving hiker dot
 */
export function TopoHeader({
  trail,
  run,
  onSelectWaypoint,
  onOpenSaves,
  onExitToTitle,
}: Props) {
  const waypoints = trail.waypoints;
  const currentWp = waypoints[run.waypointIndex];
  const daysLeft = Math.max(0, trail.seasonDeadlineDay - run.dayOfYear);

  // --- 1. Elevation Profile Projection ---
  const elevW = 460;
  const elevH = 112;
  const padX = 18;
  const padTop = 16;
  const padBot = 20;
  const maxElev = Math.max(...waypoints.map((w) => w.elevationFt), 1000);
  const minElev = Math.min(...waypoints.map((w) => w.elevationFt), 0);
  const elevSpan = Math.max(500, maxElev - minElev);

  const elevPoints = waypoints.map((wp) => {
    const x = padX + (wp.distance / trail.totalDistance) * (elevW - padX * 2);
    const y =
      elevH - padBot - ((wp.elevationFt - minElev) / elevSpan) * (elevH - padTop - padBot);
    return { x, y, wp };
  });

  const fullElevPolyline = elevPoints.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  const fullElevArea = `${padX},${elevH - padBot} ${fullElevPolyline} ${(elevW - padX).toFixed(1)},${elevH - padBot}`;
  const doneElevPolyline = elevPoints
    .slice(0, run.waypointIndex + 1)
    .map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`)
    .join(' ');

  // --- 2. Real WGS84 Lat/Lon Route Projection ---
  const mapW = 300;
  const mapH = 112;
  const mPad = 16;
  const lats = waypoints.map((w) => w.lat);
  const lons = waypoints.map((w) => w.lon);
  const minLat = Math.min(...lats);
  const maxLat = Math.max(...lats);
  const minLon = Math.min(...lons);
  const maxLon = Math.max(...lons);
  const latSpan = Math.max(0.25, maxLat - minLat);
  const lonSpan = Math.max(0.25, maxLon - minLon);

  // Preserve aspect ratio cleanly while filling the topo box
  const cosLat = Math.cos(((minLat + maxLat) / 2) * (Math.PI / 180));
  const geoW = lonSpan * cosLat;
  const geoH = latSpan;
  const availW = mapW - mPad * 2;
  const availH = mapH - mPad * 2;
  const scale = Math.min(availW / geoW, availH / geoH);
  const offsetX = mPad + (availW - geoW * scale) / 2;
  const offsetY = mPad + (availH - geoH * scale) / 2;

  const mapPoints = waypoints.map((wp) => {
    const x = offsetX + (wp.lon - minLon) * cosLat * scale;
    const y = offsetY + (maxLat - wp.lat) * scale;
    return { x, y, wp };
  });

  const mapFullLine = mapPoints.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  const mapDoneLine = mapPoints
    .slice(0, run.waypointIndex + 1)
    .map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`)
    .join(' ');
  const currMapPt = mapPoints[run.waypointIndex];
  const currElevPt = elevPoints[run.waypointIndex];

  return (
    <header className="topo-header">
      <div className="topo-topbar">
        <div className="topo-topbar-left">
          <span className="topo-topbar-title">
            {trail.name} [{trail.shortCode}]
          </span>
          <span>·</span>
          <span>
            Day {run.day} ({formatDayOfYear(run.dayOfYear)})
          </span>
          <span>·</span>
          <span>
            {currentWp.distance.toLocaleString()} / {trail.totalDistance.toLocaleString()}{' '}
            {trail.distanceUnit}
          </span>
          {run.trailName && (
            <>
              <span>·</span>
              <span>"{run.trailName}"</span>
            </>
          )}
        </div>
        <div style={{ display: 'flex', gap: '0.45rem', alignItems: 'center' }}>
          <span style={{ opacity: 0.85 }}>Seed: {run.seed}</span>
          <button
            type="button"
            className="topo-topbar-btn"
            onClick={onOpenSaves}
            aria-label="Pause and manage saved runs"
          >
            Pause / Saves
          </button>
          <button
            type="button"
            className="topo-topbar-btn"
            onClick={onExitToTitle}
            aria-label="Return to trail menu"
          >
            Trails
          </button>
        </div>
      </div>

      {/* Dual Topo Strip */}
      <div className="dual-topo-grid">
        {/* Left: Real-World Elevation Profile */}
        <div className="topo-panel">
          <div className="topo-panel-head">
            <span>Elevation Profile (Tap any pin for Field Notes)</span>
            <span>Peak {maxElev.toLocaleString()} ft</span>
          </div>
          <svg
            className="topo-svg"
            viewBox={`0 0 ${elevW} ${elevH}`}
            role="img"
            aria-label={`Elevation profile for ${trail.name}`}
          >
            {/* Horizontal USGS elevation gridlines */}
            {[0.25, 0.5, 0.75].map((f) => {
              const y = padTop + f * (elevH - padTop - padBot);
              return (
                <line
                  key={f}
                  x1={padX}
                  y1={y}
                  x2={elevW - padX}
                  y2={y}
                  stroke={trail.theme.ink}
                  strokeOpacity="0.12"
                  strokeDasharray="3 4"
                />
              );
            })}
            <polygon points={fullElevArea} fill={trail.theme.accent} fillOpacity="0.14" />
            <polyline
              points={fullElevPolyline}
              fill="none"
              stroke={trail.theme.ink}
              strokeOpacity="0.38"
              strokeWidth="1.8"
              strokeDasharray="4 3"
            />
            <polyline
              points={doneElevPolyline}
              fill="none"
              stroke={trail.theme.accent}
              strokeWidth="2.8"
              strokeLinejoin="round"
            />

            {/* Clickable waypoint nodes */}
            {elevPoints.map(({ x, y, wp }, idx) => {
              const isCurrent = idx === run.waypointIndex;
              const isDone = idx <= run.waypointIndex;
              return (
                <g
                  key={wp.id}
                  style={{ cursor: 'pointer' }}
                  onClick={() => onSelectWaypoint(wp)}
                >
                  <title>
                    {wp.name} ({wp.elevationFt.toLocaleString()} ft) — Click for Field Note
                  </title>
                  <circle cx={x} cy={y} r={isCurrent ? 10 : 8} fill="transparent" />
                  <circle
                    cx={x}
                    cy={y}
                    r={isCurrent ? 5.2 : wp.isResupply ? 3.5 : 2.6}
                    fill={
                      isCurrent
                        ? trail.theme.stamp
                        : isDone
                          ? trail.theme.accent
                          : trail.theme.paper
                    }
                    stroke={trail.theme.ink}
                    strokeWidth={isCurrent ? 2 : 1.3}
                  />
                </g>
              );
            })}

            {/* Current elevation readout tag */}
            <text
              x={Math.min(elevW - 95, Math.max(padX, currElevPt.x - 16))}
              y={elevH - 4}
              fontFamily="IBM Plex Mono, monospace"
              fontSize="9.5"
              fontWeight="700"
              fill={trail.theme.stamp}
            >
              {currentWp.elevationFt.toLocaleString()} ft
            </text>
          </svg>
        </div>

        {/* Right: Real WGS84 GPS Route Map */}
        <div className="topo-panel">
          <div className="topo-panel-head">
            <span>GPS Track · WGS84</span>
            <span>{formatCoords(currentWp.lat, currentWp.lon)}</span>
          </div>
          <svg
            className="topo-svg"
            viewBox={`0 0 ${mapW} ${mapH}`}
            role="img"
            aria-label={`GPS route map for ${trail.name}`}
          >
            {/* Subtle contour rings */}
            <ellipse
              cx={mapW * 0.5}
              cy={mapH * 0.54}
              rx={mapW * 0.42}
              ry={mapH * 0.36}
              fill="none"
              stroke={trail.theme.ink}
              strokeOpacity="0.1"
              strokeWidth="1"
            />
            <ellipse
              cx={mapW * 0.5}
              cy={mapH * 0.54}
              rx={mapW * 0.28}
              ry={mapH * 0.22}
              fill="none"
              stroke={trail.theme.ink}
              strokeOpacity="0.1"
              strokeWidth="1"
            />
            {/* North Compass Indicator */}
            <g transform="translate(278, 22)" fill={trail.theme.inkMuted}>
              <polygon points="0,-10 -4,2 0,-1 4,2" />
              <text x="0" y="12" textAnchor="middle" fontFamily="IBM Plex Mono, monospace" fontSize="8.5" fontWeight="700">
                N
              </text>
            </g>

            {/* Full route track + completed route */}
            <polyline
              points={mapFullLine}
              fill="none"
              stroke={trail.theme.ink}
              strokeOpacity="0.34"
              strokeWidth="2"
              strokeDasharray="3 3"
              strokeLinejoin="round"
            />
            <polyline
              points={mapDoneLine}
              fill="none"
              stroke={trail.theme.accent}
              strokeWidth="3"
              strokeLinejoin="round"
            />

            {mapPoints.map(({ x, y, wp }, idx) => {
              const isCurrent = idx === run.waypointIndex;
              return (
                <g
                  key={wp.id}
                  style={{ cursor: 'pointer' }}
                  onClick={() => onSelectWaypoint(wp)}
                >
                  <title>{`${wp.name} (${formatCoords(wp.lat, wp.lon)})`}</title>
                  <circle cx={x} cy={y} r="8" fill="transparent" />
                  <circle
                    cx={x}
                    cy={y}
                    r={isCurrent ? 4.8 : 2.3}
                    fill={isCurrent ? trail.theme.stamp : trail.theme.paper}
                    stroke={trail.theme.ink}
                    strokeWidth={isCurrent ? 1.8 : 1.1}
                  />
                </g>
              );
            })}

            {/* Subtle pulse ring on active GPS dot */}
            <circle
              cx={currMapPt.x}
              cy={currMapPt.y}
              r="9"
              fill="none"
              stroke={trail.theme.stamp}
              strokeWidth="1.4"
              strokeOpacity="0.65"
            />
          </svg>
        </div>
      </div>

      {/* Waypoint & Weather Ticker */}
      <div className="waypoint-strip">
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem', alignItems: 'center' }}>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => onSelectWaypoint(currentWp)}
          >
            Field Note: {currentWp.name}
          </button>
          <span className="stamp-tag">{currentWp.region}</span>
          <span className="stamp-tag">{run.weather}</span>
        </div>
        <div>
          <span className={daysLeft <= 18 ? 'stamp-tag stamp-warn' : 'stamp-tag'}>
            Cutoff: {trail.seasonDeadlineLabel} ({daysLeft}d left)
          </span>
        </div>
      </div>
    </header>
  );
}
