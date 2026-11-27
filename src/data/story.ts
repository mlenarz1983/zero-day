import type {
  LoomingThreat,
  RunState,
  TrailConfig,
  TrailEvent,
  TrailId,
  TramilyMember,
  Waypoint,
} from '../types/game';
import { pickFrom } from '../engine/rng';

export type HumanTone = 'good' | 'steady' | 'warn' | 'danger';

export interface HumanState {
  label: string;
  tone: HumanTone;
}

export function describeBody(body: number, conditions: string[] = []): HumanState {
  if (conditions.length > 0 && body < 55) {
    return { label: `Limping (${conditions[0]})`, tone: 'danger' };
  }
  if (body >= 82) return { label: 'Trail Legs', tone: 'good' };
  if (body >= 64) return { label: 'Solid', tone: 'steady' };
  if (body >= 45) return { label: 'Sore', tone: 'warn' };
  if (body >= 26) return { label: 'Beaten Up', tone: 'danger' };
  return { label: 'On Empty', tone: 'danger' };
}

export function describeMorale(morale: number): HumanState {
  if (morale >= 80) return { label: 'Stoked', tone: 'good' };
  if (morale >= 60) return { label: 'Steady', tone: 'steady' };
  if (morale >= 42) return { label: 'Trail Blues', tone: 'warn' };
  if (morale >= 24) return { label: 'Cooked', tone: 'danger' };
  return { label: 'Ready to Quit', tone: 'danger' };
}

export function describePack(foodDays: number): HumanState & { weightTier: 'empty' | 'light' | 'mid' | 'heavy' | 'bursting' } {
  if (foodDays <= 0.4) return { label: 'Hollow-Eyed', tone: 'danger', weightTier: 'empty' };
  if (foodDays <= 1.4) return { label: 'Rationing', tone: 'warn', weightTier: 'light' };
  if (foodDays <= 2.9) return { label: 'Well-Fed', tone: 'good', weightTier: 'mid' };
  if (foodDays <= 4.1) return { label: 'Heavy Pack', tone: 'steady', weightTier: 'heavy' };
  return { label: 'Bursting Pack', tone: 'warn', weightTier: 'bursting' };
}

export function describeGear(gear: number): HumanState {
  if (gear >= 80) return { label: 'Fresh Tread', tone: 'good' };
  if (gear >= 58) return { label: 'Broken In', tone: 'steady' };
  if (gear >= 36) return { label: 'Blown Sides', tone: 'warn' };
  return { label: 'Duct-Taped', tone: 'danger' };
}

export function describeWater(water: number): HumanState {
  if (water >= 65) return { label: 'Hydrated', tone: 'good' };
  if (water >= 35) return { label: 'Dry Mouth', tone: 'warn' };
  return { label: 'Parched', tone: 'danger' };
}

export function getHikerAct(progressRatio: number): { act: 1 | 2 | 3; label: string } {
  if (progressRatio < 0.34) {
    return { act: 1, label: 'Act I · Trail Legs' };
  }
  if (progressRatio < 0.74) {
    return { act: 2, label: 'Act II · The Purgatory' };
  }
  return { act: 3, label: 'Act III · The Final Push' };
}

