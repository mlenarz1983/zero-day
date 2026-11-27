import type { RunState, TrailConfig } from '../types/game';
import { MAX_FOOD_DAYS } from '../data/food';

interface Props {
  trail: TrailConfig;
  body: number;
  morale: number;
  foodDays: number;
  gear: number;
  weather: RunState['weather'];
  conditions?: string[];
  mode?: 'portrait' | 'march';
  stridePhase?: number;
  previewing?: boolean;
}

type FaceMood = 'stoked' | 'steady' | 'hungry' | 'weary' | 'grimace' | 'cooked';

function resolveFaceMood(
  body: number,
  morale: number,
  foodDays: number,
  weather: RunState['weather'],
  hasCondition: boolean
): FaceMood {
  if (foodDays <= 1.0) return 'hungry';
  if (morale < 32) return 'cooked';
  if (body < 38 || hasCondition || weather === 'Snow Squall') return 'grimace';
  if (body < 58 || morale < 52 || weather === 'Rain') return 'weary';
  if (morale >= 74 && body >= 62) return 'stoked';
  return 'steady';
}

/**
 * Hand-crafted woodcut Living Hiker SVG.
 * Visually encodes pack weight (0–5d food), physical fatigue/hunch, injuries,
 * shoe/gear wear (duct tape), weather gear, and real facial expressions —
 * breaking the spreadsheet feel so the hiker feels like a real person.
 */
