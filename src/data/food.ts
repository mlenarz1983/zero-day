import type { TrailId } from '../types/game';

export const MAX_FOOD_DAYS = 5.0;

export type FoodItemId =
  | 'ramen'
  | 'potatoes'
  | 'peanut-butter'
  | 'crackers'
  | 'tuna-spam'
  | 'knorr'
  | 'honey-bun'
  | 'olive-oil'
  | 'regional';

export interface FoodStaple {
  id: FoodItemId;
  name: string;
  shortName: string;
  foodDays: number;
  usdCost: number;
  note: string;
}

export interface FoodComboResult {
  name: string;
  description: string;
  bodyDelta: number;
  moraleDelta: number;
  grantTrailName?: string;
}

export function getRegionalFood(trailId: TrailId): FoodStaple {
  switch (trailId) {
    case 'te-araroa':
      return {
        id: 'regional',
        name: 'Four Square Steak-and-Cheese Pie & Whitaker\'s',
        shortName: 'Kiwi Pie',
        foodDays: 1.0,
        usdCost: 14,
        note: 'Piping hot mince-and-cheese pie + dense peanut slab chocolate.',
      };
    case 'ght':
      return {
        id: 'regional',
        name: 'Yak Cheese, Tsampa & Wai-Wai Pack',
        shortName: 'Tsampa/Yak',
        foodDays: 1.0,
        usdCost: 13,
        note: 'Roasted barley flour & smoky rock-hard yak cheese for 5,000m passes.',
      };
    case 'shikoku':
      return {
        id: 'regional',
        name: 'Lawson Tuna-Mayo Onigiri & Mikan Bag',
        shortName: 'Onigiri',
        foodDays: 1.0,
        usdCost: 12,
        note: 'Crisp seaweed rice triangles, sweet oranges, and canned Boss coffee.',
      };
    case 'kungsleden':
      return {
        id: 'regional',
        name: 'Kalles Kaviar Tube & Rye Knäckebröd',
        shortName: 'Kalles Tube',
        foodDays: 1.0,
        usdCost: 13,
        note: 'Salty smoked cod roe squeezed from a blue toothpaste tube onto crispbread.',
      };
    default:
      return {
        id: 'regional',
        name: 'Flour Tortillas & Block of Sharp Cheddar',
        shortName: 'Tortillas',
        foodDays: 1.0,
        usdCost: 12,
        note: 'Sweaty backpack cheddar rolled inside indestructible flour tortillas.',
      };
  }
}

export function getFoodStaples(trailId: TrailId): FoodStaple[] {
  return [
    {
      id: 'ramen',
      name: 'Instant Ramen Bricks (3-pack)',
      shortName: 'Ramen',
      foodDays: 1.0,
      usdCost: 6,
      note: 'Dirt-cheap noodle mortar. Essential base for Ramen Bombs & Dirtbag Pad Thai.',
    },
    {
      id: 'potatoes',
      name: 'Idahoan Instant Mashed Potatoes',
      shortName: 'Taters',
      foodDays: 1.0,
      usdCost: 7,
      note: 'Turns any watery slop into a 1,200-calorie drywall-spackle feast.',
    },
    {
      id: 'peanut-butter',
      name: 'Crunchy Peanut Butter Jar',
      shortName: 'PB Jar',
      foodDays: 1.2,
      usdCost: 9,
      note: 'Eaten straight from the plastic jar with a dirty titanium spoon.',
    },
    {
      id: 'crackers',
      name: 'Cheez-Its & Crushed Fritos',
      shortName: 'Crackers',
      foodDays: 0.9,
      usdCost: 8,
      note: 'Orange finger dust + pure crunch to dump straight into hot dinners.',
    },
    {
      id: 'tuna-spam',
      name: 'Foil Tuna & Spam Singles',
      shortName: 'Tuna/Spam',
      foodDays: 0.9,
      usdCost: 10,
      note: 'Warm, aggressively fragrant backcountry protein packets.',
    },
    {
      id: 'knorr',
      name: 'Knorr Pasta & Rice Sides',
      shortName: 'Knorr Side',
      foodDays: 1.0,
      usdCost: 8,
      note: 'Classic simmered thru-hiker staple. Better with way too much cheese or oil.',
    },
    {
      id: 'honey-bun',
      name: 'Pop-Tarts, Honey Buns & Snickers',
      shortName: 'Sugar/Buns',
      foodDays: 1.0,
      usdCost: 9,
      note: 'Zero nutrition, 100% uphill "Go Bar" sugar rocket fuel.',
    },
    {
      id: 'olive-oil',
      name: 'Olive Oil Flask & Stolen Mayo Packets',
      shortName: 'Oil/Mayo',
      foodDays: 0.8,
      usdCost: 7,
      note: 'Dark ultralight sorcery: 240 calories per glug straight into anything.',
    },
    getRegionalFood(trailId),
  ];
}

