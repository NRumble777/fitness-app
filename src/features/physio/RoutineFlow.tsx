import { useEffect, useRef, useState } from 'react';
import { useAppState } from '../../app/AppState';
import { MAX_ACTIVE, activeRoutines, newRoutine, routineState, strainStartDate } from '../../core/physio/routine';
import { newId } from '../../core/training/log/types';
import {
  BODY_AREAS, MUSCLES, MUSCLE_AREA_LABEL, PROBLEMS, PROBLEM_CHOICES, PROBLEM_LABELS, REGION_LABELS, STOP_SCREEN, STRAIN_STARTS, SUITABILITY,
  type BodyArea, type Muscle, type Problem, type StrainStart,
} from '../../data/softTissue';
import { DrillList, StopIfBox } from './DrillList';
import { useAvoidLying } from './labels';
import { btn } from './RoutineCard';

/** Taps this soon after a step appears are ignored, so a double tap can't answer the next step unseen. */
export const CHOICE_GUARD_MS = 350;
type Step = 'suit' | 'area' | 'muscle' | 'problem' | 'start' | 'preview';
interface Ticks { ids: string[]; none: boolean }
const empty: Ticks = { ids: [], none: false };
const option = 'flex min-h-11 w-full items-center rounded-lg border border-slate-300 px-4 py-2 text-left aria-checked:border-emerald-700 aria-checked:bg-emerald-50 dark:border-slate-700 dark:aria-checked:bg-emerald-950';
const tickRow = 'flex min-h-11 items-start gap-3 rounded-lg border border-slate-300 p-3 dark:border-slate-700';
const primary = 'min-h-11 rounded-lg bg-emerald-700 px-4 font-semibold text-white hover:bg-emerald-800 disabled:opacity-50';