export function LivingHiker({
  trail,
  body,
  morale,
  foodDays,
  gear,
  weather,
  conditions = [],
  mode = 'portrait',
  stridePhase = 0,
  previewing = false,
}: Props) {
  const ink = trail.theme.ink;
  const accent = trail.theme.accent;
  const stamp = trail.theme.stamp;
  const paper = trail.theme.paper;
  const paperDark = trail.theme.paperDark;

  const hasCondition = conditions.length > 0;
  const faceMood = resolveFaceMood(body, morale, foodDays, weather, hasCondition);
  const packRatio = Math.max(0.15, Math.min(1, foodDays / MAX_FOOD_DAYS));

  // Pack dimensions visibly swell as the hiker loads 0 -> 5 days of food
  const packW = 14 + packRatio * 20; // 17px (light) up to 34px (bursting 5-day load)
  const packH = 34 + packRatio * 22; // 37px up to 56px
  const packBulge = packRatio >= 0.72;
  const packOverflow = packRatio >= 0.86;

  // Posture hunch from fatigue & heavy pack
  const fatigueLean =
    body < 38 || hasCondition ? 11 : body < 60 ? 6 : packRatio > 0.78 ? 4 : 0;

  const isRain = weather === 'Rain' || weather === 'High Wind';
  const isCold = weather === 'Snow Squall';
  const isHot = weather === 'Heatwave';
  const wornGear = gear < 48;
  const injured = hasCondition || body < 42;

  // For march mode, return an SVG <g> sprite that drops into TravelAnimation's canvas
  if (mode === 'march') {
    const legSwing = Math.sin(stridePhase) * (body < 40 ? 5.5 : 9.5);
    const armSwing = Math.cos(stridePhase) * 6;
    const stepBob = Math.abs(Math.sin(stridePhase)) * (body < 40 ? 1.5 : 3);
    const mPackW = 9 + packRatio * 13;
    const mPackH = 18 + packRatio * 14;

    return (
      <g transform={`translate(0, ${-stepBob})`}>
        {/* Shadow */}
        <ellipse cx="0" cy="48" rx={14 + packRatio * 5} ry="3.2" fill={ink} fillOpacity="0.18" />

        {/* Back leg */}
        <line
          x1="2"
          y1="26"
          x2={2 - legSwing}
          y2="46"
          stroke={ink}
          strokeWidth="3.6"
          strokeLinecap="round"
        />
        {/* Front leg + optional knee wrap when injured */}
        <line
          x1="4"
          y1="26"
          x2={4 + legSwing}
          y2="46"
          stroke={ink}
          strokeWidth="3.8"
          strokeLinecap="round"
        />
        {injured && (
          <circle
            cx={4 + legSwing * 0.5}
            cy="36"
            r="3.2"
            fill={paper}
            stroke={stamp}
            strokeWidth="1.5"
          />
        )}
        {/* Shoes (with silver duct tape glint if worn) */}
        <ellipse cx={4 + legSwing + 2} cy="46.5" rx="4.2" ry="2.2" fill={ink} />
        <ellipse cx={2 - legSwing + 2} cy="46.5" rx="4" ry="2.1" fill={ink} />
        {wornGear && (
          <rect
            x={4 + legSwing}
            y="44.8"
            width="4.5"
            height="2.4"
            fill="#c9cec8"
            stroke={ink}
            strokeWidth="0.6"
          />
        )}

        {/* Upper torso leaning with fatigue & heavy pack */}
        <g transform={`rotate(${fatigueLean}, 3, 26)`}>
          {/* Backpack visibly scaled by food weight */}
          <rect
            x={-4 - mPackW}
            y={22 - mPackH}
            width={mPackW}
            height={mPackH}
            rx={packBulge ? 5 : 3}
            fill={accent}
            stroke={ink}
            strokeWidth="2"
          />
          {/* Pack compression straps */}
          <line
            x1={-3 - mPackW}
            y1={22 - mPackH * 0.65}
            x2={-5}
            y2={22 - mPackH * 0.65}
            stroke={paper}
            strokeWidth="1.4"
          />
          {packBulge && (
            /* Strapped foam sleeping pad + stuffed food top lid */
            <ellipse
              cx={-4 - mPackW * 0.5}
              cy={20 - mPackH}
              rx={mPackW * 0.48}
              ry="3.8"
              fill={stamp}
              stroke={ink}
              strokeWidth="1.5"
            />
          )}
          {packOverflow && (
            /* Dangling dry-bag / mug swinging off overloaded pack */
            <circle
              cx={-6 - mPackW}
              cy={16}
              r="3.4"
              fill={paperDark}
              stroke={ink}
              strokeWidth="1.4"
            />
          )}

          {/* Torso / rain jacket */}
          <path
            d={
              isRain || isCold
                ? 'M-3 8 L9 8 L11 27 L-5 27 Z'
                : 'M-2 8 L8 8 L9 27 L-3 27 Z'
            }
            fill={isRain || isCold ? stamp : paper}
            stroke={ink}
            strokeWidth="2"
            strokeLinejoin="round"
          />
          {/* Pack shoulder harness */}
          <line x1="-1" y1="9" x2="4" y2="23" stroke={ink} strokeWidth="2" />

          {/* Head + expressive profile */}
          <circle cx="4" cy="0" r="6.8" fill={paper} stroke={ink} strokeWidth="2" />
          {/* Hat or Rain Hood */}
          {isRain || isCold ? (
            <path
              d="M-3 1 Q-2 -9 7 -8 L10 -5 Q3 -5 0 2 Z"
              fill={stamp}
              stroke={ink}
              strokeWidth="1.6"
            />
          ) : (
            <g>
              <path d="M-3 -3 Q4 -10 10 -3 Z" fill={ink} />
              <line
                x1={isHot ? -7 : -4}
                y1="-3"
                x2={isHot ? 14 : 13}
                y2="-3"
                stroke={ink}
                strokeWidth="2.2"
                strokeLinecap="round"
              />
            </g>
          )}

          {/* Tiny readable face profile */}
          <circle cx="7.4" cy="-0.4" r="1" fill={ink} />
          {faceMood === 'stoked' && (
            <path d="M6.5 2.6 Q8.5 4.2 10 2.4" fill="none" stroke={ink} strokeWidth="1.3" strokeLinecap="round" />
          )}
          {(faceMood === 'grimace' || faceMood === 'hungry' || faceMood === 'cooked') && (
            <path d="M6.8 3.6 Q8.4 2.2 10 3.6" fill="none" stroke={ink} strokeWidth="1.3" strokeLinecap="round" />
          )}
          {(faceMood === 'steady' || faceMood === 'weary') && (
            <line x1="7" y1="3" x2="9.8" y2="3" stroke={ink} strokeWidth="1.2" strokeLinecap="round" />
          )}

          {/* Sweat bead or cold breath */}
          {(isHot || body < 45) && (
            <circle cx="13" cy="-2" r="1.4" fill={stamp} fillOpacity="0.85" />
          )}
          {isCold && (
            <ellipse cx="15" cy="1" rx="3.5" ry="1.8" fill="#ffffff" fillOpacity="0.85" />
          )}

          {/* Arm + Trekking Pole */}
          <line
            x1="5"
            y1="13"
            x2={12 + armSwing * 0.4}
            y2="23"
            stroke={ink}
            strokeWidth="2.5"
            strokeLinecap="round"
          />
          <line
            x1={12 + armSwing * 0.4}
            y1="21"
            x2={17 + armSwing * 0.7}
            y2="47"
            stroke={ink}
            strokeWidth="1.6"
          />
        </g>
      </g>
    );
  }

  // PORTRAIT MODE: Expressive full-figure woodcut hiker card with clear face, pack bulk & tells
  return (
    <div
      className={`living-hiker-frame ${previewing ? 'previewing' : ''}`}
      aria-label={`Hiker looking ${faceMood}, carrying ${foodDays.toFixed(1)} days of food`}
    >
      <svg
        viewBox="0 0 156 168"
        className="living-hiker-svg"
        role="img"
        aria-hidden="true"
      >
        <defs>
          <pattern id={`hiker-hatch-${trail.id}`} width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
            <line x1="0" y1="0" x2="0" y2="5" stroke={ink} strokeWidth="0.8" strokeOpacity="0.13" />
          </pattern>
        </defs>

        {/* Subtle topo paper backdrop */}
        <rect width="156" height="168" fill={previewing ? '#eef5ee' : paper} />
        <rect width="156" height="122" fill={`url(#hiker-hatch-${trail.id})`} />

        {/* Weather backdrop cues */}
        {isHot && (
          <g>
            <circle cx="132" cy="24" r="13" fill={stamp} fillOpacity="0.75" />
            <circle cx="132" cy="24" r="19" fill="none" stroke={stamp} strokeWidth="1.2" strokeDasharray="3 3" />
          </g>
        )}
        {isRain && (
          <g stroke={ink} strokeOpacity="0.32" strokeWidth="1.2">
            {[16, 40, 68, 96, 124, 144].map((x) => (
              <line key={x} x1={x} y1="6" x2={x - 10} y2="34" />
            ))}
          </g>
        )}
        {isCold && (
          <g fill="#ffffff" stroke={ink} strokeOpacity="0.25" strokeWidth="0.6">
            {[20, 46, 118, 138, 30, 128].map((x, i) => (
              <circle key={x} cx={x} cy={14 + i * 16} r="2.2" />
            ))}
          </g>
        )}

        {/* Ground line + shadow */}
        <rect x="0" y="138" width="156" height="30" fill={paperDark} />
        <line x1="0" y1="138" x2="156" y2="138" stroke={ink} strokeWidth="1.6" />
        <ellipse cx="82" cy="144" rx={26 + packRatio * 10} ry="5" fill={ink} fillOpacity="0.16" />

        {/* Hiker figure anchored at feet (82, 142) */}
        <g transform="translate(82, 142)">
          {/* Back & Front Legs */}
          <path
            d="M-6 -46 L-12 -2"
            stroke={ink}
            strokeWidth="7.5"
            strokeLinecap="round"
          />
          <path
            d="M8 -46 L14 -2"
            stroke={ink}
            strokeWidth="7.8"
            strokeLinecap="round"
          />
          {/* White athletic bandage on knee when hurt / sore */}
          {injured && (
            <g>
              <rect x="6" y="-29" width="11" height="8" rx="2" fill="#fbf9f3" stroke={stamp} strokeWidth="1.6" />
              <line x1="6" y1="-25" x2="17" y2="-25" stroke={stamp} strokeWidth="1" />
            </g>
          )}

          {/* Trail runners / boots */}
          <path d="M-19 0 L-5 0 L-7 -6 L-16 -6 Z" fill={ink} />
          <path d="M7 0 L24 0 L21 -6 L10 -6 Z" fill={ink} />
          {/* Silver duct tape wrapped around blown-out shoe when gear < 48 */}
          {wornGear && (
            <g>
              <rect x="13" y="-5.5" width="9" height="5" rx="1" fill="#cdd2cc" stroke={ink} strokeWidth="0.9" />
              <line x1="15" y1="-5" x2="19" y2="-0.8" stroke={ink} strokeWidth="0.8" />
            </g>
          )}

          {/* Torso + Pack group with authentic fatigue hunch */}
          <g transform={`rotate(${fatigueLean}, 2, -46)`}>
            {/* BACKPACK — visibly grows & bulges with 0..5d of food */}
            <g>
              <rect
                x={-10 - packW}
                y={-42 - packH}
                width={packW}
                height={packH}
                rx={packBulge ? 8 : 5}
                fill={accent}
                stroke={ink}
                strokeWidth="2.2"
              />
              {/* Side pocket / rolled straps */}
              <line
                x1={-9 - packW}
                y1={-42 - packH * 0.62}
                x2={-11}
                y2={-42 - packH * 0.62}
                stroke={paper}
                strokeWidth="2"
              />
              <line
                x1={-9 - packW}
                y1={-42 - packH * 0.28}
                x2={-11}
                y2={-42 - packH * 0.28}
                stroke={paper}
                strokeWidth="1.8"
              />
              {/* Strapped sleeping pad + bulging lid when carrying heavy food (>= 3.6d) */}
              {packBulge && (
                <g>
                  <ellipse
                    cx={-10 - packW * 0.5}
                    cy={-45 - packH}
                    rx={packW * 0.46}
                    ry="6.5"
                    fill={stamp}
                    stroke={ink}
                    strokeWidth="1.8"
                  />
                  <line
                    x1={-10 - packW * 0.72}
                    y1={-50 - packH}
                    x2={-10 - packW * 0.72}
                    y2={-38 - packH}
                    stroke={ink}
                    strokeWidth="1.5"
                  />
                  <line
                    x1={-10 - packW * 0.28}
                    y1={-50 - packH}
                    x2={-10 - packW * 0.28}
                    y2={-38 - packH}
                    stroke={ink}
                    strokeWidth="1.5"
                  />
                </g>
              )}
              {/* Bursting 4.3d+ dry bag & titanium mug dangling off the back */}
              {packOverflow && (
                <g>
                  <rect
                    x={-18 - packW}
                    y={-58}
                    width="11"
                    height="14"
                    rx="3"
                    fill="#e6c45a"
                    stroke={ink}
                    strokeWidth="1.6"
                  />
                  <path
                    d={`M${-12 - packW} -58 Q${-9 - packW} -64 ${-10 - packW} -54`}
                    fill="none"
                    stroke={ink}
                    strokeWidth="1.4"
                  />
                </g>
              )}
              {/* Duct tape patch on worn pack */}
              {wornGear && (
                <rect
                  x={-8 - packW * 0.65}
                  y={-58}
                  width="11"
                  height="6"
                  transform={`rotate(-14, ${-8 - packW * 0.65}, -58)`}
                  fill="#cdd2cc"
                  stroke={ink}
                  strokeWidth="1"
                />
              )}
            </g>

            {/* Torso / Shirt / Rain Poncho */}
            <path
              d={
                isRain || isCold
                  ? 'M-14 -86 L15 -86 L20 -42 L-18 -42 Z'
                  : 'M-11 -86 L14 -86 L15 -44 L-12 -44 Z'
              }
              fill={isRain || isCold ? stamp : '#fbf8f1'}
              stroke={ink}
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
            {/* Hip belt & shoulder strap */}
            <rect x="-13" y="-50" width="29" height="6" rx="2" fill={accent} stroke={ink} strokeWidth="1.6" />
            <path d="M-8 -86 L3 -50" stroke={ink} strokeWidth="3.2" strokeLinecap="round" />

            {/* EXPRESSIVE HEAD & FACE */}
            <g transform="translate(4, -104)">
              {/* Neck */}
              <rect x="-5" y="10" width="9" height="9" fill={paper} stroke={ink} strokeWidth="1.8" />
              {/* Face oval (slightly gaunt when hungry) */}
              <ellipse
                cx="2"
                cy="0"
                rx={faceMood === 'hungry' ? 13.5 : 15}
                ry="16"
                fill="#faf4e8"
                stroke={ink}
                strokeWidth="2.2"
              />

              {/* Hollow cheek shadow when starving */}
              {faceMood === 'hungry' && (
                <g stroke={ink} strokeOpacity="0.45" strokeWidth="1.2" fill="none">
                  <path d="M-4 3 Q-2 6 -4 9" />
                  <path d="M10 3 Q8 6 10 9" />
                </g>
              )}

              {/* EYES & BROWS — distinct emotions */}
              {faceMood === 'stoked' && (
                <g fill="none" stroke={ink} strokeWidth="2" strokeLinecap="round">
                  {/* Happy crinkled eyes */}
                  <path d="M-4 -2 Q-1 -5 2 -2" />
                  <path d="M6 -2 Q9 -5 12 -2" />
                  {/* Warm grin */}
                  <path d="M-2 6 Q4.5 12 11 5.5" />
                </g>
              )}

              {faceMood === 'steady' && (
                <g>
                  <circle cx="-1" cy="-2" r="1.8" fill={ink} />
                  <circle cx="9" cy="-2" r="1.8" fill={ink} />
                  <line x1="-4.5" y1="-6" x2="2" y2="-5.5" stroke={ink} strokeWidth="1.5" strokeLinecap="round" />
                  <line x1="6" y1="-5.5" x2="12.5" y2="-6" stroke={ink} strokeWidth="1.5" strokeLinecap="round" />
                  <path d="M0 7 Q4.5 8.5 9.5 6.8" fill="none" stroke={ink} strokeWidth="1.8" strokeLinecap="round" />
                </g>
              )}

              {faceMood === 'weary' && (
                <g>
                  {/* Heavy-lidded tired eyes + under-eye bags */}
                  <line x1="-4" y1="-2.5" x2="2" y2="-2.5" stroke={ink} strokeWidth="2" strokeLinecap="round" />
                  <line x1="6" y1="-2.5" x2="12" y2="-2.5" stroke={ink} strokeWidth="2" strokeLinecap="round" />
                  <circle cx="-1" cy="-1" r="1.3" fill={ink} />
                  <circle cx="9" cy="-1" r="1.3" fill={ink} />
                  <path d="M-3 1.5 Q-1 3 1 1.5" fill="none" stroke={ink} strokeOpacity="0.45" strokeWidth="1" />
                  <path d="M7 1.5 Q9 3 11 1.5" fill="none" stroke={ink} strokeOpacity="0.45" strokeWidth="1" />
                  <line x1="0" y1="7.5" x2="8.5" y2="6.8" stroke={ink} strokeWidth="1.8" strokeLinecap="round" />
                </g>
              )}

              {faceMood === 'hungry' && (
                <g>
                  {/* Wide hollow hungry eyes + shaky open frown */}
                  <circle cx="-1" cy="-2" r="2.6" fill="#fff" stroke={ink} strokeWidth="1.5" />
                  <circle cx="-0.6" cy="-2" r="1.1" fill={ink} />
                  <circle cx="9" cy="-2" r="2.6" fill="#fff" stroke={ink} strokeWidth="1.5" />
                  <circle cx="9.4" cy="-2" r="1.1" fill={ink} />
                  <path d="M-4 -6.5 L2 -5" stroke={ink} strokeWidth="1.5" strokeLinecap="round" />
                  <path d="M12 -6.5 L6 -5" stroke={ink} strokeWidth="1.5" strokeLinecap="round" />
                  <ellipse cx="4.5" cy="7.5" rx="3.5" ry="2.2" fill="none" stroke={ink} strokeWidth="1.6" />
                </g>
              )}

              {faceMood === 'grimace' && (
                <g fill="none" stroke={ink} strokeWidth="1.8" strokeLinecap="round">
                  {/* Squinting pained eyes + gritted wave mouth */}
                  <path d="M-4 -3 L1.5 -1.5 L-4 0" />
                  <path d="M12 -3 L6.5 -1.5 L12 0" />
                  <path d="M-1 8 Q2 5.5 5 8 Q8 5.5 10.5 8" />
                </g>
              )}

              {faceMood === 'cooked' && (
                <g>
                  {/* Thousand-yard stare */}
                  <circle cx="-1" cy="-2" r="2.5" fill="#fff" stroke={ink} strokeWidth="1.4" />
                  <circle cx="-1" cy="-2" r="0.9" fill={ink} />
                  <circle cx="9" cy="-2" r="2.5" fill="#fff" stroke={ink} strokeWidth="1.4" />
                  <circle cx="9" cy="-2" r="0.9" fill={ink} />
                  <path d="M-3 2 Q-1 4 1 2" fill="none" stroke={ink} strokeOpacity="0.6" strokeWidth="1.2" />
                  <path d="M7 2 Q9 4 11 2" fill="none" stroke={ink} strokeOpacity="0.6" strokeWidth="1.2" />
                  <path d="M-1 9 Q4.5 4.5 10 9" fill="none" stroke={ink} strokeWidth="1.9" strokeLinecap="round" />
                </g>
              )}

              {/* Trail Hat OR Rain Hood */}
              {isRain || isCold ? (
                <path
                  d="M-15 0 Q-16 -22 3 -21 Q18 -20 17 -6 L14 -8 Q4 -12 -9 -8 Q-12 -2 -13 4 Z"
                  fill={stamp}
                  stroke={ink}
                  strokeWidth="2"
                />
              ) : (
                <g>
                  <path d="M-13 -9 Q2 -25 16 -9 Z" fill={ink} />
                  <line
                    x1={isHot ? -22 : -16}
                    y1="-9"
                    x2={isHot ? 25 : 22}
                    y2="-9"
                    stroke={ink}
                    strokeWidth="3.2"
                    strokeLinecap="round"
                  />
                </g>
              )}

              {/* Sweat drop when hot or exhausted */}
              {(isHot || body < 50) && (
                <path
                  d="M19 -5 Q23 0 19 3 Q15 0 19 -5 Z"
                  fill={stamp}
                  stroke={ink}
                  strokeWidth="1"
                />
              )}

              {/* Cold breath puff in snow */}
              {isCold && (
                <g fill="#ffffff" fillOpacity="0.88" stroke={ink} strokeOpacity="0.3" strokeWidth="0.9">
                  <ellipse cx="22" cy="7" rx="6" ry="3.5" />
                  <circle cx="29" cy="5" r="2.4" />
                </g>
              )}
            </g>

            {/* Front Arm & Trekking Pole */}
            <path
              d="M9 -78 L23 -55"
              stroke={ink}
              strokeWidth="4.8"
              strokeLinecap="round"
            />
            <line x1="23" y1="-58" x2="31" y2="0" stroke={ink} strokeWidth="2.4" strokeLinecap="round" />
            <line x1="27" y1="-7" x2="35" y2="-7" stroke={ink} strokeWidth="2" />
          </g>
        </g>

        {/* Bottom-left pack weight ink stamp */}
        <g transform="translate(8, 157)">
          <text
            fontFamily="IBM Plex Mono, monospace"
            fontSize="8.8"
            fontWeight="700"
            fill={ink}
            fillOpacity="0.72"
          >
            {packOverflow
              ? 'HEAVY LOAD'
              : packBulge
                ? 'FULL PACK'
                : foodDays <= 1.2
                  ? 'LIGHT / LOW'
                  : 'BALANCED'}
          </text>
        </g>
      </svg>
    </div>
  );
}
