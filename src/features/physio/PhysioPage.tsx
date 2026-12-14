import { useState } from 'react';
import { useAppState } from '../../app/AppState';
import type { PhysioCheck } from '../../core/physio/types';
import { PhysioHome } from './PhysioHome';
import { TriageResult } from './TriageResult';
import { TriageWizard } from './TriageWizard';

type View = { kind: 'home' } | { kind: 'wizard'; run: number } | { kind: 'result'; check: PhysioCheck };

export function PhysioPage() {
  const { dispatch } = useAppState();
  const [view, setView] = useState<View>({ kind: 'home' });
  const start = () => setView({ kind: 'wizard', run: Date.now() });
  const home = () => setView({ kind: 'home' });

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Physio</h1>
      {view.kind === 'home' && <PhysioHome onStart={start} onOpen={(check) => setView({ kind: 'result', check })} />}
      {view.kind === 'wizard' && (
        <TriageWizard
          key={view.run}
          onCancel={home}
          onComplete={(check) => {
            dispatch({ type: 'savePhysioCheck', check });
            setView({ kind: 'result', check });
          }}
        />
      )}
      {view.kind === 'result' && <TriageResult check={view.check} onAgain={start} onDone={home} />}
    </div>
  );
}
