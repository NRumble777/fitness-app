import { SPLITS, type SplitTemplate } from '../../data/splits';
import type { Experience } from '../profile';

const TABLE: Record<number, Record<Experience, string>> = {
  1: { beginner: 'full-body-1', intermediate: 'full-body-1', advanced: 'full-body-1' },
  2: { beginner: 'full-body-2', intermediate: 'upper-lower-2', advanced: 'upper-lower-2' },
  3: { beginner: 'full-body-3', intermediate: 'full-body-3', advanced: 'ppl-3' },
  4: { beginner: 'upper-lower-4', intermediate: 'upper-lower-4', advanced: 'upper-lower-4' },
  5: { beginner: 'full-body-conditioning-5', intermediate: 'ul-ppl-5', advanced: 'ul-ppl-5' },
  6: { beginner: 'ppl-6', intermediate: 'ppl-6', advanced: 'ppl-6' },
  7: { beginner: 'ppl-6-recovery', intermediate: 'ppl-6-recovery', advanced: 'ppl-6-recovery' },
};

export const recommendSplit = (days: number, experience: Experience) => TABLE[days][experience];

export const compatibleSplits = (days: number): SplitTemplate[] =>
  SPLITS.filter((s) => (s.kind === 'weekly' ? s.days.includes(days) : true));

const REASONS: Record<string, string> = {
  'full-body-1': 'a full-body session works every muscle once a week.',
  'full-body-2': 'full body works every muscle twice a week.',
  'full-body-3': 'full body works every muscle three times a week.',
  'upper-lower-2': 'upper and lower sessions let you work each half of your body harder.',
  'upper-lower-4': 'upper/lower trains every muscle twice a week with time to recover.',
  'ppl-3': 'push, pull and legs gives each session more focus.',
  'full-body-conditioning-5': 'three full-body sessions plus two conditioning days builds fitness without overdoing it.',
  'ul-ppl-5': 'mixing upper/lower with push, pull and legs hits every muscle about twice a week.',
  'ppl-6': 'push, pull and legs trains every muscle twice a week.',
  'ppl-6-recovery': 'push, pull and legs twice a week, with a recovery day.',
};

export function recommendationReason(days: number, experience: Experience): string {
  const count = days === 1 ? '1 day' : `${days} days`;
  const lead = experience === 'beginner' ? `${count} and new to training` : count;
  return `${lead}: ${REASONS[recommendSplit(days, experience)]}`;
}
