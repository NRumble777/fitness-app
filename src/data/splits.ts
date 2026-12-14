import type { Pattern } from './exercises';
import type { Region } from './mobility';

export interface SlotTemplate { pattern: Pattern; role: 'main' | 'accessory' }
export interface SessionTemplate {
  id: string;
  name: string;
  region: Region;
  kind: 'training' | 'recovery' | 'rest';
  variant: 0 | 1 | 2;
  slots: SlotTemplate[];
}
export interface SplitTemplate {
  id: string;
  name: string;
  description: string;
  kind: 'weekly' | 'rolling';
  days: number[];
  sessions: SessionTemplate[];
}

const M = (pattern: Pattern): SlotTemplate => ({ pattern, role: 'main' });
const A = (pattern: Pattern): SlotTemplate => ({ pattern, role: 'accessory' });

const FULL = [M('squat'), M('horizontal-push'), M('horizontal-pull'), A('hinge'), A('vertical-push'), A('vertical-pull'), A('core')];
const UPPER = [M('horizontal-push'), M('horizontal-pull'), A('vertical-push'), A('vertical-pull'), A('shoulder-isolation'), A('biceps'), A('triceps')];
const LOWER = [M('squat'), M('hinge'), A('lunge'), A('glutes'), A('calves'), A('core')];
const PUSH = [M('horizontal-push'), M('vertical-push'), A('chest-isolation'), A('shoulder-isolation'), A('triceps')];
const PULL = [M('vertical-pull'), M('horizontal-pull'), A('hinge'), A('biceps'), A('core')];
const CHEST = [M('horizontal-push'), A('horizontal-push'), A('chest-isolation'), A('triceps')];
const BACK = [M('vertical-pull'), M('horizontal-pull'), A('horizontal-pull'), A('biceps')];
const SHOULDERS = [M('vertical-push'), A('shoulder-isolation'), A('shoulder-isolation'), A('triceps')];
const ARMS = [M('biceps'), M('triceps'), A('biceps'), A('triceps'), A('core')];
const CHEST_BACK = [M('horizontal-push'), M('horizontal-pull'), A('vertical-pull'), A('chest-isolation'), A('core')];
const SHOULDERS_ARMS = [M('vertical-push'), A('shoulder-isolation'), A('biceps'), A('triceps'), A('shoulder-isolation')];
const CONDITIONING = [M('conditioning'), A('conditioning'), A('core'), A('core')];

const s = (id: string, name: string, region: Region, slots: SlotTemplate[], variant: 0 | 1 | 2 = 0): SessionTemplate =>
  ({ id, name, region, kind: 'training', variant, slots });

const fullA = s('full-a', 'Full body A', 'full', FULL, 0);
const fullB = s('full-b', 'Full body B', 'full', FULL, 1);
const fullC = s('full-c', 'Full body C', 'full', FULL, 2);
const upperA = s('upper-a', 'Upper A', 'upper', UPPER, 0);
const upperB = s('upper-b', 'Upper B', 'upper', UPPER, 1);
const lowerA = s('lower-a', 'Lower A', 'lower', LOWER, 0);
const lowerB = s('lower-b', 'Lower B', 'lower', LOWER, 1);
const pushA = s('push-a', 'Push A', 'upper', PUSH, 0);
const pushB = s('push-b', 'Push B', 'upper', PUSH, 1);
const pullA = s('pull-a', 'Pull A', 'upper', PULL, 0);
const pullB = s('pull-b', 'Pull B', 'upper', PULL, 1);
const legsA = s('legs-a', 'Legs A', 'lower', LOWER, 0);
const legsB = s('legs-b', 'Legs B', 'lower', LOWER, 1);
const chest = s('chest', 'Chest', 'upper', CHEST);
const back = s('back', 'Back', 'upper', BACK);
const shoulders = s('shoulders', 'Shoulders', 'upper', SHOULDERS);
const arms = s('arms', 'Arms', 'upper', ARMS);
const chestBackA = s('chest-back-a', 'Chest & Back A', 'upper', CHEST_BACK, 0);
const chestBackB = s('chest-back-b', 'Chest & Back B', 'upper', CHEST_BACK, 1);
const shouldersArmsA = s('shoulders-arms-a', 'Shoulders & Arms A', 'upper', SHOULDERS_ARMS, 0);
const shouldersArmsB = s('shoulders-arms-b', 'Shoulders & Arms B', 'upper', SHOULDERS_ARMS, 1);
const conditioningA = s('conditioning-a', 'Conditioning A', 'full', CONDITIONING, 0);
const conditioningB = s('conditioning-b', 'Conditioning B', 'full', CONDITIONING, 1);
const recovery: SessionTemplate = { id: 'recovery', name: 'Recovery', region: 'full', kind: 'recovery', variant: 0, slots: [] };
const rest: SessionTemplate = { id: 'rest', name: 'Rest', region: 'full', kind: 'rest', variant: 0, slots: [] };

