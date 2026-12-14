import { useState } from 'react';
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
  const home = () => setView({ kind: 'home' });
  const open = (id: string) => setView({ kind: 'routine', id });
  // Only active routines open; an ended or deleted one falls back to the home screen.
  const routine = view.kind === 'routine' ? data.routines.find((r) => r.id === view.id && r.status === 'active') : undefined;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Physio</h1>
      {view.kind === 'flow' && <RoutineFlow key={view.run} today={today} onCancel={home} onStarted={open} />}
      {routine && <RoutineView routine={routine} today={today} onBack={home} />}
      {(view.kind === 'home' || (view.kind === 'routine' && !routine)) && (
        <PhysioHome today={today} onStart={() => setView({ kind: 'flow', run: Date.now() })} onOpen={open} />
      )}
    </div>
  );
}