function Choices<T extends string>({ options, value, onChoose }: {
  options: { value: T; label: string }[]; value: T | null; onChoose: (v: T) => void;
}) {
  return (
    <div role="radiogroup" aria-labelledby="step-title" className="mt-4 space-y-2">
      {options.map((o) => (
        <button key={o.value} type="button" role="radio" aria-checked={value === o.value} onClick={() => onChoose(o.value)} className={option}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function RoutineFlow({ today, onCancel, onStarted }: { today: string; onCancel: () => void; onStarted: (id: string) => void }) {
  const { data, dispatch } = useAppState();
  const avoidLying = useAvoidLying();
  const [path, setPath] = useState<Step[]>(['suit']);
  const [ticks, setTicks] = useState<Ticks>(empty);
  const [stopped, setStopped] = useState(false);
  const [area, setArea] = useState<BodyArea | 'muscle' | null>(null);
  const [muscle, setMuscle] = useState<Muscle | null>(null);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [start, setStart] = useState<StrainStart | null>(null);
  const [full, setFull] = useState(false);
  const step = path[path.length - 1];
  const heading = useRef<HTMLHeadingElement>(null);
  const shownAt = useRef(0);
  useEffect(() => {
    shownAt.current = Date.now();
    heading.current?.focus();
  }, [step, stopped]);
  const guard = <T,>(fn: (v: T) => void) => (v: T) => {
    if (Date.now() - shownAt.current >= CHOICE_GUARD_MS) fn(v);
  };
  const go = (next: Step) => setPath((p) => [...p, next]);
  const back = () => (path.length === 1 ? onCancel() : setPath((p) => p.slice(0, -1)));
  const title = (text: string) => <h2 ref={heading} tabIndex={-1} id="step-title" className="text-xl font-semibold">{text}</h2>;

  if (stopped) {
    return (
      <section aria-labelledby="step-title" className="space-y-3">
        {title(STOP_SCREEN.title)}
        <p>{STOP_SCREEN.body}</p>
        <p>{STOP_SCREEN.emergency}</p>
        <button type="button" onClick={onCancel} className={btn}>Back to Physio</button>
      </section>
    );
  }

  const total = 4 + (area === 'muscle' ? 1 : 0) + (problem === 'strain' ? 1 : 0);
  const region = area === 'muscle' ? muscle : area;
  let body;
  if (step === 'suit') {
    const toggle = (id: string) =>
      setTicks({ none: false, ids: ticks.ids.includes(id) ? ticks.ids.filter((x) => x !== id) : [...ticks.ids, id] });
    body = (
      <>
        {title('Is this guidance right for you?')}
        <fieldset className="space-y-2">
          <legend className="mb-2 font-medium">These stretches aren't for you if…</legend>
          {SUITABILITY.map((s) => (
            <label key={s.id} className={tickRow}>
              <input type="checkbox" className="mt-1" checked={ticks.ids.includes(s.id)} onChange={() => toggle(s.id)} />
              <span>{s.text}</span>
            </label>
          ))}
          <label className={`${tickRow} font-medium`}>
            <input type="checkbox" className="mt-1" checked={ticks.none} onChange={() => setTicks(ticks.none ? empty : { ids: [], none: true })} />
            <span>None of these</span>
          </label>
        </fieldset>
        <button type="button" disabled={ticks.ids.length === 0 && !ticks.none}
          onClick={() => (ticks.ids.length > 0 ? setStopped(true) : go('area'))} className={`mt-4 ${primary}`}>
          Continue
        </button>
      </>
    );
  } else if (step === 'area') {
    const options = [
      ...BODY_AREAS.map((a) => ({ value: a as BodyArea | 'muscle', label: REGION_LABELS[a] })),
      { value: 'muscle' as const, label: MUSCLE_AREA_LABEL },
    ];
    body = (
      <>
        {title('Where is it?')}
        <Choices key={step} options={options} value={area} onChoose={guard((v: BodyArea | 'muscle') => {
          if (v !== area) setMuscle(null);
          setArea(v);
          go(v === 'muscle' ? 'muscle' : 'problem');
        })} />
      </>
    );
  } else if (step === 'muscle') {
    body = (
      <>
        {title('Which muscle?')}
        <Choices key={step} options={MUSCLES.map((m) => ({ value: m, label: REGION_LABELS[m] }))} value={muscle}
          onChoose={guard((v: Muscle) => { setMuscle(v); go('problem'); })} />
      </>
    );
  } else if (step === 'problem') {
    body = (
      <>
        {title('What does it feel like?')}
        <Choices key={step} options={PROBLEMS.map((p) => ({ value: p, label: PROBLEM_CHOICES[p] }))} value={problem}
          onChoose={guard((v: Problem) => {
            if (v !== problem) setStart(null);
            setProblem(v);
            go(v === 'strain' ? 'start' : 'preview');
          })} />
      </>
    );
  } else if (step === 'start') {
    body = (
      <>
        {title('When did it start?')}
        <Choices key={step} options={STRAIN_STARTS.map((s) => ({ value: s.value, label: s.label }))} value={start}
          onChoose={guard((v: StrainStart) => { setStart(v); go('preview'); })} />
      </>
    );
  } else if (region && problem) {
    const startDate = problem === 'strain' && start ? strainStartDate(today, start) : today;
    const draft = newRoutine('preview', region, problem, startDate);
    const state = routineState(draft, today, avoidLying);
    const begin = () => {
      const active = activeRoutines(data.routines);
      const existing = active.some((r) => r.region === region && r.problem === problem);
      if (!existing && active.length >= MAX_ACTIVE) {
        setFull(true);
        return;
      }
      if (existing && !window.confirm('Replace your current routine?')) return;
      const routine = { ...draft, id: newId() };
      dispatch({ type: 'startRoutine', routine, today });
      onStarted(routine.id);
    };
    body = (
      <>
        {title('Your routine')}
        <p className="font-semibold">{REGION_LABELS[region]}: {PROBLEM_LABELS[problem]} · {state.phase.name} phase</p>
        <p>{state.phase.note}</p>
        <StopIfBox />
        <DrillList drills={state.drills} />
        {full && <p role="alert" className="text-sm">End a routine to start another.</p>}
        <button type="button" onClick={begin} className={primary}>Start this routine</button>
      </>
    );
  }

  return (
    <section aria-labelledby="step-title" className="space-y-3">
      <p className="text-sm text-slate-600 dark:text-slate-400">Step {path.length} of {total}</p>
      {body}
      <button type="button" onClick={back} className={`mt-4 ${btn}`}>Back</button>
    </section>
  );
}