export function getFoodName(id: FoodItemId, trailId: TrailId): string {
  return getFoodStaples(trailId).find((f) => f.id === id)?.shortName ?? id;
}

/**
 * Combines two real food bag items into an authentic (and often horrifying)
 * thru-hiker camp concoction with real gameplay effects!
 */
export function evaluateFoodCombo(
  a: FoodItemId,
  b: FoodItemId,
  trailId: TrailId
): FoodComboResult {
  const pair = [a, b].sort().join('+');

  if (pair === 'potatoes+ramen') {
    return {
      name: 'The Classic Ramen Bomb',
      description:
        'Boiling chicken ramen thickened with half a pouch of Idahoan instant potatoes. Looks like wet concrete, tastes like pure hiker salvation.',
      bodyDelta: 6,
      moraleDelta: 6,
      grantTrailName: 'Ramen Bomb',
    };
  }
  if (pair === 'peanut-butter+ramen') {
    return {
      name: 'Dirtbag Pad Thai',
      description:
        'Chili-lime ramen swirled with two huge spoonfuls of crunchy peanut butter. Shockingly elite backcountry cuisine.',
      bodyDelta: 5,
      moraleDelta: 8,
      grantTrailName: 'Pad Thai',
    };
  }
  if (pair === 'crackers+peanut-butter') {
    return {
      name: 'Cement Crunch Scoops',
      description:
        'Dumping crushed Cheez-Its and Fritos straight into the peanut butter jar and eating with your knuckles. Sticks to your ribs for 12 miles.',
      bodyDelta: 5,
      moraleDelta: 4,
      grantTrailName: 'PB Crunch',
    };
  }
  if (pair === 'potatoes+tuna-spam') {
    return {
      name: 'Steaming Gray Fish-Mash',
      description:
        'Warm foil tuna stirred straight into garlic mashed potatoes in a scorched mug. Smells illegal inside a shelter, fuels huge climbs.',
      bodyDelta: 7,
      moraleDelta: -2,
      grantTrailName: 'Tuna Tater',
    };
  }
  if (pair === 'honey-bun+tuna-spam') {
    return {
      name: 'Cursed Frosted Tuna-Bun',
      description:
        'You ran out of wraps and stuffed warm Spam and tuna inside a frosted Honey Bun. Nobody in camp will make eye contact with you.',
      bodyDelta: 4,
      moraleDelta: -5,
      grantTrailName: 'Abomination',
    };
  }
  if (pair === 'knorr+olive-oil') {
    return {
      name: '1,400-Calorie Grease Pasta',
      description:
        'Three reckless glugs of olive oil and two stolen mayo packets folded into Knorr Cheddar Broccoli. Peak calorie-per-ounce engineering.',
      bodyDelta: 6,
      moraleDelta: 3,
      grantTrailName: 'Olive Oil',
    };
  }
  if (pair === 'olive-oil+peanut-butter') {
    return {
      name: 'Ultralight Lipid Sludge',
      description:
        'Straight peanut butter cut with olive oil so it slides off the spoon faster. Gram-weenies salute you; your stomach files a complaint.',
      bodyDelta: 3,
      moraleDelta: -4,
      grantTrailName: 'Calorie Dense',
    };
  }
  if (pair === 'crackers+ramen') {
    return {
      name: 'Soggy Cheez-It Noodle Soup',
      description:
        'Half a sleeve of orange cheese crackers crumbled into salty broth until it becomes neon-orange porridge.',
      bodyDelta: 4,
      moraleDelta: 4,
    };
  }
  if (pair === 'crackers+tuna-spam') {
    return {
      name: 'Pocket-Warm Tuna & Cracker Mash',
      description:
        'Squishing warm foil tuna and crushed crackers inside the pouch so you don\'t even have to wash a pot.',
      bodyDelta: 5,
      moraleDelta: 2,
    };
  }
  if (pair === 'honey-bun+peanut-butter') {
    return {
      name: 'The 1,100-Calorie Breakfast Brick',
      description:
        'A squashed Honey Bun frosted with half an inch of crunchy peanut butter and a melted Snickers pressed on top. Rocket fuel.',
      bodyDelta: 5,
      moraleDelta: 7,
      grantTrailName: 'Honey Bun',
    };
  }
  if (pair === 'knorr+tuna-spam') {
    return {
      name: 'Shelter-Clearing Spam Alfredo',
      description:
        'Diced Spam singles boiled into Knorr Alfredo noodles. The entire campsite knows what you\'re having from 50 yards downwind.',
      bodyDelta: 6,
      moraleDelta: 4,
    };
  }
  if (pair === 'knorr+potatoes') {
    return {
      name: 'Double-Starch Carb Brick',
      description:
        'Instant mashed potatoes dumped into Knorr rice—so dense your titanium spoon stands straight up in the pot.',
      bodyDelta: 6,
      moraleDelta: 2,
    };
  }
  if (pair.includes('regional')) {
    if (trailId === 'kungsleden') {
      return {
        name: 'Kalles Kaviar & Camp Chaos',
        description:
          'Salty smoked cod roe squeezed from a blue tube straight onto your camp rations. Deeply weird, inexplicably addictive above 67°N.',
        bodyDelta: 5,
        moraleDelta: 4,
        grantTrailName: 'Kalles',
      };
    }
    if (trailId === 'shikoku') {
      return {
        name: 'Konbini Pilgrim Mashup',
        description:
          'Tuna-mayo onigiri crumbled into hot trail noodles beside a misty temple gate. Surprisingly gourmet.',
        bodyDelta: 5,
        moraleDelta: 6,
      };
    }
    if (trailId === 'te-araroa') {
      return {
        name: 'Squashed Four Square Pie Mash',
        description:
          'A cold mince-and-cheese pie carried six hours in your pack, scooped up with trail crackers and Whitaker\'s chocolate.',
        bodyDelta: 6,
        moraleDelta: 6,
      };
    }
    if (trailId === 'ght') {
      return {
        name: '5,000m Tsampa & Yak-Cheese Slop',
        description:
          'Roasted barley flour kneaded with hot broth and smoky yak cheese bits—pure Himalayan endurance fuel.',
        bodyDelta: 6,
        moraleDelta: 5,
      };
    }
    return {
      name: 'Everything-In-A-Tortilla Burrito',
      description:
        'Sweaty cheddar, crushed crackers, and whatever was left at the bottom of your food bag rolled tight into a flour tortilla.',
      bodyDelta: 5,
      moraleDelta: 5,
      grantTrailName: 'Tortilla',
    };
  }

  return {
    name: `${getFoodName(a, trailId)} + ${getFoodName(b, trailId)} Slop`,
    description:
      'Mixed together in one unwashed titanium pot because hiker hunger erased your culinary standards two hundred miles ago.',
    bodyDelta: 4,
    moraleDelta: 2,
  };
}