export function getHikerMonologue(
  run: RunState,
  trail: TrailConfig,
  wp: Waypoint
): string {
  const progress = run.waypointIndex / Math.max(1, trail.waypoints.length - 1);
  const { act } = getHikerAct(progress);
  const daysLeft = Math.max(0, trail.seasonDeadlineDay - run.dayOfYear);

  if (run.foodDays <= 0.6) {
    return 'Stomach is eating itself. Every root on the trail looks like a burrito.';
  }
  if (run.body <= 28) {
    return 'Every downhill step shoots up my knees. One more forced mile might end this hike.';
  }
  if (run.morale <= 28) {
    return 'Caught myself pricing bus tickets home at the last road crossing.';
  }
  if (run.activeThreat && run.activeThreat.targetWaypointIndex - run.waypointIndex <= 2) {
    return `Can't shake the feeling about ${run.activeThreat.title.toLowerCase()} sitting just ahead.`;
  }
  if (run.conditions.length > 0) {
    return `Trying to ignore the ${run.conditions[0].toLowerCase()}, but it's talking back on every climb.`;
  }
  if (run.foodDays >= 4.2) {
    return 'Shoulders hate this 4+ day resupply load, but at least I will not starve out here.';
  }
  if (run.gear <= 38) {
    return 'One more wet rock and this left sole is flapping off for good.';
  }
  if (run.weather === 'Rain' || run.weather === 'Snow Squall') {
    return 'Nothing in my pack is truly dry anymore. Just keep the feet moving.';
  }
  if (run.weather === 'Heatwave') {
    return 'Salt crust on my hat brim. Counting the shadows until the next spring.';
  }
  if (daysLeft <= 18) {
    return `Season window is closing fast — ${daysLeft} days before winter slams the gate.`;
  }
  if (wp.isResupply) {
    return `Real coffee and a dry chair in ${wp.name}. Hardest part of town is leaving it.`;
  }
  if (act === 1) {
    return run.trailName
      ? `Still getting used to answering to "${run.trailName}." Legs are finally waking up.`
      : 'Pack still feels foreign on my hips, but the rhythm is starting to click.';
  }
  if (act === 2) {
    return 'Halfway through the long middle — no novelty left, just grit, ramen, and miles.';
  }
  return `Terminus is finally close enough to taste. Keep the body intact to ${trail.waypoints[trail.waypoints.length - 1].name}.`;
}

/** Trail-specific recurring Tramily casts (3 distinct companions per trail) */
const TRAMILY_SEEDS: Record<
  TrailId,
  Array<{ id: string; name: string; trailName: string; vibe: string }>
> = {
  at: [
    { id: 'at-socks', name: 'Devon', trailName: 'Socks', vibe: 'Chaotic dirtbag who trades ramen packets for dry socks' },
    { id: 'at-sheet', name: 'Claire', trailName: 'Spreadsheet', vibe: 'Ultralight gram-weenie who tracks every mile split' },
    { id: 'at-maple', name: 'Toby', trailName: 'Maple', vibe: 'Quiet rookie nursing early blisters and huge heart' },
  ],
  pct: [
    { id: 'pct-cinder', name: 'Mateo', trailName: 'Cinder', vibe: 'Desert night-hiker watching the smoke horizons' },
    { id: 'pct-soak', name: 'Nora', trailName: 'Cold-Soak', vibe: 'Talenti-jar evangelist with an 8 lb base weight' },
    { id: 'pct-sam', name: 'Sam', trailName: 'Sierra Sam', vibe: 'Former ski bum chasing snow passes and town pies' },
  ],
  cdt: [
    { id: 'cdt-ridge', name: 'Wes', trailName: 'Ridge', vibe: 'Compass-only purist who despises road walks' },
    { id: 'cdt-grease', name: 'Jules', trailName: 'Grease', vibe: 'Gas-station burrito connoisseur and storm dodger' },
    { id: 'cdt-kestrel', name: 'Hannah', trailName: 'Kestrel', vibe: 'Fast solo hiker who splits motels when thunder rolls' },
  ],
  'te-araroa': [
    { id: 'ta-keas', name: 'Liam', trailName: 'Kea-Bait', vibe: 'Kiwi trampers’ tramp who leaves boots outside huts' },
    { id: 'ta-ferry', name: 'Mei', trailName: 'Tide-Chart', vibe: 'Methodical river-crosser who checks DOC hut books' },
    { id: 'ta-pie', name: 'Callum', trailName: 'Mince-Pie', vibe: 'Fueling the entire South Island on dairy bakery pies' },
  ],
  ght: [
    { id: 'ght-dal', name: 'Pemba', trailName: 'Dal-Bhat', vibe: 'Steady high-pass veteran who knows every teahouse stove' },
    { id: 'ght-thin', name: 'Anja', trailName: 'Thin-Air', vibe: 'Alpinist keeping strict acclimatization discipline' },
    { id: 'ght-yak', name: 'Rohan', trailName: 'Yak-Bell', vibe: 'Photographer chasing sunrise above 5,000 meters' },
  ],
  shikoku: [
    { id: 'sh-ken', name: 'Kenji', trailName: 'Staff-Tap', vibe: 'Third-time walking henro who knows every quiet Tsuyado' },
    { id: 'sh-sora', name: 'Sora', trailName: 'Sora', vibe: 'Office escapee walking off a decade of burnout' },
    { id: 'sh-mina', name: 'Mina', trailName: 'Mikan', vibe: 'Always trading osettai tangerines at mountain temples' },
  ],
  kungsleden: [
    { id: 'ku-per', name: 'Per', trailName: 'Bastu-Per', vibe: 'Will hike 8 extra kilometers just to catch the 18:00 wood sauna' },
    { id: 'ku-birch', name: 'Astrid', trailName: 'Fjäll-Fox', vibe: 'Calm Swedish mountaineer who packs extra cloudberry jam' },
    { id: 'ku-vind', name: 'Lukas', trailName: 'Three-Boats', vibe: 'Obsessed with lake rowing etiquette and Kalles Kaviar' },
  ],
};

