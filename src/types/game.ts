export type TrailId =
  | 'at'
  | 'pct'
  | 'cdt'
  | 'te-araroa'
  | 'ght'
  | 'shikoku'
  | 'kungsleden';

export type DistanceUnit = 'mi' | 'km';

export type WaypointKind =
  | 'terminus'
  | 'shelter'
  | 'town'
  | 'pass'
  | 'temple'
  | 'hut'
  | 'water'
  | 'ferry'
  | 'landmark';

export type BiomeKind =
  | 'green-tunnel'
  | 'desert'
  | 'high-sierra'
  | 'rockies'
  | 'nz-river'
  | 'himalaya'
  | 'shikoku-temple'
  | 'arctic-tundra'
  | 'storm';

export type MicroGameKind =
  | 'river-ford'
  | 'bear-hang'
  | 'temple-stamp'
  | 'tarp-pitch'
  | 'rowboat-crossing';

export interface Waypoint {
  id: string;
  name: string;
  region: string;
  /** Distance from start in the trail's native unit (mi or km) */
  distance: number;
  /** Real-world elevation in feet */
  elevationFt: number;
  /** Real-world WGS84 GPS coordinates */
  lat: number;
  lon: number;
  kind: WaypointKind;
  biome: BiomeKind;
  /** Authentic trail context, history, geology, or cultural etiquette */
  fieldNote: string;
  /** Optional real-world detail tag, e.g., "Shelter · Privy · Spring" or "Temple #12 · 780m" */
  tag: string;
  /** True if player can resupply/zero here */
  isResupply?: boolean;
  /** Optional micro-game tied to this crossing/landmark */
  microGame?: MicroGameKind;
  /** Optional trail-specific signature flag (e.g., 'alternate-split', 'snow-gate', 'river-crossing', 'high-pass', 'temple-cutoff', 'rowboat') */
  special?: string;
}

export interface StatDelta {
  body?: number;
  morale?: number;
  foodDays?: number;
  water?: number;
  cash?: number;
  gear?: number;
  days?: number;
  /** Trail-specific gauge delta (e.g., Acclimatization, Stamp Book, Snow Readiness, River Safety) */
  specialGauge?: number;
  /** Optional status condition to add */
  addCondition?: string;
  /** Optional status condition to cure */
  clearCondition?: string;
  /** Optional trail name earned */
  grantTrailName?: string;
}

export interface EventChoice {
  id: string;
  label: string;
  sublabel?: string;
  /** Optional requirement check */
  requireCash?: number;
  requireGearTag?: string;
  /** Outcome when chosen (can be deterministic or have a risk roll) */
  outcomeText: string;
  delta: StatDelta;
  /** Optional risky alternative outcome (0..1 chance of mishap) */
  riskChance?: number;
  riskText?: string;
  riskDelta?: StatDelta;
  /** Trigger fatal end only on genuinely reckless calls */
  fatalOnRisk?: boolean;
  /** Optional micro-game triggered by choosing this option */
  triggersMicroGame?: MicroGameKind;
}

export interface TrailEvent {
  id: string;
  title: string;
  category: 'trail' | 'weather' | 'culture' | 'town' | 'wildlife' | 'gear' | 'body';
  biome?: BiomeKind;
  /** Optional leg index bounds (0..waypoints.length-1) */
  minProgress?: number;
  maxProgress?: number;
  /** Optional waypoint special tag trigger */
  requiresSpecial?: string;
  body: string;
  /** Optional educational aside shown at bottom of card */
  loreNote?: string;
  choices: EventChoice[];
}

export interface TrailTheme {
  paper: string;
  paperDark: string;
  ink: string;
  inkMuted: string;
  accent: string;
  accentSoft: string;
  blaze: string;
  stamp: string;
}

export interface TrailConfig {
  id: TrailId;
  name: string;
  shortCode: string;
  country: string;
  subtitle: string;
  distanceUnit: DistanceUnit;
  totalDistance: number;
  totalElevGainFt: number;
  difficulty: 'Moderate' | 'Rugged' | 'Brutal' | 'Expedition';
  startDateLabel: string;
  /** Day of year (1..365) when hike begins */
  startDayOfYear: number;
  /** Hard season cutoff (day of year) — snow/closure/typhoon window */
  seasonDeadlineDay: number;
  seasonDeadlineLabel: string;
  currencySymbol: string;
  startingCash: number;
  blazeStyle: 'white-blaze' | 'pct-shield' | 'cdt-blaze' | 'nz-triangle' | 'prayer-flag' | 'henro-seal' | 'stf-cross';
  /** Trail-specific signature mechanic gauge */
  signatureGauge: {
    label: string;
    shortLabel: string;
    initial: number;
    max: number;
    unit: string;
    description: string;
  };
  /** 1-sentence gritty pitch shown on Trail Picker */
  pitch: string;
  /** Key cultural/educational highlights */
  highlights: string[];
  theme: TrailTheme;
  waypoints: Waypoint[];
  events: TrailEvent[];
}

