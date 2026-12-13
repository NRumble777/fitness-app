import { bmi, type Profile } from '../../core/profile';
import type { SplitTemplate } from '../../data/splits';

const box = 'rounded-lg bg-amber-100 p-3 text-sm text-amber-950';

export function TrainingNotices({ profile, split }: { profile: Profile; split: SplitTemplate | null }) {
  const pregnant = profile.sex === 'female' && profile.pregnantOrBreastfeeding;
  const lowImpactOther = !pregnant && (profile.age >= 60 || bmi(profile.heightCm, profile.weightKg) >= 35);
  const beginnerHighFrequency = profile.experience === 'beginner' && profile.trainingDaysPerWeek >= 6;
  const recovery = profile.trainingDaysPerWeek === 7 || Boolean(split?.sessions.some((s) => s.kind === 'recovery'));
  return (
    <div className="space-y-3">
      <p className="rounded-lg bg-slate-100 p-3 text-sm dark:bg-slate-800">
        General guidance, not medical advice. Stop if you feel sharp or worsening pain, dizziness or chest pain. If you have an injury or
        health condition, speak to a GP or physiotherapist before starting.
      </p>
      {pregnant && (
        <p className={box}>
          You've told us you're pregnant or breastfeeding. Speak to your midwife or GP before starting or changing exercise. Avoid
          high-impact moves, heavy straining and lying flat on your back after the first trimester. We're showing low-impact exercises only.
        </p>
      )}
      {lowImpactOther && (
        <p className={box}>
          We're showing low-impact exercises and a longer warm-up. Build up gradually, and hold on to something stable for balance work if you need to.
        </p>
      )}
      {beginnerHighFrequency && (
        <p className={box}>Beginners usually progress well on 3–4 days a week. More days isn't always better while you're learning.</p>
      )}
      {recovery && <p className={box}>Keep at least one easier day each week. Recovery is when you get stronger.</p>}
    </div>
  );
}
