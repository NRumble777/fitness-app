import type { Profile } from '../../core/profile';
import type { SuggestContext } from '../../core/training/log/suggest';
import { avoidsLying, isLowImpact } from '../../core/training/select';
import type { SessionContext } from '../../core/training/session';
import type { TrainingSettings } from '../../core/training/settings';

export const sessionContextFor = (profile: Profile, settings: TrainingSettings, deload: boolean): SessionContext => ({
  focus: settings.focus,
  experience: profile.experience!,
  equipment: profile.equipment!,
  lowImpact: isLowImpact(profile),
  avoidLying: avoidsLying(profile),
  sessionMinutes: settings.sessionMinutes,
  swaps: settings.swaps,
  deload,
});

export const suggestContextFor = (profile: Profile, settings: TrainingSettings, today: string, deload: boolean): SuggestContext => ({
  experience: profile.experience!,
  focus: settings.focus,
  units: profile.units,
  today,
  deload,
});
