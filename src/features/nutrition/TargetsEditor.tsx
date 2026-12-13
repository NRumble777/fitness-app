import { useEffect, useState } from 'react';
import {
  convertMode, customWarnings, resolveTargets, validateCustomTargets,
  type CustomTargetErrors, type CustomTargetField, type CustomTargets, type TargetMode,
} from '../../core/customTargets';
import type { EnergyResult } from '../../core/energy';
import type { MacroTargets } from '../../core/macros';
import type { Profile } from '../../core/profile';
import { CustomWarnings } from './CustomWarnings';
import { fmt } from './format';

interface Draft {
  mode: TargetMode;
  kcal: string; proteinPct: string; carbsPct: string; fatPct: string;
  proteinG: string; carbsG: string; fatG: string;
}

const num = (s: string) => (s.trim() === '' ? NaN : Number(s));
const str = (n: number) => (Number.isFinite(n) ? String(n) : '');
const BLANK = { kcal: '', proteinPct: '', carbsPct: '', fatPct: '', proteinG: '', carbsG: '', fatG: '' };

function toDraft(c: CustomTargets): Draft {
  return c.mode === 'percent'
    ? { ...BLANK, mode: 'percent', kcal: str(c.kcal), proteinPct: str(c.proteinPct), carbsPct: str(c.carbsPct), fatPct: str(c.fatPct) }
    : { ...BLANK, mode: 'grams', proteinG: str(c.proteinG), carbsG: str(c.carbsG), fatG: str(c.fatG) };
}

function fromDraft(d: Draft): CustomTargets {
  return d.mode === 'percent'
    ? { mode: 'percent', kcal: num(d.kcal), proteinPct: num(d.proteinPct), carbsPct: num(d.carbsPct), fatPct: num(d.fatPct) }
    : { mode: 'grams', proteinG: num(d.proteinG), carbsG: num(d.carbsG), fatG: num(d.fatG) };
}

const errorClass = 'mt-1 text-sm text-red-700 dark:text-red-400';
const toggleClass = 'min-h-11 px-4 aria-pressed:bg-emerald-700 aria-pressed:text-white first:rounded-l-lg last:rounded-r-lg';

function NumberField({ id, label, value, onChange, error, preview, extraErrorId }: {
  id: string; label: string; value: string; onChange: (v: string) => void; error?: string; preview?: string;
  /** id of a shared error (e.g. the percentage total) that also describes this field */
  extraErrorId?: string;
}) {
  const describedBy = [error && `${id}-error`, extraErrorId].filter(Boolean).join(' ') || undefined;
  return (
    <div className="mt-3">
      <label htmlFor={id} className="block font-medium">{label}</label>
      <div className="mt-1 flex items-center gap-3">
        <input
          id={id}
          type="number"
          inputMode="numeric"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          aria-invalid={error || extraErrorId ? true : undefined}
          aria-describedby={describedBy}
          className="block min-h-11 w-28 rounded-lg border border-slate-300 bg-white px-3 aria-[invalid=true]:border-red-700 dark:border-slate-700 dark:bg-slate-900"
        />
        {preview && <span className="text-sm text-slate-600 dark:text-slate-400">{preview}</span>}
      </div>
      {error && <p id={`${id}-error`} className={errorClass}>{error}</p>}
    </div>
  );
}

