import type { BiomeKind, RunState, TrailConfig, Waypoint } from '../types/game';
import { formatCoords } from '../engine/simulation';

interface Props {
  trail: TrailConfig;
  waypoint: Waypoint;
  weather: RunState['weather'];
  biomeOverride?: BiomeKind;
}

/**
 * Procedural woodcut & topo-ink SVG vignette — zero AI-generated imagery,
 * dynamically adapts to each trail's biome, palette, and live weather.
 */
export function TrailVignette({ trail, waypoint, weather, biomeOverride }: Props) {
  const biome = biomeOverride ?? waypoint.biome;
  const ink = trail.theme.ink;
  const accent = trail.theme.accent;
  const stamp = trail.theme.stamp;
  const paper = trail.theme.paper;
  const paperDark = trail.theme.paperDark;

  const isStorm = weather === 'Rain' || weather === 'Snow Squall' || weather === 'High Wind';

  return (
    <div className="vignette-frame" aria-label={`Trail illustration of ${waypoint.name}`}>
      <svg className="vignette-svg" viewBox="0 0 640 160" preserveAspectRatio="xMidYMid slice">
        <defs>
          <pattern id={`hatch-${trail.id}`} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
            <line x1="0" y1="0" x2="0" y2="6" stroke={ink} strokeWidth="0.9" strokeOpacity="0.16" />
          </pattern>
          <pattern id={`dither-${trail.id}`} width="4" height="4" patternUnits="userSpaceOnUse">
            <rect width="1.4" height="1.4" fill={ink} fillOpacity="0.11" />
          </pattern>
        </defs>

        {/* Sky paper fill + halftone grain */}
        <rect width="640" height="160" fill={isStorm ? paperDark : paper} />
        <rect width="640" height="82" fill={`url(#dither-${trail.id})`} />

        {/* Celestial body */}
        {weather === 'Heatwave' ? (
          <g>
            <circle cx="545" cy="36" r="22" fill={stamp} fillOpacity="0.85" />
            <circle cx="545" cy="36" r="30" fill="none" stroke={stamp} strokeWidth="1.5" strokeDasharray="4 4" />
          </g>
        ) : biome === 'arctic-tundra' ? (
          <g>
            {/* Low midnight sun hovering right over the fell */}
            <circle cx="320" cy="64" r="18" fill={stamp} fillOpacity="0.72" />
            <line x1="255" y1="64" x2="385" y2="64" stroke={stamp} strokeWidth="1" strokeOpacity="0.45" />
          </g>
        ) : (
          <circle cx="552" cy="34" r="14" fill="none" stroke={ink} strokeWidth="1.6" strokeOpacity="0.45" />
        )}

        {/* Biome-specific woodcut silhouette */}
        {biome === 'green-tunnel' && (
          <g>
            <path d="M0 120 Q95 74 205 102 T425 84 T640 108 L640 160 L0 160 Z" fill={accent} fillOpacity="0.22" stroke={ink} strokeWidth="1.4" />
            <path d="M0 132 L72 95 L130 116 L245 78 L345 112 L468 74 L565 114 L640 94 L640 160 L0 160 Z" fill={`url(#hatch-${trail.id})`} stroke={ink} strokeWidth="1.5" />
            {/* Spruce & hardwood treeline + AT timber shelter */}
            {[38, 72, 108, 152, 480, 522, 566, 608].map((x, idx) => (
              <g key={x} transform={`translate(${x}, ${idx % 2 === 0 ? 94 : 102})`}>
                <polygon points="0,-24 -12,18 12,18" fill={ink} fillOpacity="0.86" />
                <rect x="-2" y="18" width="4" height="10" fill={ink} />
              </g>
            ))}
            {/* Timber AT shelter + white blaze post */}
            <g transform="translate(272, 102)">
              <polygon points="0,12 58,0 64,6 6,18" fill={ink} />
              <rect x="6" y="16" width="52" height="24" fill={paper} stroke={ink} strokeWidth="2" />
              <line x1="18" y1="16" x2="18" y2="40" stroke={ink} strokeWidth="1.5" />
              <line x1="46" y1="16" x2="46" y2="40" stroke={ink} strokeWidth="1.5" />
              <rect x="76" y="12" width="10" height="28" fill={ink} />
              <rect x="78.5" y="16" width="5" height="14" fill="#faf6ed" />
            </g>
          </g>
        )}

        {biome === 'desert' && (
          <g>
            {/* Distant mesas & escarpment */}
            <path d="M0 112 L88 112 L106 82 L212 82 L232 108 L390 108 L414 74 L518 74 L540 104 L640 104 L640 160 L0 160 Z" fill={accent} fillOpacity="0.22" stroke={ink} strokeWidth="1.6" />
            <path d="M0 132 Q180 116 340 134 T640 124 L640 160 L0 160 Z" fill={`url(#hatch-${trail.id})`} stroke={ink} strokeWidth="1.4" />
            {/* Joshua tree / saguaro & trail register cairn */}
            <g transform="translate(132, 92)" stroke={ink} strokeWidth="3.5" fill="none" strokeLinecap="round">
              <line x1="0" y1="42" x2="0" y2="0" />
              <path d="M0 24 L-12 20 L-12 8" />
              <path d="M0 18 L12 14 L12 4" />
            </g>
            <g transform="translate(476, 98)" stroke={ink} strokeWidth="3" fill="none" strokeLinecap="round">
              <line x1="0" y1="36" x2="0" y2="4" />
              <path d="M0 22 L-10 18 L-10 10" />
            </g>
            {/* Rock cairn */}
            <g transform="translate(310, 122)" fill={ink}>
              <ellipse cx="0" cy="14" rx="12" ry="4" />
              <ellipse cx="0" cy="8" rx="9" ry="3.5" />
              <ellipse cx="0" cy="3" rx="6" ry="3" />
            </g>
          </g>
        )}

        {(biome === 'high-sierra' || biome === 'rockies') && (
          <g>
            {/* Jagged alpine sawtooth granite peaks */}
            <path d="M0 126 L75 56 L132 94 L218 32 L292 86 L378 24 L452 78 L536 44 L640 112 L640 160 L0 160 Z" fill={accent} fillOpacity="0.24" stroke={ink} strokeWidth="1.8" strokeLinejoin="round" />
            {/* Snow couloirs */}
            <polygon points="218,32 238,54 220,58 206,48" fill="#fbf7ee" />
            <polygon points="378,24 402,52 384,56 364,46" fill="#fbf7ee" />
            <polygon points="536,44 552,66 534,68 524,58" fill="#fbf7ee" />
            <path d="M0 132 Q160 112 320 132 T640 124 L640 160 L0 160 Z" fill={`url(#hatch-${trail.id})`} stroke={ink} strokeWidth="1.5" />
            {/* Alpine tarn reflection */}
            <ellipse cx="320" cy="145" rx="95" ry="9" fill={paper} stroke={ink} strokeWidth="1.2" />
          </g>
        )}

        {biome === 'nz-river' && (
          <g>
            <path d="M0 98 L120 48 L220 88 L350 38 L470 84 L575 52 L640 94 L640 160 L0 160 Z" fill={accent} fillOpacity="0.18" stroke={ink} strokeWidth="1.6" />
            {/* Braided gravel river channels */}
            <path d="M0 124 Q140 112 280 128 T640 120 L640 160 L0 160 Z" fill={paperDark} stroke={ink} strokeWidth="1.4" />
            <path d="M0 136 Q130 126 260 140 T520 132 T640 142" fill="none" stroke={stamp} strokeWidth="2.4" strokeOpacity="0.65" />
            <path d="M0 148 Q160 136 330 150 T640 144" fill="none" stroke={ink} strokeWidth="1.8" strokeOpacity="0.55" />
            {/* Small NZ DOC Hut with orange triangle */}
            <g transform="translate(490, 92)">
              <rect x="0" y="10" width="38" height="22" fill={paper} stroke={ink} strokeWidth="2" />
              <polygon points="-4,11 19,-4 42,11" fill={accent} stroke={ink} strokeWidth="1.8" />
              <rect x="14" y="18" width="9" height="14" fill={ink} />
              <polygon points="-14,24 -6,12 2,24" fill={accent} stroke={ink} strokeWidth="1.2" />
            </g>
          </g>
        )}

        {biome === 'himalaya' && (
          <g>
            {/* Massive 6,000m+ glaciated Himalayan spires */}
            <path d="M0 126 L92 48 L156 84 L268 18 L348 76 L444 26 L532 72 L640 42 L640 160 L0 160 Z" fill={accent} fillOpacity="0.24" stroke={ink} strokeWidth="1.8" />
            <polygon points="268,18 294,48 268,54 246,42" fill="#fbf8f1" />
            <polygon points="444,26 468,54 446,58 424,48" fill="#fbf8f1" />
            {/* Stone stupa / chorten + fluttering prayer flag string */}
            <path d="M120 112 Q280 86 468 104" fill="none" stroke={ink} strokeWidth="1.2" />
            {[160, 192, 224, 256, 288, 320, 352, 384, 416].map((x, i) => (
              <rect
                key={x}
                x={x}
                y={94 + Math.abs(i - 4) * 2.2}
                width="14"
                height="11"
                fill={['#2c4f7c', '#faf6ed', '#b83c2a', '#2c5e3b', '#d99b26'][i % 5]}
                stroke={ink}
                strokeWidth="0.9"
              />
            ))}
            <g transform="translate(104, 102)">
              <rect x="0" y="24" width="32" height="14" fill={paper} stroke={ink} strokeWidth="1.8" />
              <path d="M5 24 Q16 6 27 24 Z" fill={paper} stroke={ink} strokeWidth="1.8" />
              <line x1="16" y1="10" x2="16" y2="-2" stroke={stamp} strokeWidth="2" />
            </g>
          </g>
        )}

        {biome === 'shikoku-temple' && (
          <g>
            {/* Cedar hills & Seto/Pacific coastline */}
            <path d="M0 120 Q120 76 250 104 T520 82 L640 108 L640 160 L0 160 Z" fill={accent} fillOpacity="0.16" stroke={ink} strokeWidth="1.5" />
            {/* Traditional Sanmon Temple Gate + Pagoda silhouette */}
            <g transform="translate(238, 62)">
              {/* Swept pagoda / gate roof */}
              <path d="M-12 24 Q50 4 112 24 L98 30 L2 30 Z" fill={ink} />
              <path d="M4 12 Q50 -4 96 12 L84 18 L16 18 Z" fill={stamp} stroke={ink} strokeWidth="1.5" />
              <rect x="14" y="30" width="8" height="44" fill={stamp} stroke={ink} strokeWidth="1.4" />
              <rect x="78" y="30" width="8" height="44" fill={stamp} stroke={ink} strokeWidth="1.4" />
              {/* Hanging paper lantern */}
              <ellipse cx="50" cy="40" rx="8" ry="11" fill={paper} stroke={ink} strokeWidth="1.6" />
              <line x1="50" y1="29" x2="50" y2="24" stroke={ink} strokeWidth="1.5" />
            </g>
            {/* Stone steps */}
            <path d="M250 136 L330 136 M242 144 L338 144 M234 152 L346 152" stroke={ink} strokeWidth="1.8" />
            {/* Circular vermilion hanko stamp motif */}
            <g transform="translate(558, 108)">
              <circle r="18" fill="none" stroke={stamp} strokeWidth="2.2" />
              <text x="0" y="5" textAnchor="middle" fill={stamp} fontFamily="serif" fontWeight="700" fontSize="14">八八</text>
            </g>
          </g>
        )}

        {biome === 'arctic-tundra' && (
          <g>
            {/* Wide U-shaped glacial valley (Tjäktja style) */}
            <path d="M0 64 L175 112 L265 118 L375 118 L465 108 L640 58 L640 160 L0 160 Z" fill={accent} fillOpacity="0.2" stroke={ink} strokeWidth="1.6" />
            {/* Glacial lake & wooden boardwalk */}
            <path d="M0 136 L640 136 L640 160 L0 160 Z" fill={`url(#hatch-${trail.id})`} stroke={ink} strokeWidth="1.3" />
            {/* Iconic red Swedish STF St. Andrew's snow cross */}
            <g transform="translate(154, 96)">
              <line x1="0" y1="0" x2="0" y2="42" stroke={ink} strokeWidth="2.6" />
              <line x1="-11" y1="-8" x2="11" y2="14" stroke={stamp} strokeWidth="3.5" />
              <line x1="11" y1="-8" x2="-11" y2="14" stroke={stamp} strokeWidth="3.5" />
            </g>
            {/* STF Sauna cabin with birch smoke */}
            <g transform="translate(462, 104)">
              <rect x="0" y="10" width="44" height="24" fill={stamp} fillOpacity="0.88" stroke={ink} strokeWidth="1.8" />
              <polygon points="-5,11 22,-3 49,11" fill={ink} />
              <rect x="30" y="-8" width="5" height="12" fill={ink} />
              <path d="M32 -12 Q38 -20 30 -28 Q26 -34 34 -40" fill="none" stroke={ink} strokeWidth="1.5" strokeDasharray="3 3" />
            </g>
          </g>
        )}

        {biome === 'storm' && (
          <g>
            <path d="M0 120 L110 62 L210 92 L340 42 L460 88 L560 58 L640 105 L640 160 L0 160 Z" fill={ink} fillOpacity="0.22" stroke={ink} strokeWidth="1.8" />
            <path d="M30 28 Q80 12 135 28 T260 26 T410 30 T580 24" fill="none" stroke={ink} strokeWidth="2" strokeOpacity="0.45" />
            {/* Wind-bent hiker silhouette */}
            <g transform="translate(310, 108)" stroke={ink} strokeWidth="2.4" fill="none" strokeLinecap="round">
              <circle cx="4" cy="4" r="4" fill={ink} />
              <path d="M4 9 L0 25 L-6 40 M0 25 L8 40 M3 14 L14 22 L18 40" />
              <rect x="-10" y="9" width="9" height="14" rx="2" fill={accent} stroke={ink} strokeWidth="1.6" />
            </g>
          </g>
        )}

        {/* Live weather overlay lines */}
        {weather === 'Rain' && (
          <g stroke={ink} strokeWidth="1.1" strokeOpacity="0.34">
            {[40, 95, 150, 210, 270, 330, 390, 450, 510, 570, 615].map((x) => (
              <g key={x}>
                <line x1={x} y1="6" x2={x - 16} y2="48" />
                <line x1={x + 22} y1="66" x2={x + 6} y2="112" />
              </g>
            ))}
          </g>
        )}

        {weather === 'Snow Squall' && (
          <g fill="#ffffff" stroke={ink} strokeWidth="0.6" opacity="0.88">
            {[55, 118, 176, 232, 294, 352, 418, 476, 534, 598].map((x, i) => (
              <circle key={x} cx={x} cy={22 + ((i * 29) % 105)} r="2.6" />
            ))}
          </g>
        )}

        {weather === 'High Wind' && (
          <g stroke={ink} strokeWidth="1.3" strokeOpacity="0.35" fill="none">
            <path d="M20 34 Q140 24 260 36" />
            <path d="M310 52 Q430 42 570 54" />
            <path d="M90 76 Q220 66 360 76" />
          </g>
        )}

        {/* Crisp USGS Coordinate & Elevation Corner Stamp */}
        <rect x="8" y="8" width="232" height="22" rx="2" fill={paper} fillOpacity="0.9" stroke={ink} strokeWidth="1.2" />
        <text x="15" y="23" fill={ink} fontFamily="IBM Plex Mono, monospace" fontSize="10.5" fontWeight="600">
          {formatCoords(waypoint.lat, waypoint.lon)} · {waypoint.elevationFt.toLocaleString()} FT
        </text>
      </svg>
    </div>
  );
}
