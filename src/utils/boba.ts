import type {
  Drink,
  DrinkCustomisation,
  IceLevel,
  MilkOption,
  SugarLevel,
  ToppingName,
} from '../types';

export function formatKsh(amount: number): string {
  return `KSh ${Math.round(amount).toLocaleString('en-KE')}`;
}

export const SUGAR_LEVELS: SugarLevel[] = ['0%', '25%', '50%', '75%', '100%'];
export const ICE_LEVELS: IceLevel[] = ['No Ice', 'Less Ice', 'Regular Ice', 'Extra Ice'];

export const MILK_OPTIONS: Array<{ name: MilkOption; upchargeKsh: number }> = [
  { name: 'Regular Milk', upchargeKsh: 0 },
  { name: 'Oat Milk', upchargeKsh: 80 },
  { name: 'Almond Milk', upchargeKsh: 80 },
  { name: 'Coconut Milk', upchargeKsh: 70 },
];

export const TOPPING_OPTIONS: Array<{ name: ToppingName; priceKsh: number; description: string }> = [
  { name: 'Tapioca Pearls', priceKsh: 80, description: 'Warm caramelized black boba pearls' },
  { name: 'Popping Boba', priceKsh: 90, description: 'Juicy fruit-filled bursting pearls' },
  { name: 'Grass Jelly', priceKsh: 80, description: 'Silky herbal chilled jelly cubes' },
  { name: 'Aloe Vera', priceKsh: 80, description: 'Refreshing crisp botanical cubes' },
  { name: 'Cheese Foam', priceKsh: 120, description: 'Velvety salted cream cheese cap' },
  { name: 'Coconut Jelly', priceKsh: 80, description: 'Chewy tropical nata de coco' },
];

export function calculateCustomisedPrice(
  basePriceKsh: number,
  largeUpchargeKsh: number,
  customisation: DrinkCustomisation
): number {
  let total = basePriceKsh;
  if (customisation.size === 'Large') {
    total += largeUpchargeKsh;
  }
  const milk = MILK_OPTIONS.find((m) => m.name === customisation.milkOption);
  if (milk) total += milk.upchargeKsh;
  for (const t of customisation.toppings) {
    const found = TOPPING_OPTIONS.find((opt) => opt.name === t);
    if (found) total += found.priceKsh;
  }
  return total;
}

export function buildCustomisationSummary(c: DrinkCustomisation): string {
  const parts = [c.size, `${c.sugarLevel} Sugar`, c.iceLevel, c.milkOption];
  if (c.toppings.length > 0) {
    parts.push(`Toppings: ${c.toppings.join(', ')}`);
  }
  return parts.join(' · ');
}

export function buildCartItemId(drinkId: number, c: DrinkCustomisation): string {
  const sortedToppings = [...c.toppings].sort().join(',');
  return `${drinkId}|${c.size}|${c.sugarLevel}|${c.iceLevel}|${c.milkOption}|${sortedToppings}`;
}

export function getDefaultCustomisation(drink: Drink): DrinkCustomisation {
  return {
    size: 'Regular',
    sugarLevel: '75%',
    iceLevel: 'Regular Ice',
    milkOption: 'Regular Milk',
    toppings: drink.defaultToppings || [],
  };
}

export const KENYAN_COUNTIES = [
  'Nairobi',
  'Kiambu',
  'Kajiado',
  'Machakos',
  'Mombasa',
  'Kisumu',
  'Nakuru',
  'Uasin Gishu',
  'Kilifi',
  'Nyeri',
  'Meru',
  'Kakamega',
  'Kisii',
  'Kericho',
  'Laikipia',
  'Murang’a',
  'Embu',
  'Kwale',
  'Narok',
  'Bungoma',
];

export const CAFE_IMAGES = {
  hero: '/src/assets/images/boba_hero_editorial_1796368392414.jpg',
  brownSugar: '/src/assets/images/drink_brown_sugar_boba_1796368391989.jpg',
  taro: '/src/assets/images/drink_taro_milk_tea_1796369297799.jpg',
  thai: '/src/assets/images/drink_thai_milk_tea_1796369299073.jpg',
  strawberryMatcha: '/src/assets/images/drink_strawberry_matcha_1796368392712.jpg',
  passionFruit: '/src/assets/images/drink_passion_fruit_tea_1796368392807.jpg',
  caramelLatte: '/src/assets/images/drink_caramel_latte_1796368393491.jpg',
  oreoBoba: '/src/assets/images/drink_oreo_boba_1796369298383.jpg',
  cremeBrulee: '/src/assets/images/drink_creme_brulee_boba_1796369299477.jpg',
  coconutCloud: '/src/assets/images/drink_coconut_cloud_boba_1796369299574.jpg',
  mangoSmoothie: '/src/assets/images/drink_mango_smoothie_1796368393695.jpg',
  blueberrySmoothie: '/src/assets/images/drink_blueberry_smoothie_1796369300118.jpg',
};
