import { ARCHETYPES, GEAR_ITEMS, ORGANIC_TRAIL_NAMES } from '../data/archetypes';
import {
  evaluateFoodCombo,
  getFoodStaples,
  MAX_FOOD_DAYS,
  type FoodItemId,
} from '../data/food';
import { SHARED_EVENTS } from '../data/sharedEvents';
import {
  buildTramilyEncounter,
  createInitialTramily,
  generateRegisterNote,
  maybeSpawnLoomingThreat,
} from '../data/story';
import { getTrail } from '../data/trails';
import { hashSeedToInt, nextRandom, normalizeSeed, pickFrom } from './rng';
import type {
  ArchetypeId,
  EventChoice,
  LoomingThreat,
  MicroGameKind,
  RunState,
  StatDelta,
  TrailConfig,
  TrailEvent,
  TrailId,
  TramilyMember,
  Waypoint,
} from '../types/game';

const MONTH_DAYS = [
  ['Jan', 31],
  ['Feb', 28],
  ['Mar', 31],
  ['Apr', 30],
  ['May', 31],
  ['Jun', 30],
  ['Jul', 31],
  ['Aug', 31],
  ['Sep', 30],
  ['Oct', 31],
  ['Nov', 30],
  ['Dec', 31],
] as const;

export function formatDayOfYear(dayOfYear: number): string {
  let d = ((Math.floor(dayOfYear) - 1) % 365 + 365) % 365 + 1;
  for (const [mon, len] of MONTH_DAYS) {
    if (d <= len) return `${mon} ${d}`;
    d -= len;
  }
  return 'Dec 31';
}

export function formatCoords(lat: number, lon: number): string {
  const ns = lat >= 0 ? 'N' : 'S';
  const ew = lon >= 0 ? 'E' : 'W';
  return `${Math.abs(lat).toFixed(4)}° ${ns}, ${Math.abs(lon).toFixed(4)}° ${ew}`;
}

export function formatMoney(amount: number, trail: TrailConfig): string {
  const rounded = Math.round(amount);
  const abs = Math.abs(rounded).toLocaleString();
  const sign = rounded < 0 ? '-' : '';
  return `${sign}${trail.currencySymbol}${abs}`;
}