export function createInitialTramily(trailId: TrailId): TramilyMember[] {
  const cast = TRAMILY_SEEDS[trailId];
  return cast.map((c, idx) => ({
    ...c,
    waypointIndex: idx === 0 ? 1 : idx === 1 ? 0 : 2,
    bond: idx === 0 ? 1 : 0,
    status: 'hiking',
    met: idx === 0,
  }));
}

/** Generate a handwritten Shelter Register margin note when a Tramily hiker passed through here */
export function generateRegisterNote(
  tramily: TramilyMember[],
  waypointIndex: number,
  wp: Waypoint,
  trail: TrailConfig,
  rngState: number
): { note: { author: string; text: string } | null; rngState: number } {
  if (waypointIndex <= 0 || waypointIndex >= trail.waypoints.length - 1) {
    return { note: null, rngState };
  }
  const ahead = tramily.filter(
    (m) => m.status === 'hiking' && m.waypointIndex >= waypointIndex && m.waypointIndex <= waypointIndex + 3
  );
  if (ahead.length === 0) return { note: null, rngState };

  const [author, r1] = pickFrom(ahead, rngState);
  const friendlyNotes = [
    `Passed through ${wp.name} yesterday. Left half a jar of peanut butter in the hiker box for you — don't let the mice win.`,
    `Legs are fried after the climb into ${wp.name}. Pushing one stop ahead — save me a spot by the stove if you catch up!`,
    trail.id === 'kungsleden'
      ? `Fired up the bastu at ${wp.name} until the birch twigs sang. Jump in the lake twice, trust me.`
      : trail.id === 'pct'
        ? `Smelled woodsmoke on the ridge north of ${wp.name}. Keep your water capacity topped off.`
        : `Rain finally broke right as I hit ${wp.name}. Heard rumors of trail magic at the next gap.`,
    `If you read this, we split a motel two towns ahead if we sync up. Don't burn out on the climbs.`,
  ];
  const chillyNotes = [
    `Signed in fast at ${wp.name}. Pushing big miles solo — catch you at the terminus, maybe.`,
    `Cold camp at ${wp.name}. Trail feels quieter when everyone's chasing their own pace.`,
  ];
  const pool = author.bond >= 0 ? friendlyNotes : chillyNotes;
  const [text, r2] = pickFrom(pool, r1);
  return {
    note: { author: `"${author.trailName}" (${author.name})`, text },
    rngState: r2,
  };
}