const weekly = (id: string, name: string, description: string, days: number[], sessions: SessionTemplate[]): SplitTemplate =>
  ({ id, name, description, kind: 'weekly', days, sessions });
const rolling = (id: string, name: string, description: string, sessions: SessionTemplate[]): SplitTemplate =>
  ({ id, name, description, kind: 'rolling', days: [], sessions });

export const SPLITS: readonly SplitTemplate[] = [
  weekly('full-body-1', 'Full body', 'One whole-body session a week.', [1], [fullA]),
  weekly('full-body-2', 'Full body', 'Train your whole body in each session.', [2], [fullA, fullB]),
  weekly('full-body-3', 'Full body', 'Train your whole body in each session.', [3], [fullA, fullB, fullC]),
  weekly('upper-lower-2', 'Upper / Lower', 'One upper-body and one lower-body session.', [2], [upperA, lowerA]),
  weekly('upper-lower-4', 'Upper / Lower', 'Upper and lower body twice a week each.', [4], [upperA, lowerA, upperB, lowerB]),
  weekly('ppl-3', 'Push / Pull / Legs', 'Pushing muscles, pulling muscles, then legs.', [3], [pushA, pullA, legsA]),
  weekly('ppl-6', 'Push / Pull / Legs', 'Push, pull and legs, each twice a week.', [6], [pushA, pullA, legsA, pushB, pullB, legsB]),
  weekly('ppl-6-recovery', 'Push / Pull / Legs + recovery', 'Push, pull and legs twice a week, plus a recovery day.', [7], [pushA, pullA, legsA, pushB, pullB, legsB, recovery]),
  weekly('ul-ppl-5', 'Upper/Lower + PPL', 'Upper and lower sessions followed by push, pull and legs.', [5], [upperA, lowerA, pushA, pullA, legsA]),
  weekly('body-part-5', 'Body-part split', 'One main muscle group per session.', [5], [chest, back, shoulders, legsA, arms]),
  weekly('arnold-3', 'Arnold split', 'Chest and back, shoulders and arms, then legs.', [3], [chestBackA, shouldersArmsA, legsA]),
  weekly('arnold-6', 'Arnold split', 'Chest and back, shoulders and arms, then legs, twice a week.', [6], [chestBackA, shouldersArmsA, legsA, chestBackB, shouldersArmsB, legsB]),
  weekly('full-body-conditioning-4', 'Full body + conditioning', 'Three full-body sessions and a conditioning day.', [4], [fullA, fullB, fullC, conditioningA]),
  weekly('full-body-conditioning-5', 'Full body + conditioning', 'Three full-body sessions and two conditioning days.', [5], [fullA, conditioningA, fullB, conditioningB, fullC]),
  rolling('ppl-rolling', 'Push, Pull, Legs, Rest, repeat', 'A rolling cycle that is not tied to days of the week.', [pushA, pullA, legsA, rest]),
  rolling('ul-rolling', 'Upper, Lower, Rest, repeat', 'A rolling cycle that is not tied to days of the week.', [upperA, lowerA, rest]),
];

const BY_ID = new Map(SPLITS.map((sp) => [sp.id, sp]));
export const getSplit = (id: string) => BY_ID.get(id);