export function scaleCurrency(usdAmount: number, trail: TrailConfig): number {
  if (trail.id === 'shikoku') return Math.round(usdAmount * 110);
  if (trail.id === 'kungsleden') return Math.round(usdAmount * 8.5);
  if (trail.id === 'te-araroa') return Math.round(usdAmount * 1.45);
  return Math.round(usdAmount);
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function createNewRun(
  trailId: TrailId,
  archetypeId: ArchetypeId,
  gearIds: string[],
  rawSeed: string
): RunState {
  const trail = getTrail(trailId);
  const archetype = ARCHETYPES.find((a) => a.id === archetypeId) ?? ARCHETYPES[0];
  const seed = normalizeSeed(rawSeed);
  const rngState = hashSeedToInt(`${trailId}:${seed}`);
  const startWp = trail.waypoints[0];
  const cashBonusScaled = scaleCurrency(archetype.modifiers.cashBonus, trail);

  return {
    id: `run-${trailId}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    trailId,
    seed,
    rngState,
    archetypeId,
    gearIds,
    trailName: null,
    trailNameCandidate: null,
    waypointIndex: 0,
    day: 1,
    dayOfYear: trail.startDayOfYear,
    weather: 'Clear',
    body: archetype.modifiers.bodyMax,
    morale: archetype.modifiers.moraleStart,
    foodDays: 3.5,
    pantry: ['ramen', 'peanut-butter', 'crackers', 'regional'],
    water: 100,
    cash: Math.max(scaleCurrency(180, trail), trail.startingCash + cashBonusScaled),
    gear: archetype.modifiers.gearStart,
    specialGauge: trail.signatureGauge.initial,
    conditions: [],
    pace: 'steady',
    rations: 'normal',
    camp: 'shelter',
    zeroDaysTaken: 0,
    microGamesWon: 0,
    eventsSeen: [],
    discoveredLandmarks: [startWp.id],
    tramily: createInitialTramily(trailId),
    activeThreat: null,
    registerNote: null,
    choicesMemory: [],
    cumulativeElevGainFt: 0,
    activeEvent: null,
    lastOutcome: {
      title: `Mile 0 — ${startWp.name}`,
      text: startWp.fieldNote,
      deltas: [`Seed ${seed}`, `${trail.startDateLabel} Start`, '3.5d Food Bag'],
    },
    pendingMicroGame: null,
    status: 'active',
    log: [
      {
        day: 1,
        waypointName: startWp.name,
        distance: startWp.distance,
        text: `Stepped onto the ${trail.name} at ${startWp.name} as a ${archetype.name}.`,
        kind: 'milestone',
      },
    ],
    updatedAt: Date.now(),
  };
}

function hasGearTag(run: RunState, tag: string): boolean {
  return run.gearIds.some((id) => GEAR_ITEMS.find((g) => g.id === id)?.tag === tag);
}

export interface StretchForecast {
  legDist: number;
  elevDiff: number;
  estDays: number;
  estFoodBurn: number;
  estCampCost: number;
  nextResupplyWp: Waypoint | null;
  distToResupply: number;
  estFoodToResupply: number;
  estDaysToResupply: number;
  lowFoodWarning: boolean;
}

function calcStretchNumbers(
  run: RunState,
  trail: TrailConfig,
  fromIdx: number,
  toIdx: number
): { legDist: number; elevDiff: number; estDays: number; estFoodBurn: number; estCampCost: number } {
  const archetype = ARCHETYPES.find((a) => a.id === run.archetypeId) ?? ARCHETYPES[0];
  const prevWp = trail.waypoints[fromIdx];
  const nextWp = trail.waypoints[toIdx];
  const legDist = Math.max(1, nextWp.distance - prevWp.distance);
  const elevDiff = nextWp.elevationFt - prevWp.elevationFt;
  const climbFactor = Math.max(0, elevDiff) / 3800;
  const progressRatio = toIdx / Math.max(1, trail.waypoints.length - 1);

  const baseDailyDist =
    trail.id === 'kungsleden'
      ? 19
      : trail.id === 'ght'
        ? 14
        : trail.id === 'shikoku'
          ? 27
          : trail.id === 'te-araroa'
            ? 24
            : 18.5;

  const paceMult = run.pace === 'cruising' ? 0.84 : run.pace === 'crushing' ? 1.24 : 1.0;
  const trailLegsBonus =
    run.archetypeId === 'office-escapee' && progressRatio > 0.2 ? 1.12 : 1.0;
  const shoeSpeedBonus = hasGearTag(run, 'fast-shoes') ? 1.06 : 1.0;
  const conditionSlowdown = run.conditions.length > 0 ? 0.88 : 1.0;

  const effectiveDaily =
    baseDailyDist *
    archetype.modifiers.speedMult *
    paceMult *
    trailLegsBonus *
    shoeSpeedBonus *
    conditionSlowdown;

  const estDays = Math.max(1, Math.round(legDist / effectiveDaily + climbFactor * 0.55));
  const foodRate = run.rations === 'lean' ? 0.28 : run.rations === 'feast' ? 0.52 : 0.38;
  const estFoodBurn = Math.round(Math.min(2.8, Math.max(0.5, estDays * foodRate * 0.35)) * 10) / 10;

  let estCampCost = 0;
  if (run.camp === 'town' && nextWp.isResupply) {
    estCampCost = scaleCurrency(35, trail);
  }
  return { legDist, elevDiff, estDays, estFoodBurn, estCampCost };
}

export function estimateNextStretch(run: RunState, trail: TrailConfig): StretchForecast | null {
  if (run.waypointIndex >= trail.waypoints.length - 1) return null;
  const immediate = calcStretchNumbers(run, trail, run.waypointIndex, run.waypointIndex + 1);

  // Find next Resupply Town ahead (or terminus)
  let nextResupplyIdx = -1;
  for (let i = run.waypointIndex + 1; i < trail.waypoints.length; i++) {
    if (trail.waypoints[i].isResupply || i === trail.waypoints.length - 1) {
      nextResupplyIdx = i;
      break;
    }
  }

  let estDaysToResupply = immediate.estDays;
  let estFoodToResupply = immediate.estFoodBurn;
  let distToResupply = immediate.legDist;
  let nextResupplyWp: Waypoint | null = null;

  if (nextResupplyIdx > run.waypointIndex) {
    nextResupplyWp = trail.waypoints[nextResupplyIdx];
    distToResupply = Math.max(1, nextResupplyWp.distance - trail.waypoints[run.waypointIndex].distance);
    estDaysToResupply = 0;
    estFoodToResupply = 0;
    for (let i = run.waypointIndex; i < nextResupplyIdx; i++) {
      const seg = calcStretchNumbers(run, trail, i, i + 1);
      estDaysToResupply += seg.estDays;
      estFoodToResupply += seg.estFoodBurn;
    }
    estFoodToResupply = Math.round(estFoodToResupply * 10) / 10;
  }

  return {
    ...immediate,
    nextResupplyWp,
    distToResupply,
    estDaysToResupply,
    estFoodToResupply,
    lowFoodWarning: run.foodDays + 0.05 < estFoodToResupply,
  };
}

function applyDelta(
  run: RunState,
  delta: StatDelta,
  trail: TrailConfig
): { next: RunState; labels: string[] } {
  const labels: string[] = [];
  let {
    body,
    morale,
    foodDays,
    water,
    cash,
    gear,
    day,
    dayOfYear,
    specialGauge,
    conditions,
    zeroDaysTaken,
  } = run;
  conditions = [...conditions];

  if (delta.body) {
    body = clamp(Math.round(body + delta.body), 0, 100);
    labels.push(`${delta.body > 0 ? '+' : ''}${Math.round(delta.body)} Body`);
  }
  if (delta.morale) {
    morale = clamp(Math.round(morale + delta.morale), 0, 100);
    labels.push(`${delta.morale > 0 ? '+' : ''}${Math.round(delta.morale)} Morale`);
  }
  if (delta.foodDays) {
    foodDays = clamp(Math.round((foodDays + delta.foodDays) * 10) / 10, 0, MAX_FOOD_DAYS);
    labels.push(`${delta.foodDays > 0 ? '+' : ''}${delta.foodDays}d Food`);
  }
  if (delta.water) {
    water = clamp(Math.round(water + delta.water), 0, 100);
    labels.push(`${delta.water > 0 ? '+' : ''}${Math.round(delta.water)}% Water`);
  }
  if (delta.cash) {
    cash = Math.max(0, Math.round(cash + delta.cash));
    labels.push(`${delta.cash > 0 ? '+' : ''}${formatMoney(delta.cash, trail)}`);
  }
  if (delta.gear) {
    gear = clamp(Math.round(gear + delta.gear), 0, 100);
    labels.push(`${delta.gear > 0 ? '+' : ''}${Math.round(delta.gear)}% Gear`);
  }
  if (delta.days) {
    day += delta.days;
    dayOfYear += delta.days;
    if (delta.days > 0) zeroDaysTaken += delta.days;
    labels.push(`+${delta.days}d`);
  }
  if (delta.specialGauge) {
    specialGauge = clamp(
      Math.round(specialGauge + delta.specialGauge),
      0,
      trail.signatureGauge.max
    );
    labels.push(
      `${delta.specialGauge > 0 ? '+' : ''}${delta.specialGauge} ${trail.signatureGauge.shortLabel}`
    );
  }
  if (delta.addCondition && !conditions.includes(delta.addCondition)) {
    conditions.push(delta.addCondition);
    labels.push(`! ${delta.addCondition}`);
  }
  if (delta.clearCondition && conditions.includes(delta.clearCondition)) {
    conditions = conditions.filter((c) => c !== delta.clearCondition);
    labels.push(`Cured ${delta.clearCondition}`);
  }

  return {
    next: {
      ...run,
      body,
      morale,
      foodDays,
      water,
      cash,
      gear,
      day,
      dayOfYear,
      specialGauge,
      conditions,
      zeroDaysTaken,
    },
    labels,
  };
}

function checkRunEnd(run: RunState, trail: TrailConfig, fatalOverride?: string): RunState {
  if (run.status !== 'active') return run;

  if (fatalOverride) {
    return {
      ...run,
      status: 'fatal',
      activeEvent: null,
      pendingMicroGame: null,
      endReason: fatalOverride,
    };
  }

  if (run.body <= 0) {
    return {
      ...run,
      status: 'bailed',
      activeEvent: null,
      pendingMicroGame: null,
      endReason: `Your body called time at ${trail.waypoints[run.waypointIndex].name}. You hitched off trail to recover and live to hike another season.`,
    };
  }

  if (run.morale <= 0) {
    return {
      ...run,
      status: 'bailed',
      activeEvent: null,
      pendingMicroGame: null,
      endReason: `Mentally cooked at ${trail.waypoints[run.waypointIndex].name}. You stepped off at a road crossing, bought a bus ticket home, and swore off instant ramen forever.`,
    };
  }

  if (run.dayOfYear > trail.seasonDeadlineDay) {
    return {
      ...run,
      status: 'bailed',
      activeEvent: null,
      pendingMicroGame: null,
      endReason: `The season window slammed shut (${trail.seasonDeadlineLabel}) before you reached ${trail.waypoints[trail.waypoints.length - 1].name}.`,
    };
  }

  if (run.waypointIndex >= trail.waypoints.length - 1 && !run.activeEvent && !run.pendingMicroGame) {
    return {
      ...run,
      status: 'completed',
      specialGauge:
        trail.id === 'shikoku' ? Math.min(88, Math.max(run.specialGauge, 88)) : run.specialGauge,
      endReason: `You touched the final terminus at ${trail.waypoints[trail.waypoints.length - 1].name} in ${run.day} days!`,
    };
  }

  return run;
}

function rollWeather(
  wp: Waypoint,
  rngState: number
): [RunState['weather'], number] {
  const [r, nextState] = nextRandom(rngState);
  if (wp.biome === 'desert') {
    if (r < 0.48) return ['Clear', nextState];
    if (r < 0.78) return ['Heatwave', nextState];
    if (r < 0.92) return ['High Wind', nextState];
    return ['Rain', nextState];
  }
  if (wp.biome === 'himalaya' || wp.biome === 'high-sierra' || wp.biome === 'rockies') {
    if (r < 0.42) return ['Clear', nextState];
    if (r < 0.65) return ['Overcast', nextState];
    if (r < 0.84) return ['High Wind', nextState];
    return ['Snow Squall', nextState];
  }
  if (wp.biome === 'storm' || wp.biome === 'nz-river') {
    if (r < 0.3) return ['Clear', nextState];
    if (r < 0.55) return ['Overcast', nextState];
    if (r < 0.85) return ['Rain', nextState];
    return ['High Wind', nextState];
  }
  if (r < 0.45) return ['Clear', nextState];
  if (r < 0.72) return ['Overcast', nextState];
  if (r < 0.92) return ['Rain', nextState];
  return ['High Wind', nextState];
}

function selectEventForWaypoint(
  run: RunState,
  trail: TrailConfig,
  wp: Waypoint,
  rngState: number
): [TrailEvent | null, number] {
  const unseenTrailSpecial = trail.events.filter(
    (e) =>
      !run.eventsSeen.includes(e.id) &&
      e.requiresSpecial &&
      e.requiresSpecial === wp.special
  );
  if (unseenTrailSpecial.length > 0) {
    return [unseenTrailSpecial[0], rngState];
  }

  // Dynamic PCT random wildfire season challenge (CA/OR/WA legs past Mile 300)
  if (trail.id === 'pct' && wp.distance >= 350) {
    const unseenFires = trail.events.filter(
      (e) =>
        !run.eventsSeen.includes(e.id) &&
        (e.id === 'pct-fire-random-1' || e.id === 'pct-fire-random-2')
    );
    if (unseenFires.length > 0) {
      const [fireRoll, sFire] = nextRandom(rngState);
      if (fireRoll < 0.28) {
        const [pickedFire, sFire2] = pickFrom(unseenFires, sFire);
        return [pickedFire, sFire2];
      }
      rngState = sFire;
    }
  }

  // Trigger an event on ~52% of granular legs so 20-27 stops stays snappy (~15-20 mins)
  const [roll, s1] = nextRandom(rngState);
  if (roll > 0.56 && run.waypointIndex < trail.waypoints.length - 1) {
    return [null, s1];
  }

  const unseenTrail = trail.events.filter(
    (e) =>
      !run.eventsSeen.includes(e.id) &&
      !e.requiresSpecial &&
      e.id !== 'pct-fire-random-1' &&
      e.id !== 'pct-fire-random-2'
  );
  const unseenShared = SHARED_EVENTS.filter((e) => !run.eventsSeen.includes(e.id));

  // Scale shared event prices cleanly to the trail's local currency
  const scaleEvent = (ev: TrailEvent, isShared: boolean): TrailEvent => {
    if (!isShared || trail.currencySymbol === '$') return ev;
    return {
      ...ev,
      choices: ev.choices.map((c) => {
        const scaledCashReq = c.requireCash ? scaleCurrency(c.requireCash, trail) : undefined;
        const scaledDeltaCash = c.delta.cash ? scaleCurrency(c.delta.cash, trail) : undefined;
        const scaledRiskCash = c.riskDelta?.cash ? scaleCurrency(c.riskDelta.cash, trail) : undefined;
        return {
          ...c,
          requireCash: scaledCashReq,
          delta: { ...c.delta, ...(scaledDeltaCash !== undefined ? { cash: scaledDeltaCash } : {}) },
          riskDelta: c.riskDelta
            ? { ...c.riskDelta, ...(scaledRiskCash !== undefined ? { cash: scaledRiskCash } : {}) }
            : undefined,
        };
      }),
    };
  };

  if (unseenTrail.length > 0 && roll < 0.34) {
    const [picked, s2] = pickFrom(unseenTrail, s1);
    return [picked, s2];
  }
  if (unseenShared.length > 0) {
    const [picked, s2] = pickFrom(unseenShared, s1);
    return [scaleEvent(picked, true), s2];
  }
  if (unseenTrail.length > 0) {
    const [picked, s2] = pickFrom(unseenTrail, s1);
    return [picked, s2];
  }
  return [null, s1];
}

const TRAIL_CAMP_MENUS: Record<TrailId, readonly string[]> = {
  at: [
    'Camp menu: Ramen Bomb thickened with Idahoan mashed potatoes & crushed Cheetos.',
    'Camp menu: Crunchy peanut butter scooped straight from the plastic jar with a tortilla.',
    'Camp menu: Lukewarm Knorr Spanish Rice with a foil tuna packet & stolen diner hot sauce.',
    'Camp menu: Two gas-station Honey Buns smashed flat at the bottom of your food bag.',
  ],
  pct: [
    'Camp menu: Cold-soaked refried beans & Fritos shaking in a scratched Talenti gelato jar.',
    'Camp menu: Peanut butter, melted M&Ms, and olive oil rolled inside a flour tortilla.',
    'Camp menu: Crushed chili-lime ramen mixed with instant potatoes & dehydrated cheese.',
    'Camp menu: Half a bag of gummy worms, a warm Snickers, and electrolyte sludge.',
  ],
  cdt: [
    'Camp menu: Ramen Bomb with pepperoni chunks, crushed corn chips, and mystery spice dust.',
    'Camp menu: Peanut butter on a slightly stale tortilla plus half a squashed Snickers.',
    'Camp menu: Rehydrated chili mac eaten straight out of a Ziploc freezer bag.',
    'Camp menu: Two gas-station beef sticks and a fistful of warm trail mix.',
  ],
  'te-araroa': [
    'Camp menu: Backcountry Cuisine lamb curry washed down with billy tea & ginger nuts.',
    'Camp menu: Cold Four Square steak-and-cheese pie carried six hours in your hipbelt.',
    'Camp menu: Half a block of Whitaker\'s peanut slab & instant noodles in a DOC hut.',
    'Camp menu: Peanut butter on squashed wraps with two honesty-box feijoas.',
  ],
  ght: [
    'Camp menu: Steaming brass plate of Dal Bhat—and you shamelessly accepted free thirds.',
    'Camp menu: Sherpa garlic soup, Tibetan fried bread, and salty yak butter tea.',
    'Camp menu: Instant Wai-Wai noodles eaten dry like crisps at 4,900 meters.',
    'Camp menu: Tsampa (roasted barley flour) kneaded with hot tea by the yak-dung stove.',
  ],
  shikoku: [
    'Camp menu: Lawson tuna-mayo onigiri, hot Boss coffee, and two osettai mikan oranges.',
    'Camp menu: ¥300 handmade Sanuki udon bowl slurped beside a rural temple gate.',
    'Camp menu: Convenience-store curry bun, Pocari Sweat, and red bean dorayaki.',
    'Camp menu: Piping-hot canned corn potage soup from a misty roadside vending machine.',
  ],
  kungsleden: [
    'Camp menu: Rye knäckebröd slathered in Kalles Kaviar smoked cod roe from a blue tube.',
    'Camp menu: Reindeer stew heated over a camp stove after a 90°C STF birch-wood sauna.',
    'Camp menu: Freeze-dried moose pasta, warm lingonsaft, and a pocket cinnamon bun (kanelbulle).',
    'Camp menu: Cloudberry jam on crispy waffles with strong dark Swedish fika coffee.',
  ],
};

const TRAIL_RESUPPLY_TEXT: Record<TrailId, string> = {
  at: 'Stuffed your pack with 4 days of Ramen Bombs, crunchy peanut butter, Pop-Tarts, tortillas, and Honey Buns.',
  pct: 'Loaded up on cold-soak beans, tortillas, peanut butter jars, Fritos, Snickers, and electrolyte packets.',
  cdt: 'Raided the small-town aisle for instant potatoes, pepperoni, tuna packets, peanut butter, and cheap ramen.',
  'te-araroa': 'Hit the local Four Square for steak-and-cheese pies, Whitaker\'s chocolate, wraps, oats, and tuna sachets.',
  ght: 'Restocked trekking rations: Wai-Wai noodles, dried yak cheese, roasted barley tsampa, and high-altitude Snickers.',
  shikoku: 'Stocked up at the local konbini: tuna-mayo onigiri, Pocari Sweat, calorie blocks, and temple stamp coins.',
  kungsleden: 'Raided the STF mountain shop for crispbread, Kalles Kaviar tubes, reindeer stew, oats, and kanelbullar.',
};

export function advanceLeg(run: RunState): RunState {
  if (run.status !== 'active' || run.activeEvent || run.pendingMicroGame) return run;

  const trail = getTrail(run.trailId);
  const archetype = ARCHETYPES.find((a) => a.id === run.archetypeId) ?? ARCHETYPES[0];
  const prevWp = trail.waypoints[run.waypointIndex];
  const nextIndex = Math.min(run.waypointIndex + 1, trail.waypoints.length - 1);
  const nextWp = trail.waypoints[nextIndex];

  const legDist = Math.max(1, nextWp.distance - prevWp.distance);
  const elevDiff = nextWp.elevationFt - prevWp.elevationFt;
  const climbFactor = Math.max(0, elevDiff) / 3800;
  const progressRatio = nextIndex / (trail.waypoints.length - 1);

  // Typical daily pace in the trail's unit (calibrated for granular 20-27 stop runs)
  const baseDailyDist =
    trail.id === 'kungsleden'
      ? 19
      : trail.id === 'ght'
        ? 14
        : trail.id === 'shikoku'
          ? 27
          : trail.id === 'te-araroa'
            ? 24
            : 18.5;

  const paceMult = run.pace === 'cruising' ? 0.84 : run.pace === 'crushing' ? 1.24 : 1.0;
  const trailLegsBonus =
    run.archetypeId === 'office-escapee' && progressRatio > 0.2 ? 1.12 : 1.0;
  const shoeSpeedBonus = hasGearTag(run, 'fast-shoes') ? 1.06 : 1.0;
  const conditionSlowdown = run.conditions.length > 0 ? 0.88 : 1.0;

  const effectiveDaily =
    baseDailyDist *
    archetype.modifiers.speedMult *
    paceMult *
    trailLegsBonus *
    shoeSpeedBonus *
    conditionSlowdown;

  const legDays = Math.max(1, Math.round(legDist / effectiveDaily + climbFactor * 0.55));

  let rng = run.rngState;
  const [weather, rng1] = rollWeather(nextWp, rng);
  rng = rng1;

  // Scaled for granular legs so resupplies feel right every 2-4 stops
  const foodRate = run.rations === 'lean' ? 0.28 : run.rations === 'feast' ? 0.52 : 0.38;
  const foodUsed = Math.round(Math.min(2.8, Math.max(0.5, legDays * foodRate * 0.35)) * 10) / 10;

  let bodyDelta =
    run.pace === 'crushing' ? -6 : run.pace === 'cruising' ? 2 : -2;
  bodyDelta -= Math.round(climbFactor * 3);
  if (run.rations === 'lean') bodyDelta -= 4;
  if (run.rations === 'feast') bodyDelta += 3;
  if (run.foodDays - foodUsed <= 0.15) bodyDelta -= 11;
  if (run.conditions.includes('Giardia') || run.conditions.includes('Norovirus')) bodyDelta -= 6;
  if (run.conditions.includes('Blisters') && !hasGearTag(run, 'medkit')) bodyDelta -= 3;

  // Cold / storm protection
  const isHarshWeather = weather === 'Rain' || weather === 'Snow Squall' || weather === 'High Wind';
  if (isHarshWeather) {
    let stormHit = 4 + Math.round(archetype.modifiers.coldPenalty * 0.7);
    if (hasGearTag(run, 'storm-shelter')) stormHit -= 3;
    if (hasGearTag(run, 'traction') && weather === 'Snow Squall') stormHit -= 2;
    bodyDelta -= Math.max(1, stormHit);
  }

  let moraleDelta = isHarshWeather ? -4 : 3;
  if (hasGearTag(run, 'stove') && isHarshWeather) moraleDelta += 3;
  if (run.camp === 'town' && nextWp.isResupply) moraleDelta += 4;
  if (run.pace === 'crushing') moraleDelta -= 3;
  if (run.rations === 'feast') moraleDelta += 3;
  if (run.foodDays - foodUsed <= 0.15) moraleDelta -= 10;

  let waterDelta =
    nextWp.biome === 'desert' || weather === 'Heatwave' ? -22 : -6;
  if (nextWp.isResupply || nextWp.kind === 'water' || nextWp.biome === 'nz-river' || nextWp.biome === 'arctic-tundra') {
    waterDelta = Math.max(waterDelta, 24);
  }

  let gearDelta = -Math.max(2, Math.round(legDays * 0.4 + climbFactor * 2));
  if (hasGearTag(run, 'fast-shoes') && nextWp.special === 'rocksylvania') gearDelta -= 4;
  if (run.archetypeId === 'heavy-hauler') gearDelta = Math.round(gearDelta * 0.65);

  let specialDelta = 0;
  if (trail.id === 'shikoku') {
    const targetStamps = Math.round(((nextIndex + 1) / trail.waypoints.length) * 86);
    specialDelta = Math.max(2, targetStamps - run.specialGauge);
  } else if (trail.id === 'ght' && nextWp.elevationFt > 15500) {
    if (run.specialGauge < 45) {
      bodyDelta -= 8;
      moraleDelta -= 5;
    } else {
      specialDelta = 5;
    }
  } else {
    specialDelta = run.pace === 'cruising' ? 2 : 1;
  }

  // Camp lodging expense if choosing sheltered town/inn lodging
  let campCost = 0;
  if (run.camp === 'town' && nextWp.isResupply) {
    const cost = scaleCurrency(35, trail);
    if (run.cash >= cost) {
      campCost = -cost;
      bodyDelta += 6;
      moraleDelta += 5;
    }
  }

  // Escalate untreated nagging injuries when pushing hard without rest
  if (run.conditions.length > 0 && run.pace === 'crushing') {
    bodyDelta -= 5;
    moraleDelta -= 3;
  }

  // Resolve looming threat impact if we just walked straight into its target waypoint
  let nextThreat: LoomingThreat | null = run.activeThreat ?? null;
  let threatNote = '';
  if (nextThreat && nextIndex >= nextThreat.targetWaypointIndex) {
    if (nextThreat.kind === 'wildfire') {
      bodyDelta -= 5;
      moraleDelta -= 6;
      threatNote = ` Heavy wildfire smoke choked the valley near ${nextWp.name}.`;
    } else if (nextThreat.kind === 'snow' || nextThreat.kind === 'storm') {
      bodyDelta -= 6;
      gearDelta -= 4;
      threatNote = ` The ${nextThreat.title.toLowerCase()} broke right over your tent.`;
    } else if (nextThreat.kind === 'river-surge') {
      bodyDelta -= 4;
      moraleDelta -= 4;
      threatNote = ` Waist-deep flooded crossings slowed every step into ${nextWp.name}.`;
    } else {
      bodyDelta -= 5;
      waterDelta -= 14;
      threatNote = ` The heatwave hammered the exposed stretch into ${nextWp.name}.`;
    }
    nextThreat = null;
  } else if (nextThreat && nextThreat.targetWaypointIndex - nextIndex <= 1) {
    nextThreat = { ...nextThreat, severity: 'warning' };
  }

  const delta: StatDelta = {
    body: bodyDelta,
    morale: moraleDelta,
    foodDays: -foodUsed,
    water: waterDelta,
    gear: gearDelta,
    cash: campCost || undefined,
    specialGauge: specialDelta || undefined,
  };

  const gainedClimb = Math.max(0, elevDiff) + Math.round(legDist * 85);

  const { next: applied, labels } = applyDelta(
    {
      ...run,
      waypointIndex: nextIndex,
      day: run.day + legDays,
      dayOfYear: run.dayOfYear + legDays,
      weather,
      rngState: rng,
      cumulativeElevGainFt: (run.cumulativeElevGainFt ?? 0) + gainedClimb,
      discoveredLandmarks: run.discoveredLandmarks.includes(nextWp.id)
        ? run.discoveredLandmarks
        : [...run.discoveredLandmarks, nextWp.id],
    },
    delta,
    trail
  );

  // Advance Tramily companions organically along the route (leapfrogging your bubble)
  const baseTramily: TramilyMember[] =
    run.tramily && run.tramily.length > 0 ? run.tramily : createInitialTramily(trail.id);
  const nextTramily: TramilyMember[] = baseTramily.map((member) => {
    if (member.status !== 'hiking') return member;
    const [rStep, rNext] = nextRandom(applied.rngState);
    applied.rngState = rNext;
    // Keep tramily orbiting within ~3 stops of the player for natural leapfrogging
    let step = rStep < 0.22 ? 0 : rStep < 0.78 ? 1 : 2;
    if (member.waypointIndex > nextIndex + 3) step = 0;
    if (member.waypointIndex < nextIndex - 3) step = 2;
    const nextPos = Math.min(trail.waypoints.length - 1, member.waypointIndex + step);
    return {
      ...member,
      waypointIndex: nextPos,
      met: member.met || Math.abs(nextPos - nextIndex) <= 1,
      status: nextPos >= trail.waypoints.length - 1 ? 'finished' : 'hiking',
    };
  });

  // Spawn a foreshadowed Looming Threat 2 stops ahead if none active
  if (!nextThreat && nextIndex >= 2 && nextIndex < trail.waypoints.length - 3) {
    const [tRoll, tRng] = nextRandom(applied.rngState);
    applied.rngState = tRng;
    if (tRoll < 0.34) {
      const spawned = maybeSpawnLoomingThreat(trail, nextIndex, applied.rngState);
      nextThreat = spawned.threat;
      applied.rngState = spawned.rngState;
    }
  }

  // Generate handwritten Shelter Register note if a Tramily member passed through here
  const noteRes = generateRegisterNote(nextTramily, nextIndex, nextWp, trail, applied.rngState);
  applied.rngState = noteRes.rngState;
  const registerNote = noteRes.note;

  // Offer an organic Trail Name around leg 3 or 4 if hiker doesn't have one yet
  let trailNameCandidate = applied.trailNameCandidate;
  if (!applied.trailName && !trailNameCandidate && nextIndex >= 3) {
    const [pickedName, rng2] = pickFrom(ORGANIC_TRAIL_NAMES, applied.rngState);
    trailNameCandidate = pickedName;
    applied.rngState = rng2;
  }

  // Pick a trail event (occasionally a recurring Tramily callback encounter!)
  let activeEvent: TrailEvent | null = null;
  let eventsSeen = applied.eventsSeen;
  if (nextIndex < trail.waypoints.length - 1) {
    const nearbyTramily = nextTramily.filter(
      (m) => m.status === 'hiking' && Math.abs(m.waypointIndex - nextIndex) <= 1
    );
    const [tramilyRoll, tramilyRng] = nextRandom(applied.rngState);
    applied.rngState = tramilyRng;
    const shouldTramilyRescue =
      applied.foodDays <= 1.2 && nearbyTramily.some((m) => m.bond >= 1);
    const shouldTramilyEvent =
      nearbyTramily.length > 0 &&
      nextIndex >= 2 &&
      (shouldTramilyRescue || tramilyRoll < 0.24);

    if (shouldTramilyEvent) {
      const targetMember =
        (shouldTramilyRescue
          ? nearbyTramily.find((m) => m.bond >= 1)
          : nearbyTramily[0]) ?? nearbyTramily[0];
      const built = buildTramilyEncounter(
        targetMember,
        applied,
        trail,
        nextWp,
        applied.rngState
      );
      applied.rngState = built.rngState;
      activeEvent = built.event;
      eventsSeen = [...eventsSeen, built.event.id];
    } else {
      const [ev, rng3] = selectEventForWaypoint(applied, trail, nextWp, applied.rngState);
      applied.rngState = rng3;
      if (ev) {
        activeEvent = ev;
        eventsSeen = [...eventsSeen, ev.id];
      }
    }
  }

  let nextPantry = [...(applied.pantry ?? [])] as FoodItemId[];
  let campMenu = '';
  let comboBodyBonus = 0;
  let comboMoraleBonus = 0;

  if (nextPantry.length >= 2) {
    const [a, rng4] = pickFrom(nextPantry, applied.rngState);
    const remaining = nextPantry.filter((_, idx) => idx !== nextPantry.indexOf(a));
    const [b, rng5] = pickFrom(remaining, rng4);
    applied.rngState = rng5;
    const combo = evaluateFoodCombo(a, b, trail.id);
    campMenu = `Camp dinner: ${combo.name} — ${combo.description}`;
    comboBodyBonus = Math.round(combo.bodyDelta * 0.5);
    comboMoraleBonus = Math.round(combo.moraleDelta * 0.5);
    // Consume one staple from the dry bag as you hike
    const removeIdx = nextPantry.indexOf(a);
    if (removeIdx >= 0) nextPantry.splice(removeIdx, 1);
    if (!applied.trailName && !trailNameCandidate && combo.grantTrailName && nextIndex >= 2) {
      trailNameCandidate = {
        name: combo.grantTrailName,
        reason: `Christened after cooking "${combo.name}" in camp.`,
      };
    }
  } else {
    const [fallbackMenu, rng4] = pickFrom(TRAIL_CAMP_MENUS[trail.id], applied.rngState);
    applied.rngState = rng4;
    campMenu = fallbackMenu;
    if (nextPantry.length === 1) nextPantry = [];
  }

  const finalBody = clamp(applied.body + comboBodyBonus, 0, 100);
  const finalMorale = clamp(applied.morale + comboMoraleBonus, 0, 100);

  const legSummaryText =
    nextIndex === trail.waypoints.length - 1
      ? `Final push complete! You arrived at ${nextWp.name} (${nextWp.distance.toLocaleString()} ${trail.distanceUnit}) on ${formatDayOfYear(applied.dayOfYear)}.`
      : `Hiked ${legDist} ${trail.distanceUnit} in ${legDays} days (${weather}) to ${nextWp.name} (${nextWp.elevationFt.toLocaleString()} ft).${threatNote} ${campMenu}`;

  const updated: RunState = {
    ...applied,
    body: finalBody,
    morale: finalMorale,
    pantry: nextPantry,
    tramily: nextTramily,
    activeThreat: nextThreat,
    registerNote,
    trailNameCandidate,
    activeEvent,
    eventsSeen,
    lastOutcome: {
      title: `Arrived: ${nextWp.name}`,
      text: legSummaryText,
      deltas: [`+${legDays}d`, ...labels],
      isWarning: finalBody < 30 || finalMorale < 30 || applied.foodDays < 1.2 || Boolean(threatNote),
    },
    log: [
      {
        day: applied.day,
        waypointName: nextWp.name,
        distance: nextWp.distance,
        text: legSummaryText,
        kind: (nextIndex === trail.waypoints.length - 1 ? 'milestone' : 'event') as 'milestone' | 'event',
      },
      ...applied.log,
    ].slice(0, 60),
  };

  return checkRunEnd(updated, trail);
}

export function resolveEventChoice(run: RunState, choice: EventChoice): RunState {
  if (!run.activeEvent || run.status !== 'active') return run;
  const trail = getTrail(run.trailId);
  const ev = run.activeEvent;

  // If this choice launches a 10-second optional tactile micro-game
  if (choice.triggersMicroGame) {
    const { next, labels } = applyDelta(
      { ...run, activeEvent: null },
      choice.delta,
      trail
    );
    return {
      ...next,
      pendingMicroGame: {
        kind: choice.triggersMicroGame,
        contextText: choice.outcomeText,
        sourceChoiceLabel: choice.label,
      },
      lastOutcome: {
        title: ev.title,
        text: choice.outcomeText,
        deltas: labels,
      },
    };
  }

  let rng = run.rngState;
  let triggeredRisk = false;

  if (choice.riskChance && choice.riskChance > 0) {
    const [roll, nextRng] = nextRandom(rng);
    rng = nextRng;
    let effectiveRisk = choice.riskChance;
    // Signature gauge and archetype/medkit slightly improve survival odds
    if (run.specialGauge >= 70) effectiveRisk *= 0.72;
    if (hasGearTag(run, 'medkit') && ev.category === 'body') effectiveRisk *= 0.65;
    if (run.archetypeId === 'dirtbag' && (ev.id === 'shared-hiker-box' || ev.id === 'shared-dumpster-dive')) {
      effectiveRisk *= 0.45;
    }
    triggeredRisk = roll < effectiveRisk;
  }

  const chosenDelta = triggeredRisk && choice.riskDelta ? choice.riskDelta : choice.delta;
  const chosenText = triggeredRisk && choice.riskText ? choice.riskText : choice.outcomeText;

  const { next, labels } = applyDelta(
    { ...run, rngState: rng, activeEvent: null },
    chosenDelta,
    trail
  );

  // If this memorable choice earned a Trail Name (and hiker doesn't have one yet), offer it immediately!
  let trailNameCandidate = next.trailNameCandidate;
  if (!next.trailName && chosenDelta.grantTrailName) {
    trailNameCandidate = {
      name: chosenDelta.grantTrailName,
      reason: `Earned right after "${ev.title}" — word spread fast down the trail.`,
    };
  }

  // Update Tramily bond / status if this was a recurring Tramily encounter
  let nextTramily = next.tramily;
  if (nextTramily && ev.id.startsWith('tramily-')) {
    nextTramily = nextTramily.map((m) => {
      if (!ev.id.includes(m.id)) return m;
      if (choice.id === 'wish-well') {
        return { ...m, status: 'dropped', bond: Math.max(-2, m.bond - 1) };
      }
      if (
        choice.id === 'stay-camp' ||
        choice.id === 'tough-love' ||
        choice.id === 'split-bunk' ||
        choice.id === 'share-dinner' ||
        choice.id === 'accept-stash' ||
        choice.id === 'split-half'
      ) {
        return { ...m, bond: Math.min(3, m.bond + 1), met: true };
      }
      if (choice.id === 'night-hike') {
        return { ...m, bond: Math.max(-2, m.bond - 1) };
      }
      return m;
    });
  }

  const wp = trail.waypoints[next.waypointIndex];
  const withLog: RunState = {
    ...next,
    tramily: nextTramily,
    trailNameCandidate,
    lastOutcome: {
      title: triggeredRisk ? `Rough Turn — ${ev.title}` : ev.title,
      text: chosenText,
      deltas: labels,
      isWarning: triggeredRisk,
    },
    log: [
      {
        day: next.day,
        waypointName: wp.name,
        distance: wp.distance,
        text: `${ev.title}: ${chosenText}`,
        kind: (triggeredRisk ? 'warning' : 'event') as 'warning' | 'event',
      },
      ...next.log,
    ].slice(0, 60),
  };

  const fatalMsg =
    triggeredRisk && choice.fatalOnRisk
      ? `${ev.title} at ${wp.name}: ${chosenText}`
      : undefined;

  return checkRunEnd(withLog, trail, fatalMsg);
}

export function resolveMicroGame(
  run: RunState,
  result: 'perfect' | 'good' | 'miss' | 'skipped'
): RunState {
  if (!run.pendingMicroGame) return run;
  const trail = getTrail(run.trailId);
  const kind: MicroGameKind = run.pendingMicroGame.kind;
  const wp = trail.waypoints[run.waypointIndex];

  let text = '';
  let delta: StatDelta = {};

  if (result === 'skipped') {
    text = 'You took the cautious auto-resolved approach and moved on safely.';
    delta = { morale: 2, body: -3 };
  } else if (kind === 'river-ford') {
    if (result === 'perfect') {
      text = 'Clean read of the gravel bar! Hipbelt unbuckled, poles planted upstream—you cross dry above the knees.';
      delta = { morale: 14, specialGauge: 12 };
    } else if (result === 'good') {
      text = 'Icy water hits mid-thigh and tries to spin you, but you hold your footing to the far cobbles.';
      delta = { body: -4, morale: 6, specialGauge: 5 };
    } else {
      text = 'You slip on a mossy boulder and go waist-deep in glacial melt. Soaked gear and chattering teeth.';
      delta = { body: -14, gear: -10, morale: -10 };
    }
  } else if (kind === 'bear-hang') {
    if (result === 'perfect') {
      text = 'First-toss bullseye over a dead branch 18 feet up! Textbooks would frame this PCT bear hang.';
      delta = { morale: 12, specialGauge: 10 };
    } else if (result === 'good') {
      text = 'Took three tries and one near-miss to your own forehead, but the food bag hangs clean overnight.';
      delta = { morale: 6 };
    } else {
      text = 'The line tangles in the canopy; your low hang gets raided by clever camp critters at 2 AM.';
      delta = { foodDays: -1.5, morale: -8, gear: -5 };
    }
  } else if (kind === 'temple-stamp') {
    if (result === 'perfect') {
      text = 'Made it at 4:54 PM! The monk brushes gleaming black ink and presses three crisp vermilion seals into your Nōkyōchō.';
      delta = { morale: 16, specialGauge: 9 };
    } else if (result === 'good') {
      text = 'Sliding under the closing shutter with a deep bow—fresh temple seal secured.';
      delta = { morale: 10, specialGauge: 6 };
    } else {
      text = 'The wooden window clicks shut at 5:00 sharp. You bow quietly at the main hall and camp until dawn.';
      delta = { days: 1, morale: -4, specialGauge: 3 };
    }
  } else if (kind === 'tarp-pitch') {
    if (result === 'perfect') {
      text = 'Drum-tight pitch staked straight into the gale ten seconds before the sky opens up. Dry sleeping bag tonight.';
      delta = { body: 8, morale: 14, gear: 4 };
    } else if (result === 'good') {
      text = 'One corner flaps all night, but your quilt stays dry and warm.';
      delta = { morale: 6 };
    } else {
      text = 'A gust rips out your windward stake mid-squall. Clammy socks and a sleepless night.';
      delta = { body: -10, morale: -10, gear: -8 };
    }
  } else if (kind === 'rowboat-crossing') {
    if (result === 'perfect') {
      text = 'Steady oar rhythm straight through the Arctic chop—all three STF boats left balanced on both shores!';
      delta = { morale: 16, specialGauge: 14 };
    } else if (result === 'good') {
      text = 'Blistered palms and spray over the gunwale, but you land squarely on the far gravel beach.';
      delta = { body: -4, morale: 8, specialGauge: 8 };
    } else {
      text = 'Crosswind pushes you half a kilometer down-lake; exhausted arms and soaked cuffs.';
      delta = { body: -12, morale: -8 };
    }
  }

  const { next, labels } = applyDelta(
    {
      ...run,
      pendingMicroGame: null,
      microGamesWon: result === 'perfect' || result === 'good' ? run.microGamesWon + 1 : run.microGamesWon,
    },
    delta,
    trail
  );

  const withLog: RunState = {
    ...next,
    lastOutcome: {
      title: result === 'miss' ? 'Rough Execution' : 'Nailed It on Trail',
      text,
      deltas: labels,
      isWarning: result === 'miss',
    },
    log: [
      {
        day: next.day,
        waypointName: wp.name,
        distance: wp.distance,
        text,
        kind: 'microgame' as const,
      },
      ...next.log,
    ].slice(0, 60),
  };

  return checkRunEnd(withLog, trail);
}

export type TownActionKind = 'resupply' | 'zero-day' | 'repair-gear' | 'cure-body';

export function performTownAction(run: RunState, action: TownActionKind): RunState {
  if (run.status !== 'active' || run.activeEvent || run.pendingMicroGame) return run;
  const trail = getTrail(run.trailId);
  const wp = trail.waypoints[run.waypointIndex];
  if (!wp.isResupply) return run;

  let delta: StatDelta = {};
  let title = '';
  let text = '';

  let extraPantry: string[] | null = null;
  let restedHere = false;

  if (action === 'resupply') {
    const cost = scaleCurrency(48, trail);
    if (run.cash < cost || run.foodDays >= MAX_FOOD_DAYS - 0.05) return run;
    const needed = Math.round((MAX_FOOD_DAYS - run.foodDays) * 10) / 10;
    delta = { cash: -cost, foodDays: needed, water: 100, morale: 4 };
    extraPantry = ['ramen', 'potatoes', 'peanut-butter', 'regional'];
    title = `Resupplied in ${wp.name}`;
    text = TRAIL_RESUPPLY_TEXT[trail.id];
  } else if (action === 'zero-day') {
    const cost = scaleCurrency(70, trail);
    if (run.cash < cost) return run;
    delta = { cash: -cost, days: 1, body: 22, morale: 20, water: 100, clearCondition: run.conditions[0] };
    restedHere = true;
    title = `Zero Day in ${wp.name}`;
    text = 'Hot shower, clean laundry, real bed, and two huge diner meals. Ready to climb again.';
  } else if (action === 'repair-gear') {
    const cost = scaleCurrency(85, trail);
    if (run.cash < cost) return run;
    delta = { cash: -cost, gear: 35, morale: 6 };
    title = `Outfitter Tune-Up in ${wp.name}`;
    text = 'Fresh trail runners, patched rainfly, new socks, and a backflushed filter.';
  } else if (action === 'cure-body') {
    const cost = scaleCurrency(45, trail);
    if (run.cash < cost) return run;
    delta = { cash: -cost, body: 18, clearCondition: run.conditions[0] };
    title = `Clinic & Foot Care in ${wp.name}`;
    text = 'Fresh Leukotape, antibiotics/electrolytes, and real medical tape patched you up.';
  }

  const { next, labels } = applyDelta(run, delta, trail);
  const withLog: RunState = {
    ...next,
    pantry: extraPantry
      ? [...(next.pantry ?? []), ...extraPantry].slice(-10)
      : next.pantry ?? [],
    lastRestedWaypointIndex: restedHere ? run.waypointIndex : next.lastRestedWaypointIndex,
    lastOutcome: { title, text, deltas: labels },
    log: [
      {
        day: next.day,
        waypointName: wp.name,
        distance: wp.distance,
        text: `${title} — ${text}`,
        kind: 'town' as const,
      },
      ...next.log,
    ].slice(0, 60),
  };

  return checkRunEnd(withLog, trail);
}

export function checkoutFoodCart(run: RunState, itemIds: FoodItemId[]): RunState {
  if (run.status !== 'active' || run.activeEvent || run.pendingMicroGame) return run;
  if (itemIds.length === 0) return run;
  const trail = getTrail(run.trailId);
  const wp = trail.waypoints[run.waypointIndex];
  if (!wp.isResupply) return run;

  const staples = getFoodStaples(trail.id);
  let totalCost = 0;
  let totalFood = 0;
  const names: string[] = [];

  for (const id of itemIds) {
    const item = staples.find((f) => f.id === id);
    if (!item) continue;
    totalCost += scaleCurrency(item.usdCost, trail);
    totalFood += item.foodDays;
    names.push(item.shortName);
  }

  if (totalCost > run.cash || totalFood <= 0) return run;

  const addedFood = Math.min(
    Math.round((MAX_FOOD_DAYS - run.foodDays) * 10) / 10,
    Math.round(totalFood * 10) / 10
  );

  const { next, labels } = applyDelta(
    run,
    { cash: -totalCost, foodDays: addedFood, water: 100 },
    trail
  );

  const uniqueNames = Array.from(new Set(names)).join(', ');
  const text = `Packed ${itemIds.length} item${itemIds.length > 1 ? 's' : ''} (${uniqueNames}) into your 5-day dry bag.`;
  return {
    ...next,
    pantry: [...(next.pantry ?? []), ...itemIds].slice(-12),
    lastOutcome: {
      title: `Resupplied in ${wp.name}`,
      text,
      deltas: labels,
    },
    log: [
      {
        day: next.day,
        waypointName: wp.name,
        distance: wp.distance,
        text,
        kind: 'town' as const,
      },
      ...next.log,
    ].slice(0, 60),
  };
}

export function buyFoodItem(run: RunState, itemId: FoodItemId): RunState {
  return checkoutFoodCart(run, [itemId]);
}

export function cookCampCombo(run: RunState, a: FoodItemId, b: FoodItemId): RunState {
  if (run.status !== 'active' || run.activeEvent || run.pendingMicroGame) return run;
  if (run.foodDays < 0.5) return run;
  const trail = getTrail(run.trailId);
  const wp = trail.waypoints[run.waypointIndex];
  const combo = evaluateFoodCombo(a, b, trail.id);

  // Remove one copy of each used ingredient from pantry
  const nextPantry = [...(run.pantry ?? [])];
  const idxA = nextPantry.indexOf(a);
  if (idxA >= 0) nextPantry.splice(idxA, 1);
  const idxB = nextPantry.indexOf(b);
  if (idxB >= 0) nextPantry.splice(idxB, 1);

  const { next, labels } = applyDelta(
    run,
    {
      foodDays: -0.5,
      body: combo.bodyDelta,
      morale: combo.moraleDelta,
    },
    trail
  );

  let trailNameCandidate = next.trailNameCandidate;
  if (!next.trailName && combo.grantTrailName) {
    trailNameCandidate = {
      name: combo.grantTrailName,
      reason: `Earned at ${wp.name} after cooking "${combo.name}".`,
    };
  }

  return checkRunEnd(
    {
      ...next,
      pantry: nextPantry,
      trailNameCandidate,
      lastOutcome: {
        title: `Camp Kitchen: ${combo.name}`,
        text: combo.description,
        deltas: labels,
        isWarning: combo.moraleDelta < 0,
      },
      log: [
        {
          day: next.day,
          waypointName: wp.name,
          distance: wp.distance,
          text: `Cooked ${combo.name}: ${combo.description}`,
          kind: 'event' as const,
        },
        ...next.log,
      ].slice(0, 60),
    },
    trail
  );
}

export function acceptTrailName(run: RunState, customName?: string): RunState {
  const chosen = (customName?.trim() || run.trailNameCandidate?.name || '').slice(0, 24);
  if (!chosen) return { ...run, trailNameCandidate: null };
  const trail = getTrail(run.trailId);
  const wp = trail.waypoints[run.waypointIndex];
  return {
    ...run,
    trailName: chosen,
    trailNameCandidate: null,
    morale: clamp(run.morale + 6, 0, 100),
    log: [
      {
        day: run.day,
        waypointName: wp.name,
        distance: wp.distance,
        text: `Earned trail name "${chosen}".`,
        kind: 'milestone' as const,
      },
      ...run.log,
    ].slice(0, 60),
  };
}

export function vetoTrailName(run: RunState): RunState {
  return {
    ...run,
    trailNameCandidate: null,
  };
}

export function restAtCamp(run: RunState): RunState {
  if (run.status !== 'active' || run.activeEvent || run.pendingMicroGame) return run;
  const trail = getTrail(run.trailId);
  const wp = trail.waypoints[run.waypointIndex];
  const { next, labels } = applyDelta(
    run,
    {
      days: 1,
      foodDays: -0.7,
      body: 14,
      morale: 10,
      water: 35,
      clearCondition: run.conditions.includes('Exhausted') ? 'Exhausted' : undefined,
    },
    trail
  );
  const text = `Pitched early at ${wp.name}, taped your heels, dried your socks, and slept ten hours.`;
  const withLog: RunState = {
    ...next,
    lastRestedWaypointIndex: run.waypointIndex,
    lastOutcome: { title: `Camp Rest — ${wp.name}`, text, deltas: labels },
    log: [
      {
        day: next.day,
        waypointName: wp.name,
        distance: wp.distance,
        text,
        kind: 'town' as const,
      },
      ...next.log,
    ].slice(0, 60),
  };
  return checkRunEnd(withLog, trail);
}