/** Spawn a multi-leg foreshadowed threat 2 stops ahead */
export function maybeSpawnLoomingThreat(
  trail: TrailConfig,
  waypointIndex: number,
  rngState: number
): { threat: LoomingThreat | null; rngState: number } {
  const targetIdx = Math.min(trail.waypoints.length - 2, waypointIndex + 2);
  if (targetIdx <= waypointIndex || waypointIndex < 2) {
    return { threat: null, rngState };
  }
  const targetWp = trail.waypoints[targetIdx];

  const byTrail: Record<TrailId, Array<Omit<LoomingThreat, 'id' | 'targetWaypointIndex' | 'severity'>>> = {
    pct: [
      {
        kind: 'wildfire',
        title: `Wildfire Smoke Column near ${targetWp.name}`,
        detail: `Haze thickening on the northern horizon — a fire closure could force a costly reroute or smoke slog in 2 stops.`,
      },
      {
        kind: 'heatwave',
        title: `Heat Dome Building toward ${targetWp.name}`,
        detail: `Dry springs reported ahead. Carrying light water or pushing midday will hammer your body.`,
      },
    ],
    at: [
      {
        kind: 'storm',
        title: `Nor'easter Front over ${targetWp.name}`,
        detail: `Barometer plunging. Three days of sideways rain and soaked gear waiting on the ridge ahead.`,
      },
      {
        kind: 'snow',
        title: `Cold Snap on the High Balds near ${targetWp.name}`,
        detail: `Overnight freeze forecast along the exposed spine — stealth camping will bite hard.`,
      },
    ],
    cdt: [
      {
        kind: 'snow',
        title: `Early Snow Squall Building at ${targetWp.name}`,
        detail: `Whiteout clouds stacking over the Divide. Slow footing and frostbite risk if your gear is tattered.`,
      },
      {
        kind: 'storm',
        title: `Afternoon Lightning Corridor near ${targetWp.name}`,
        detail: `Exposed 12,000 ft ridgeline ahead with violent monsoon cells building every afternoon.`,
      },
    ],
    'te-araroa': [
      {
        kind: 'river-surge',
        title: `Flooding Braided Rivers near ${targetWp.name}`,
        detail: `Heavy West Coast rain is swelling the valley crossings — wait it out or gamble the current.`,
      },
      {
        kind: 'storm',
        title: `Southerly Buster sweeping toward ${targetWp.name}`,
        detail: `Gale-force sleet rolling off the Southern Ocean straight onto the alpine tops.`,
      },
    ],
    ght: [
      {
        kind: 'snow',
        title: `Whiteout Building on High Pass near ${targetWp.name}`,
        detail: `Fresh drift snow piling on the col — poor acclimatization or weak legs will get punished.`,
      },
      {
        kind: 'storm',
        title: `Pre-Monsoon Squall below ${targetWp.name}`,
        detail: `Slick shale and visibility dropping to ten paces along the exposed gorge trail.`,
      },
    ],
    shikoku: [
      {
        kind: 'storm',
        title: `Pacific Typhoon Band approaching ${targetWp.name}`,
        detail: `Wind-whipped cedar groves and flooded mountain stone stairs expected within 2 stops.`,
      },
      {
        kind: 'heatwave',
        title: `Humid Coastal Heatwave near ${targetWp.name}`,
        detail: `Long asphalt stretches radiating 36°C heat between mountain temples.`,
      },
    ],
    kungsleden: [
      {
        kind: 'storm',
        title: `Arctic Squall sweeping across ${targetWp.name}`,
        detail: `Horizontal sleet over treeless fell — STF hut stoves and dry wool will matter.`,
      },
      {
        kind: 'snow',
        title: `Early Autumn Frost descending on ${targetWp.name}`,
        detail: `Boardwalks icing over by dawn; cold feet and wet boots will sap morale fast.`,
      },
    ],
  };

  const [picked, r1] = pickFrom(byTrail[trail.id], rngState);
  return {
    threat: {
      ...picked,
      id: `threat-${waypointIndex}-${targetIdx}`,
      targetWaypointIndex: targetIdx,
      severity: 'watch',
    },
    rngState: r1,
  };
}