export type ArchetypeId = 'ultralight' | 'dirtbag' | 'heavy-hauler' | 'office-escapee';

export interface Archetype {
  id: ArchetypeId;
  name: string;
  tagline: string;
  baseWeightLbs: number;
  perks: string;
  drawback: string;
  modifiers: {
    bodyMax: number;
    moraleStart: number;
    cashBonus: number;
    gearStart: number;
    speedMult: number;
    coldPenalty: number;
    scavengeBonus: number;
  };
}

export interface GearItem {
  id: string;
  slot: 'shelter' | 'footwear' | 'luxury';
  name: string;
  weightOz: number;
  description: string;
  tag: string;
}

export type PaceMode = 'cruising' | 'steady' | 'crushing';
export type RationMode = 'lean' | 'normal' | 'feast';
export type CampMode = 'stealth' | 'shelter' | 'town';

export interface LogEntry {
  day: number;
  waypointName: string;
  distance: number;
  text: string;
  kind: 'milestone' | 'event' | 'town' | 'warning' | 'register' | 'microgame';
}

export interface TramilyMember {
  id: string;
  name: string;
  trailName: string;
  vibe: string;
  waypointIndex: number;
  bond: number; // -2..3
  status: 'hiking' | 'dropped' | 'finished';
  met: boolean;
}

export interface LoomingThreat {
  id: string;
  kind: 'wildfire' | 'storm' | 'snow' | 'heatwave' | 'river-surge' | 'injury';
  title: string;
  detail: string;
  targetWaypointIndex: number;
  severity: 'watch' | 'warning';
}

export interface RunState {
  id: string;
  trailId: TrailId;
  seed: string;
  rngState: number;
  archetypeId: ArchetypeId;
  gearIds: string[];
  trailName: string | null;
  trailNameCandidate?: {
    name: string;
    reason: string;
  } | null;
  /** Current waypoint index (0 = start terminus, length-1 = finish) */
  waypointIndex: number;
  day: number;
  dayOfYear: number;
  weather: 'Clear' | 'Overcast' | 'Rain' | 'High Wind' | 'Heatwave' | 'Snow Squall';
  body: number;
  morale: number;
  foodDays: number;
  /** Actual food staples stocked in the hiker's 5-day dry bag */
  pantry: string[];
  /** Tracks which waypoint index the player already took a Zero/Rest at to show clear feedback */
  lastRestedWaypointIndex?: number;
  water: number;
  cash: number;
  gear: number;
  specialGauge: number;
  conditions: string[];
  pace: PaceMode;
  rations: RationMode;
  camp: CampMode;
  zeroDaysTaken: number;
  microGamesWon: number;
  eventsSeen: string[];
  discoveredLandmarks: string[];
  /** Recurring fellow thru-hikers traveling the same trail bubble */
  tramily?: TramilyMember[];
  /** Multi-leg foreshadowed threat building ahead on the route */
  activeThreat?: LoomingThreat | null;
  /** Handwritten note left by a Tramily member in the shelter register at the current stop */
  registerNote?: {
    author: string;
    text: string;
  } | null;
  /** Memory tags from past choices that echo later on trail */
  choicesMemory?: string[];
  /** Total positive vertical feet climbed so far (for Everest scale wonder) */
  cumulativeElevGainFt?: number;
  /** Currently active dilemma/event waiting for player choice */
  activeEvent: TrailEvent | null;
  /** Outcome banner from the most recent choice or leg */
  lastOutcome: {
    title: string;
    text: string;
    deltas: string[];
    isWarning?: boolean;
  } | null;
  /** Pending micro-game waiting to launch */
  pendingMicroGame: {
    kind: MicroGameKind;
    contextText: string;
    sourceChoiceLabel?: string;
  } | null;
  /** Status of the run */
  status: 'active' | 'completed' | 'bailed' | 'fatal';
  endReason?: string;
  log: LogEntry[];
  updatedAt: number;
}

export interface RegisterNote {
  id: string;
  trailId: TrailId;
  waypointId: string;
  waypointName: string;
  trailName: string;
  seed: string;
  day: number;
  status: 'completed' | 'bailed' | 'fatal' | 'passing';
  message: string;
  createdAt: number;
}

export interface PassportRecord {
  trailId: TrailId;
  completions: number;
  bestDays: number | null;
  lastTrailName: string;
  lastSeed: string;
  stampedAt: number;
}
