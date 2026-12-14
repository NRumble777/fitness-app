import { useEffect, useRef, useState } from 'react';
import { useAppState } from '../../app/AppState';
import { toLocalDate } from '../../core/training/dates';
import { PhysioHome } from './PhysioHome';
import { RoutineFlow } from './RoutineFlow';
import { RoutineView } from './RoutineView';

type View = { kind: 'home' } | { kind: 'flow'; run: number } | { kind: 'routine'; id: string };

export function PhysioPage() {
  const { data } = useAppState();
  const [view, setView] = useState<View>({ kind: 'home' });
  const today = toLocalDate(new Date());
  const heading = useRef<HTMLHeadingElement>(null);
  const returned = useRef(false);
  const home = () => {
    returned.current = true;
    setView({ kind: 'home' });
  };
  // Coming back from the flow or a routine, put focus at the top of the page so keyboard and screen-reader users keep their place.
  useEffect(() => {
    if (view.kind === 'home' && returned.current) heading.current?.focus();
  }, [view]);
  const open = (id: string) => setView({ kind: 'routine', id });
  // Only active routines open; an ended or deleted one falls back to the home screen.
  const routine = view.kind === 'routine' ? data.routines.find((r) => r.id === view.id && r.status === 'active') : undefined;

  return (
    <div className="space-y-6">
      <h1 ref={heading} tabIndex={-1} className="text-2xl font-bold">Physio</h1>
      {view.kind === 'flow' && <RoutineFlow key={view.run} today={today} onCancel={home} onStarted={open} />}
      {routine && <RoutineView routine={routine} today={today} onBack={home} />}
      {(view.kind === 'home' || (view.kind === 'routine' && !routine)) && (
        <PhysioHome today={today} onStart={() => setView({ kind: 'flow', run: Date.now() })} onOpen={open} />
      )}
    </div>
  );
}
