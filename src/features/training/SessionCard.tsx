import type { DrillItem } from '../../core/training/mobility';
import type { GeneratedSession } from '../../core/training/session';
import { ExerciseItem } from './ExerciseItem';

function Drills({ title, items }: { title: string; items: DrillItem[] }) {
  return (
    <div className="mt-3">
      <h3 className="font-semibold">{title}</h3>
      <ul className="mt-1 space-y-1 text-sm">
        {items.map(({ drill, dose }) => (
          <li key={drill.id}><span className="font-medium">{drill.name}</span>, {dose}. {drill.cue}</li>
        ))}
      </ul>
    </div>
  );
}

export function SessionCard({ session, title, open, onSwap, onStart, startLabel = 'Start workout', onHistory }: {
  session: GeneratedSession;
  title: string;
  open: boolean;
  onSwap: (key: string, id: string | null) => void;
  onStart?: () => void;
  startLabel?: string;
  onHistory?: (exerciseId: string) => void;
}) {
  const { template } = session;
  return (
    <details open={open} className="rounded-xl border border-slate-200 p-4 dark:border-slate-800">
      <summary className="flex min-h-11 cursor-pointer flex-wrap items-center justify-between gap-2 font-semibold">
        <span>{title}</span>
        {session.minutes > 0 && <span className="text-sm font-normal text-slate-600 dark:text-slate-400">about {session.minutes} min</span>}
      </summary>
      {template.kind === 'rest' && <p className="mt-3 text-sm">Rest day. A walk and some light stretching are fine.</p>}
      {template.kind === 'recovery' && (
        <>
          <p className="mt-3 text-sm">Recovery: easy mobility to help you feel fresh for the next session.</p>
          <Drills title="Mobility" items={session.warmup} />
        </>
      )}
      {template.kind === 'training' && (
        <>
          {onStart && (
            <button type="button" onClick={onStart} aria-label={`${startLabel} (${template.name})`}
              className="mt-3 min-h-11 rounded-lg bg-emerald-700 px-4 font-semibold text-white hover:bg-emerald-800">
              {startLabel}
            </button>
          )}
          <Drills title="Warm-up" items={session.warmup} />
          {session.rampUp && <p className="mt-2 text-sm">{session.rampUp}</p>}
          <h3 className="mt-4 font-semibold">Exercises</h3>
          <ol className="mt-2 space-y-3">
            {session.exercises.map((p) => <ExerciseItem key={p.key} planned={p} onSwap={onSwap} onHistory={onHistory} />)}
          </ol>
          {session.extra.length > 0 && (
            <>
              <h3 className="mt-4 font-semibold">If you have extra time</h3>
              <ol className="mt-2 space-y-3">
                {session.extra.map((p) => <ExerciseItem key={p.key} planned={p} onSwap={onSwap} onHistory={onHistory} />)}
              </ol>
            </>
          )}
          <Drills title="Cool-down" items={session.cooldown} />
          {session.overTime && <p className="mt-3 text-sm">This session takes about {session.minutes} min.</p>}
        </>
      )}
    </details>
  );
}
