import { useEffect, useRef, useState } from 'react';
import { useAppState } from '../../app/AppState';
import { customFromCalculated, type CustomWarning, type ResolvedTargets } from '../../core/customTargets';
import type { EnergyResult } from '../../core/energy';
import type { MacroTargets } from '../../core/macros';
import type { Profile } from '../../core/profile';
import { CustomWarnings } from './CustomWarnings';
import { fmt } from './format';
import { TargetsEditor } from './TargetsEditor';

const buttonClass = 'min-h-11 rounded-lg border border-slate-300 px-4 dark:border-slate-700';

export function TargetsCard({ profile, energy, calculated, targets, warnings }: {
  profile: Profile; energy: EnergyResult; calculated: MacroTargets; targets: ResolvedTargets; warnings: CustomWarning[];
}) {
  const { data, dispatch } = useAppState();
  const [editing, setEditing] = useState(false);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const wasEditing = useRef(false);
  // Return focus to the Customise/Edit button when the editor closes.
  useEffect(() => {
    if (wasEditing.current && !editing) toggleRef.current?.focus();
    wasEditing.current = editing;
  }, [editing]);
  const isCustom = targets.source === 'custom';
  const items = [
    ['Protein', targets.proteinG], ['Carbs', targets.carbsG], ['Fat', targets.fatG], ['Fibre', targets.fibreG],
  ] as const;

  function reset() {
    if (window.confirm('Reset to your recommended targets? Your custom numbers will be removed.')) {
      dispatch({ type: 'setCustomTargets', custom: null });
      toggleRef.current?.focus();
    }
  }

  return (
    <section aria-labelledby="targets-title" className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
      <div className="flex flex-wrap items-center gap-2">
        <h2 id="targets-title" className="text-lg font-semibold">Daily targets</h2>
        {isCustom && !editing && (
          <span className="rounded bg-emerald-100 px-2 py-0.5 text-xs font-semibold text-emerald-900">Custom</span>
        )}
      </div>

      {editing ? (
        <TargetsEditor
          profile={profile}
          energy={energy}
          calculated={calculated}
          initial={data.customTargets ?? customFromCalculated(calculated, 'percent')}
          onSave={(custom) => {
            dispatch({ type: 'setCustomTargets', custom });
            setEditing(false);
          }}
          onCancel={() => setEditing(false)}
        />
      ) : (
        <>
          <p className="mt-2">
            <span className="text-4xl font-bold">{fmt(targets.kcal)}</span> <span className="text-slate-600 dark:text-slate-400">kcal a day</span>
          </p>
          <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {items.map(([label, grams]) => (
              <div key={label} className="rounded-lg bg-slate-100 p-3 dark:bg-slate-800">
                <dt className="text-sm text-slate-600 dark:text-slate-400">{label}</dt>
                <dd className="text-xl font-semibold">{fmt(grams)} g</dd>
              </div>
            ))}
          </dl>
          {isCustom && (
            <p className="mt-3 text-sm text-slate-600 dark:text-slate-400">
              Recommended for you: {fmt(calculated.kcal)} kcal · Protein {fmt(calculated.proteinG)} g · Carbs {fmt(calculated.carbsG)} g · Fat {fmt(calculated.fatG)} g
            </p>
          )}
          {isCustom && <CustomWarnings warnings={warnings} profile={profile} energy={energy} />}
          {targets.notes.includes('low-carb-unavoidable') && (
            <p className="mt-3 text-sm">
              Your protein and minimum fat use up most of your calories, so your carb target is low. Consider speaking to a registered dietitian.
            </p>
          )}
          <div className="mt-4 flex flex-wrap gap-3">
            <button ref={toggleRef} type="button" onClick={() => setEditing(true)} className={buttonClass}>{isCustom ? 'Edit' : 'Customise'}</button>
            {isCustom && <button type="button" onClick={reset} className={buttonClass}>Reset to recommended</button>}
          </div>
        </>
      )}
    </section>
  );
}
