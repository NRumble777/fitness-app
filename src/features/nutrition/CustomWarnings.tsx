import { MIN_PROTEIN_G_PER_KG, type CustomWarning } from '../../core/customTargets';
import type { EnergyResult } from '../../core/energy';
import type { Profile } from '../../core/profile';
import { fmt } from './format';

export function CustomWarnings({ warnings, profile, energy }: { warnings: CustomWarning[]; profile: Profile; energy: EnergyResult }) {
  if (warnings.length === 0) return null;
  const messages: Record<CustomWarning, string> = {
    'below-bmr': `These calories are below your BMR (${fmt(energy.bmr)} kcal), the energy your body uses at rest. Eating this little for long periods isn't recommended without support from a GP or registered dietitian.`,
    'pregnancy-below-maintenance': `You've told us you're pregnant or breastfeeding. Eating below your maintenance calories (${fmt(energy.tdee)} kcal) isn't recommended. Please follow your midwife's or GP's advice.`,
    'underweight-below-maintenance': `Your BMI is below 18.5. Eating below your maintenance calories (${fmt(energy.tdee)} kcal) could lead to further weight loss. Please speak to a GP or registered dietitian.`,
    'low-protein': `Protein is below 0.8 g per kg of body weight (${fmt(MIN_PROTEIN_G_PER_KG * profile.weightKg)} g for you), the UK adult reference amount.`,
    'low-fat': 'Fat is under 20% of your calories. Some fat is needed for essential fatty acids and to absorb vitamins A, D, E and K.',
  };
  return (
    <div className="mt-3 space-y-2">
      {warnings.map((w) => (
        <p key={w} className="rounded-lg bg-amber-100 p-3 text-sm text-amber-950">{messages[w]}</p>
      ))}
    </div>
  );
}