/** Build a dynamic recurring Tramily encounter that echoes past choices & bond */
export function buildTramilyEncounter(
  member: TramilyMember,
  run: RunState,
  trail: TrailConfig,
  wp: Waypoint,
  rngState: number
): { event: TrailEvent; rngState: number } {
  const progress = run.waypointIndex / Math.max(1, trail.waypoints.length - 1);

  // If the player is starving and has a good bond, Tramily rescues them!
  if (run.foodDays <= 1.2 && member.bond >= 1) {
    return {
      event: {
        id: `tramily-rescue-${member.id}-${run.waypointIndex}`,
        title: `"${member.trailName}" Shares Their Stash`,
        category: 'culture',
        body: `You stumble into ${wp.name} hollow-eyed and rattling an empty food bag. "${member.trailName}" (${member.name}) spots your slumped shoulders without a word and tosses a half-jar of peanut butter and two crushed ramen bricks onto your mat. "You had my back earlier. Pay it forward down trail."`,
        loreNote: `Your bond with "${member.trailName}" just saved you from bonking before town.`,
        choices: [
          {
            id: 'accept-stash',
            label: 'Accept gratefully & cook together by headlamp',
            sublabel: 'A rare warm night on a long trail',
            outcomeText: `You and "${member.trailName}" swap stories over steaming noodles until the stars come out. Nobody hikes a long trail truly alone.`,
            delta: { foodDays: 1.2, morale: 14, body: 6 },
          },
          {
            id: 'split-half',
            label: 'Take just one ramen brick so they stay stocked too',
            sublabel: 'Keep both dry bags honest',
            outcomeText: `"${member.trailName}" nods with quiet respect. You eat light, but your head is held high.`,
            delta: { foodDays: 0.6, morale: 10 },
          },
        ],
      },
      rngState,
    };
  }

  // Mid-to-late trail drama: a Tramily member is thinking of quitting!
  if (progress >= 0.4 && progress <= 0.82 && !run.eventsSeen.includes(`tramily-crossroads-${member.id}`)) {
    return {
      event: {
        id: `tramily-crossroads-${member.id}`,
        title: `"${member.trailName}" Is Packing a Bus Bag`,
        category: 'culture',
        body: `At the road crossing near ${wp.name}, you find "${member.trailName}" (${member.name}) sitting on their pack staring at their battered shoes. "${member.vibe}" — but right now they look done. "My Achilles is screaming and I'm sick of cold oatmeal. Tell me honestly — why are we still doing this?"`,
        loreNote: `Half of all thru-hikers step off trail in the quiet middle stretch. What you say here sticks.`,
        choices: [
          {
            id: 'stay-camp',
            label: 'Burn half a day together — boil coffee & talk them off the ledge',
            sublabel: 'Slows your schedule, could keep them on trail',
            outcomeText: `You split hot coffee on a fallen log and laugh about the worst blister week back in Act I. By dusk, "${member.trailName}" laces their shoes back up. "Alright. One more town."`,
            delta: { days: 1, foodDays: -0.5, morale: 16, body: 6 },
          },
          {
            id: 'tough-love',
            label: 'Remind them of the terminus — hike the next ridge side-by-side',
            sublabel: 'Keep moving, carry some of their load',
            outcomeText: `You shoulder their extra water liter up the steep pitch. Halfway up the ridge, their stride comes back.`,
            delta: { body: -7, morale: 12 },
          },
          {
            id: 'wish-well',
            label: 'Hug them goodbye — hike your own hike and push on',
            sublabel: 'Protects your pace and timeline',
            outcomeText: `You trade addresses in a damp notebook and watch a pickup truck pull over at the highway. The trail feels noticeably bigger after they climb in.`,
            delta: { morale: -8 },
          },
        ],
      },
      rngState,
    };
  }

  // Classic leapfrog Tramily reunion at camp or town
  const motelCost = Math.round(35 * (trail.startingCash / 950));
  const pool: TrailEvent[] = [
    {
      id: `tramily-leapfrog-${member.id}-${run.waypointIndex}`,
      title: `Campfire Reunion with "${member.trailName}"`,
      category: 'culture',
      body: `You hear a familiar laugh echoing through ${wp.name} — "${member.trailName}" (${member.name}) rolled in twenty minutes ahead of you, barefoot and already boiling water. "Thought you'd beaten me here! Wanna split a cheap bunk or swap town gossip?"`,
      loreNote: `Thru-hike "tramilies" orbit each other for months — splitting up for weeks, then colliding at the exact same creek.`,
      choices: [
        {
          id: 'split-bunk',
          label: `Split a dry room & hot shower with "${member.trailName}"`,
          sublabel: 'Real mattress and laundry split two ways',
          requireCash: motelCost,
          outcomeText: `Splitting the tab saves both wallets. You dry every sock over the heater and sleep ten unbroken hours.`,
          delta: { cash: -motelCost, body: 14, morale: 16 },
        },
        {
          id: 'share-dinner',
          label: 'Pool dry-bag scraps & camp together for free',
          sublabel: 'Hiker-trash potluck under the stars',
          outcomeText: `Your questionable ramen-and-cracker potluck turns into the funniest meal of the week.`,
          delta: { foodDays: -0.3, morale: 11, body: 4 },
        },
        {
          id: 'night-hike',
          label: 'Wave hello and push another 5 miles into dusk',
          sublabel: 'Stay ahead of the bubble',
          outcomeText: `You trade quick trail beta on water sources and slip back into the quiet trees alone.`,
          delta: { body: -5, morale: 3 },
        },
      ],
    },
  ];
  const [chosen, r1] = pickFrom(pool, rngState);
  return { event: chosen, rngState: r1 };
}