export function TargetsEditor({ profile, energy, calculated, initial, onSave, onCancel }: {
  profile: Profile; energy: EnergyResult; calculated: MacroTargets; initial: CustomTargets;
  onSave: (c: CustomTargets) => void; onCancel: () => void;
}) {
  const [draft, setDraft] = useState<Draft>(() => toDraft(initial));
  const [errors, setErrors] = useState<CustomTargetErrors>({});
  // Move focus into the editor when it opens.
  useEffect(() => {
    document.getElementById(initial.mode === 'percent' ? 'ct-kcal' : 'ct-proteinG')?.focus();
  }, []); // only when the editor opens
  const set = (key: keyof Omit<Draft, 'mode'>) => (value: string) => setDraft((d) => ({ ...d, [key]: value }));

  const custom = fromDraft(draft);
  const resolved = resolveTargets(calculated, custom);
  const complete = [resolved.kcal, resolved.proteinG, resolved.carbsG, resolved.fatG].every(Number.isFinite);
  const warnings = complete ? customWarnings(profile, energy, resolved, custom) : [];
  const grams = (n: number) => (Number.isFinite(n) ? `= ${fmt(n)} g` : undefined);

  function switchMode(mode: TargetMode) {
    if (mode === draft.mode) return;
    setErrors({});
    setDraft(toDraft(convertMode(fromDraft(draft), mode)));
  }

  function save() {
    const e = validateCustomTargets(custom);
    setErrors(e);
    if (Object.keys(e).length === 0) {
      onSave(custom);
      return;
    }
    // Focus the first problem so its (linked) error is announced.
    const fieldFor: Record<CustomTargetField, string> = {
      kcal: draft.mode === 'percent' ? 'ct-kcal' : 'ct-proteinG',
      proteinPct: 'ct-proteinPct', carbsPct: 'ct-carbsPct', fatPct: 'ct-fatPct', total: 'ct-proteinPct',
      proteinG: 'ct-proteinG', carbsG: 'ct-carbsG', fatG: 'ct-fatG',
    };
    const order: CustomTargetField[] = ['kcal', 'proteinPct', 'carbsPct', 'fatPct', 'total', 'proteinG', 'carbsG', 'fatG'];
    const first = order.find((k) => e[k]);
    if (first) document.getElementById(fieldFor[first])?.focus();
  }

  const total = [draft.proteinPct, draft.carbsPct, draft.fatPct].map(num).reduce((s, v) => s + (Number.isFinite(v) ? v : 0), 0);
  const totalText = total === 100 ? 'Total 100% ✓' : total < 100 ? `Total ${total}%: ${100 - total}% left` : `Total ${total}%: ${total - 100}% over`;

  return (
    <div className="mt-3">
      <div role="group" aria-label="Set targets by" className="inline-flex rounded-lg border border-slate-300 dark:border-slate-700">
        <button type="button" aria-pressed={draft.mode === 'percent'} onClick={() => switchMode('percent')} className={toggleClass}>Percent</button>
        <button type="button" aria-pressed={draft.mode === 'grams'} onClick={() => switchMode('grams')} className={toggleClass}>Grams</button>
      </div>

      {draft.mode === 'percent' ? (
        <>
          <NumberField id="ct-kcal" label="Calories (kcal)" value={draft.kcal} onChange={set('kcal')} error={errors.kcal} />
          <NumberField id="ct-proteinPct" label="Protein (%)" value={draft.proteinPct} onChange={set('proteinPct')} error={errors.proteinPct} extraErrorId={errors.total ? 'ct-total-error' : undefined} preview={grams(resolved.proteinG)} />
          <NumberField id="ct-carbsPct" label="Carbs (%)" value={draft.carbsPct} onChange={set('carbsPct')} error={errors.carbsPct} extraErrorId={errors.total ? 'ct-total-error' : undefined} preview={grams(resolved.carbsG)} />
          <NumberField id="ct-fatPct" label="Fat (%)" value={draft.fatPct} onChange={set('fatPct')} error={errors.fatPct} extraErrorId={errors.total ? 'ct-total-error' : undefined} preview={grams(resolved.fatG)} />
          <p aria-live="polite" className="mt-3 text-sm font-medium">{totalText}</p>
          {errors.total && <p id="ct-total-error" className={errorClass}>{errors.total}</p>}
        </>
      ) : (
        <>
          <NumberField id="ct-proteinG" label="Protein (g)" value={draft.proteinG} onChange={set('proteinG')} error={errors.proteinG} extraErrorId={errors.kcal ? 'ct-kcal-error' : undefined} />
          <NumberField id="ct-carbsG" label="Carbs (g)" value={draft.carbsG} onChange={set('carbsG')} error={errors.carbsG} extraErrorId={errors.kcal ? 'ct-kcal-error' : undefined} />
          <NumberField id="ct-fatG" label="Fat (g)" value={draft.fatG} onChange={set('fatG')} error={errors.fatG} extraErrorId={errors.kcal ? 'ct-kcal-error' : undefined} />
          <p aria-live="polite" className="mt-3 text-sm font-medium">{Number.isFinite(resolved.kcal) ? `= ${fmt(resolved.kcal)} kcal` : ''}</p>
          {errors.kcal && <p id="ct-kcal-error" className={errorClass}>{errors.kcal}</p>}
        </>
      )}

      <CustomWarnings warnings={warnings} profile={profile} energy={energy} />

      <div className="mt-4 flex flex-wrap gap-3">
        <button type="button" onClick={save} className="min-h-11 rounded-lg bg-emerald-700 px-4 font-semibold text-white hover:bg-emerald-800">
          Save targets
        </button>
        <button type="button" onClick={onCancel} className="min-h-11 rounded-lg border border-slate-300 px-4 dark:border-slate-700">
          Cancel
        </button>
      </div>
    </div>
  );
}
