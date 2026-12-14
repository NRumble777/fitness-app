import { useEffect, useRef, useState } from 'react';
import { triage, signsFor } from '../../core/physio/triage';
import type { PhysioCheck } from '../../core/physio/types';
import { newId } from '../../core/training/log/types';
import { toLocalDate } from '../../core/training/dates';
import {
  ALL_AREA_SIGNS, AREA_LABELS, AREA_PHRASE, AREA_SIGNS, AREAS, HEAD_LABEL, questionsFor,
  type Answers, type Area, type WarningSign,
} from '../../data/triage';

const TOTAL = 12;
/** Taps this soon after a step appears are ignored, so a double tap can't answer the next question unseen. */
export const CHOICE_GUARD_MS = 350;
const option = 'flex min-h-11 w-full items-center rounded-lg border border-slate-300 px-4 py-2 text-left aria-checked:border-emerald-700 aria-checked:bg-emerald-50 dark:border-slate-700 dark:aria-checked:bg-emerald-950';
const btn = 'min-h-11 rounded-lg border border-slate-300 px-4 dark:border-slate-700';

interface Ticks { ids: string[]; none: boolean }
const empty: Ticks = { ids: [], none: false };

function Choices({ labelledBy, options, value, onChoose }: {
  labelledBy: string; options: { value: string | number; label: string }[]; value: unknown; onChoose: (v: string | number) => void;
}) {
  return (
    <div role="radiogroup" aria-labelledby={labelledBy} className="mt-4 space-y-2">
      {options.map((o) => (
        <button key={String(o.value)} type="button" role="radio" aria-checked={value === o.value} onClick={() => onChoose(o.value)} className={option}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

function Checklist({ signs, ticks, onChange }: { signs: WarningSign[]; ticks: Ticks; onChange: (t: Ticks) => void }) {
  const toggle = (id: string) =>
    onChange({ none: false, ids: ticks.ids.includes(id) ? ticks.ids.filter((x) => x !== id) : [...ticks.ids, id] });
  return (
    <div className="mt-4 space-y-2">
      {signs.map((s) => (
        <label key={s.id} className="flex min-h-11 items-start gap-3 rounded-lg border border-slate-300 p-3 dark:border-slate-700">
          <input type="checkbox" className="mt-1" checked={ticks.ids.includes(s.id)} onChange={() => toggle(s.id)} />
          <span>{s.text}</span>
        </label>
      ))}
      <label className="flex min-h-11 items-start gap-3 rounded-lg border border-slate-300 p-3 font-medium dark:border-slate-700">
        <input type="checkbox" className="mt-1" checked={ticks.none} onChange={() => onChange(ticks.none ? empty : { ids: [], none: true })} />
        <span>None of these</span>
      </label>
    </div>
  );
}

export function TriageWizard({ onComplete, onCancel }: { onComplete: (check: PhysioCheck) => void; onCancel: () => void }) {
  const [step, setStep] = useState(0);
  const [area, setArea] = useState<Area | 'head-chest-stomach' | null>(null);
  const [general, setGeneral] = useState<Ticks>(empty);
  const [specific, setSpecific] = useState<Ticks>(empty);
  const [answers, setAnswers] = useState<Partial<Answers>>({});
  const heading = useRef<HTMLHeadingElement>(null);
  const shownAt = useRef(Date.now());
  useEffect(() => {
    shownAt.current = Date.now();
    heading.current?.focus();
  }, [step]);
  const guard = (fn: (v: string | number) => void) => (v: string | number) => {
    if (Date.now() - shownAt.current < CHOICE_GUARD_MS) return;
    fn(v);
  };

  function finish(chosen: Area | 'head-chest-stomach', signs: string[], given: Partial<Answers>, headSevere = false) {
    const result = triage(chosen, signs, given, headSevere);
    onComplete({ id: newId(), date: toLocalDate(new Date()), area: chosen, warningSigns: signs, answers: given, ...result });
  }

  function chooseArea(v: string | number) {
    const next = v as Area | 'head-chest-stomach';
    if (next !== area) { setSpecific(empty); setAnswers({}); }
    setArea(next);
    setStep(1);
  }

  const back = () => (step === 0 ? onCancel() : setStep(step - 1));
  const title = (text: string) => <h2 ref={heading} tabIndex={-1} id="step-title" className="text-xl font-semibold">{text}</h2>;
  const progress = <p className="text-sm text-slate-600 dark:text-slate-400">Step {Math.min(step + 1, TOTAL)} of {TOTAL}</p>;

  let body;
  if (step === 0) {
    const options = [...AREAS.map((a) => ({ value: a, label: AREA_LABELS[a] })), { value: 'head-chest-stomach', label: HEAD_LABEL }];
    body = <>{title("Where's the problem?")}<Choices key={step} labelledBy="step-title" options={options} value={area} onChoose={guard(chooseArea)} /></>;
  } else if (area === 'head-chest-stomach') {
    body = (
      <>
        {title('Is it severe, or are you struggling to breathe?')}
        <Choices key={step} labelledBy="step-title" options={[{ value: 'yes', label: 'Yes' }, { value: 'no', label: 'No' }]} value={null}
          onChoose={guard((v) => finish('head-chest-stomach', [], {}, v === 'yes'))} />
      </>
    );
  } else if (area && (step === 1 || step === 2)) {
    const isGeneral = step === 1;
    const ticks = isGeneral ? general : specific;
    const setTicks = isGeneral ? setGeneral : setSpecific;
    const signs = isGeneral ? ALL_AREA_SIGNS : AREA_SIGNS[area];
    const proceed = () => {
      const all = [...general.ids, ...(isGeneral ? [] : specific.ids)];
      if (ticks.ids.length > 0) finish(area, all.filter((id) => signsFor(area).some((s) => s.id === id)), answers);
      else setStep(step + 1);
    };
    body = (
      <>
        {title(isGeneral ? 'Do any of these apply?' : `Do any of these apply to your ${AREA_PHRASE[area]}?`)}
        <Checklist signs={signs} ticks={ticks} onChange={setTicks} />
        <button type="button" onClick={proceed} disabled={ticks.ids.length === 0 && !ticks.none}
          className="mt-4 min-h-11 rounded-lg bg-emerald-700 px-4 font-semibold text-white hover:bg-emerald-800 disabled:opacity-50">
          Continue
        </button>
      </>
    );
  } else if (area) {
    const questions = questionsFor(area);
    const q = questions[step - 3];
    body = (
      <>
        {title(q.text)}
        <Choices key={step} labelledBy="step-title" options={q.options} value={answers[q.key]} onChoose={guard((v) => {
          const next = { ...answers, [q.key]: v };
          setAnswers(next);
          if (step - 3 === questions.length - 1) finish(area, [], next);
          else setStep(step + 1);
        })} />
      </>
    );
  }

  return (
    <section aria-labelledby="step-title" className="space-y-2">
      {progress}
      {body}
      <button type="button" onClick={back} className={`mt-4 ${btn}`}>Back</button>
    </section>
  );
}
