import { useRef, useState, type ChangeEvent } from 'react';
import { useAppState } from '../../app/AppState';
import { ImportError, exportData, importData } from '../../storage/localStore';

const buttonClass = 'min-h-11 rounded-lg border border-slate-300 px-4 dark:border-slate-700';

export function DataPanel() {
  const { data, dispatch } = useAppState();
  const fileRef = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);

  function handleExport() {
    const url = URL.createObjectURL(new Blob([exportData(data)], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `fitness-app-data-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleImport(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      dispatch({ type: 'replaceAll', data: importData(await file.text()) });
      setMessage({ kind: 'ok', text: 'Your data has been imported.' });
    } catch (err) {
      setMessage({ kind: 'error', text: err instanceof ImportError ? err.message : "We couldn't read that file." });
    }
  }

  function handleClear() {
    if (!window.confirm('Delete all your data from this device? This cannot be undone.')) return;
    dispatch({ type: 'clearAll' });
    setMessage({ kind: 'ok', text: 'Your data has been deleted from this device.' });
  }

  return (
    <section aria-labelledby="data-title" className="mt-10 rounded-xl border border-slate-200 p-4 dark:border-slate-800">
      <h2 id="data-title" className="text-lg font-semibold">Your data</h2>
      <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
        Everything is stored only in this browser. Export a file to move your data to another device.
      </p>
      <div className="mt-3 flex flex-wrap gap-3">
        <button type="button" onClick={handleExport} className={buttonClass}>Export data</button>
        <button type="button" onClick={() => fileRef.current?.click()} className={buttonClass}>Import data</button>
        <input ref={fileRef} type="file" accept="application/json,.json" aria-label="Import data file" tabIndex={-1}
          className="sr-only" onChange={handleImport} />
        <button type="button" onClick={handleClear} className={`${buttonClass} text-red-700 dark:text-red-400`}>Clear my data</button>
      </div>
      {message && (
        <p role={message.kind === 'error' ? 'alert' : 'status'} className="mt-3 text-sm">{message.text}</p>
      )}
    </section>
  );
}
