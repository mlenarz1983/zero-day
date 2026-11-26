import type { Archetype, GearItem } from '../types/game';

export const ARCHETYPES: Archetype[] = [
  {
    id: 'ultralight',
    name: 'Ultralight Gram-Weenie',
    tagline: 'Sawed-off toothbrush. Cold-soaks refried beans in an empty Talenti jar.',
    baseWeightLbs: 7.4,
    perks: '+20% daily pace · less shoe wear · shrugs off steep climbs',
    drawback: 'Thin gear wears faster · freezes harder in surprise storms',
    modifiers: {
      bodyMax: 95,
      moraleStart: 82,
      cashBonus: 0,
      gearStart: 86,
      speedMult: 1.2,
      coldPenalty: 6,
      scavengeBonus: 0,
    },
  },
  {
    id: 'dirtbag',
    name: 'Dirtbag Thru-Hiker',
    tagline: 'Quit a bar job with duct-taped Altras and an encyclopedic knowledge of hiker boxes.',
    baseWeightLbs: 12.2,
    perks: 'High morale resilience · better luck scavenging hiker boxes & hitching',
    drawback: 'Starts lean on cash · sketchy used gear',
    modifiers: {
      bodyMax: 100,
      moraleStart: 94,
      cashBonus: -220,
      gearStart: 78,
      speedMult: 1.05,
      coldPenalty: 2,
      scavengeBonus: 1,
    },
  },
  {
    id: 'heavy-hauler',
    name: 'Old-School Heavy Hauler',
    tagline: 'Hot coffee at dawn, camp chair strapped to the pack, leather boots from 1998.',
    baseWeightLbs: 24.5,
    perks: 'Bombproof gear · shrugs off cold squalls · hot meals keep morale steady',
    drawback: 'Slower miles · knees and feet take heavier punishment on big climbs',
    modifiers: {
      bodyMax: 100,
      moraleStart: 88,
      cashBonus: 60,
      gearStart: 100,
      speedMult: 0.86,
      coldPenalty: -4,
      scavengeBonus: 0,
    },
  },
  {
    id: 'office-escapee',
    name: 'Office Escapee',
    tagline: 'Brand-new REI kit, spreadsheets for resupply boxes, zero calluses on Day 1.',
    baseWeightLbs: 15.8,
    perks: 'Deep town budget · fresh gear · picks up speed once "Trail Legs" arrive',
    drawback: 'Blister-prone early · town vortexes hit harder',
    modifiers: {
      bodyMax: 96,
      moraleStart: 78,
      cashBonus: 340,
      gearStart: 98,
      speedMult: 0.94,
      coldPenalty: 1,
      scavengeBonus: 0,
    },
  },
];

export const GEAR_ITEMS: GearItem[] = [
  // Shelter slot
  {
    id: 'tarp-bivy',
    slot: 'shelter',
    name: 'Flat Tarp & Polycro',
    weightOz: 11,
    description: 'Fast to stuff wet, drafts in sideways rain. Real dirtbag cred.',
    tag: 'ultralight-shelter',
  },
  {
    id: 'freestanding-tent',
    slot: 'shelter',
    name: 'Double-Wall Dome Tent',
    weightOz: 38,
    description: 'Bombproof against wind, sandflies, and mosquitos. Heavy when soaked.',
    tag: 'storm-shelter',
  },
  // Footwear / Traction slot
  {
    id: 'trail-runners',
    slot: 'footwear',
    name: 'Mesh Trail Runners',
    weightOz: 22,
    description: 'Dry fast after river crossings, blister less, blow out by mile 500.',
    tag: 'fast-shoes',
  },
  {
    id: 'traction-kit',
    slot: 'footwear',
    name: 'Microspikes & Gaiters',
    weightOz: 19,
    description: 'Dead weight in the desert, lifesaver on snow passes and slick granite.',
    tag: 'traction',
  },
  // Luxury / Utility slot
  {
    id: 'jetboil-coffee',
    slot: 'luxury',
    name: 'Pocket Stove & Real Coffee',
    weightOz: 9,
    description: 'Hot ramen and morning coffee cure almost any wet-sock depression.',
    tag: 'stove',
  },
  {
    id: 'inreach-filter',
    slot: 'luxury',
    name: 'Backup Filter & Leukotape',
    weightOz: 6,
    description: 'Half a roll of Leukotape and clean water prevent 80% of trail bailouts.',
    tag: 'medkit',
  },
];

export interface OrganicTrailName {
  name: string;
  reason: string;
}

export const ORGANIC_TRAIL_NAMES: OrganicTrailName[] = [
  { name: 'Soggy Socks', reason: 'Refused to take boots off for a waist-deep creek crossing.' },
  { name: 'Cold Soak', reason: 'Ate lukewarm mashed potatoes out of a peanut butter jar at 6 AM.' },
  { name: 'Yard Sale', reason: 'Exploded your entire pack across a sunny slab to dry out.' },
  { name: 'Two-Day', reason: 'Swore you were only taking a quick nero in town. Left 48 hours later.' },
  { name: 'Leukotape', reason: 'More zinc-oxide tape than skin left on both heels.' },
  { name: 'Hiker Box', reason: 'Assembled an entire 4-day resupply from hostel leftovers.' },
  { name: 'Switchback', reason: 'Missed a blaze, added three bonus miles, pretended it was intentional.' },
  { name: 'Frito Bandito', reason: 'Paid $9 at a gas station for crushed corn chips and called it dinner.' },
  { name: 'Early Bird', reason: 'Packed up quietly in the dark while everyone else was still snoring.' },
  { name: 'Redline', reason: 'Pointed at the nastiest contour line on the map and walked straight up it.' },
  { name: 'Mudlark', reason: 'Slid forty feet down a clay embankment and still saved your trekking poles.' },
  { name: 'Ramen Lord', reason: 'Elevated instant noodles with tuna packets, crushed Cheetos, and olive oil.' },
];
