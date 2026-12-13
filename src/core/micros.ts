import { MICRONUTRIENTS, type AgeBand } from '../data/micronutrients';
import type { Profile } from './profile';

export interface MicroTarget {
  id: string;
  name: string;
  amount: number;
  unit: string;
  kind: 'target' | 'upper-limit';
  sources: string[];
  notes: string[];
}

export function ageBand(age: number): AgeBand {
  if (age < 19) return '18';
  if (age <= 50) return '19-50';
  return '51+';
}

export function calculateMicros(p: Profile): MicroTarget[] {
  const b = ageBand(p.age);
  return MICRONUTRIENTS.map((m) => ({
    id: m.id,
    name: m.name,
    amount: m.values[p.sex][b],
    unit: m.unit,
    kind: m.kind,
    sources: m.sources,
    notes: [m.generalNote, m.dietNotes?.[p.dietType]].filter((n): n is string => Boolean(n)),
  }));
}
