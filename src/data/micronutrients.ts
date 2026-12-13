import type { DietType, Sex } from '../core/profile';

export type AgeBand = '18' | '19-50' | '51+';

export interface MicronutrientInfo {
  id: string;
  name: string;
  unit: string;
  kind: 'target' | 'upper-limit';
  values: Record<Sex, Record<AgeBand, number>>;
  sources: string[];
  generalNote?: string;
  dietNotes?: Partial<Record<DietType, string>>;
}

export const MICRONUTRIENT_SOURCE =
  'UK Dietary Reference Values (Department of Health, 1991) with SACN updates: fibre (2015), vitamin D (2016), salt (2003); omega-3 from SACN advice of 2 portions of fish a week, one oily (2004).';

const band = (b18: number, b19: number, b51: number): Record<AgeBand, number> => ({ '18': b18, '19-50': b19, '51+': b51 });
const same = (v: number) => ({ male: band(v, v, v), female: band(v, v, v) });

const PLANT_IRON = 'Iron from plants is absorbed less well. Eat it with vitamin C (fruit, peppers, tomatoes) to help.';
const PLANT_OMEGA3 = 'Flaxseed, chia and walnuts provide ALA, which the body converts poorly. Consider an algae-based omega-3 supplement.';

export const MICRONUTRIENTS: MicronutrientInfo[] = [
  { id: 'fibre', name: 'Fibre', unit: 'g', kind: 'target', values: same(30),
    sources: ['Oats and wholegrain bread', 'Beans, lentils and chickpeas', 'Fruit and vegetables with skins', 'Nuts and seeds'] },
  { id: 'iron', name: 'Iron', unit: 'mg', kind: 'target',
    values: { male: band(11.3, 8.7, 8.7), female: band(14.8, 14.8, 8.7) },
    sources: ['Red meat', 'Beans and lentils', 'Fortified breakfast cereals', 'Dark green leafy vegetables', 'Dried apricots'],
    dietNotes: { vegetarian: PLANT_IRON, vegan: PLANT_IRON } },
  { id: 'calcium', name: 'Calcium', unit: 'mg', kind: 'target',
    values: { male: band(1000, 700, 700), female: band(800, 700, 700) },
    sources: ['Milk, cheese and yogurt', 'Calcium-fortified plant milks', 'Calcium-set tofu', 'Green leafy vegetables', 'Tinned fish with bones'],
    dietNotes: { vegan: 'Choose calcium-fortified plant milks and yogurts, and calcium-set tofu.' } },
  { id: 'vitamin-d', name: 'Vitamin D', unit: 'µg', kind: 'target', values: same(10),
    sources: ['Oily fish', 'Eggs', 'Fortified foods', 'Sunlight on skin (late March to September)'],
    generalNote: 'The NHS advises everyone to consider a 10 µg vitamin D supplement in autumn and winter.',
    dietNotes: { vegan: "Check supplements are vegan. Vitamin D3 is often made from sheep's wool (lanolin)." } },
  { id: 'b12', name: 'Vitamin B12', unit: 'µg', kind: 'target', values: same(1.5),
    sources: ['Meat and fish', 'Milk and eggs', 'Fortified cereals, plant milks and yeast extract'],
    dietNotes: {
      vegetarian: 'Dairy and eggs provide B12. Fortified foods help if you eat little of these.',
      vegan: 'Plant foods are not a reliable source of B12. Take a B12 supplement or eat fortified foods every day.',
    } },
  { id: 'folate', name: 'Folate', unit: 'µg', kind: 'target', values: same(200),
    sources: ['Broccoli, sprouts and leafy greens', 'Chickpeas and kidney beans', 'Fortified breakfast cereals'],
    generalNote: 'If you could become pregnant, the NHS recommends a 400 µg folic acid supplement.' },
  { id: 'magnesium', name: 'Magnesium', unit: 'mg', kind: 'target',
    values: { male: band(300, 300, 300), female: band(300, 270, 270) },
    sources: ['Nuts and seeds', 'Wholegrains', 'Spinach', 'Beans'] },
  { id: 'potassium', name: 'Potassium', unit: 'mg', kind: 'target', values: same(3500),
    sources: ['Bananas', 'Potatoes', 'Beans and pulses', 'Fish', 'Nuts and seeds'] },
  { id: 'zinc', name: 'Zinc', unit: 'mg', kind: 'target',
    values: { male: band(9.5, 9.5, 9.5), female: band(7, 7, 7) },
    sources: ['Meat and shellfish', 'Dairy', 'Wholegrains', 'Pumpkin seeds'],
    dietNotes: { vegan: 'Beans, wholegrains, nuts and seeds provide zinc. Soaking and sprouting improve absorption.' } },
  { id: 'vitamin-c', name: 'Vitamin C', unit: 'mg', kind: 'target', values: same(40),
    sources: ['Citrus fruit', 'Peppers', 'Strawberries', 'Broccoli', 'Potatoes'] },
  { id: 'omega-3', name: 'Omega-3 (EPA + DHA)', unit: 'mg', kind: 'target', values: same(450),
    sources: ['Oily fish such as salmon, mackerel and sardines'],
    generalNote: 'UK advice is 2 portions of fish a week, one of them oily, which provides about this amount.',
    dietNotes: { vegetarian: PLANT_OMEGA3, vegan: PLANT_OMEGA3 } },
  { id: 'sodium', name: 'Sodium', unit: 'mg', kind: 'upper-limit', values: same(2400),
    sources: ['Most comes from processed foods: bread, cheese, cured meats, sauces and ready meals'],
    generalNote: '2,400 mg of sodium is 6 g of salt, the adult daily maximum.' },
];
