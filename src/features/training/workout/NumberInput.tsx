import { useState } from 'react';

/** A number field that keeps what the user typed while syncing outside changes. */
export function NumberInput({ label, value, onChange, step, normalise = (n) => n, emptyValue = null }: {
  label: string; value: number | null; onChange: (n: number | null) => void; step: number;
  /** Maps typed text to the value the parent will pass back, so partial or finer entries aren't overwritten. */
  normalise?: (n: number) => number;
  /** The value the parent stores for a cleared field, so clearing doesn't refill it. */
  emptyValue?: number | null;
}) {
  const [text, setText] = useState(value === null ? '' : String(value));
  const [seen, setSeen] = useState(value);
  if (value !== seen) {
    setSeen(value);
    const current = text.trim() === '' ? emptyValue : !Number.isFinite(Number(text)) ? null : normalise(Number(text));
    if (current !== value) setText(value === null ? '' : String(value));
  }
  return (
    <input
      type="number" inputMode="decimal" min={0} step={step} aria-label={label} value={text}
      onChange={(e) => {
        const t = e.target.value;
        setText(t);
        if (t.trim() === '') onChange(null);
        else if (Number.isFinite(Number(t))) onChange(Number(t));
      }}
      className="min-h-11 w-24 rounded-lg border border-slate-300 bg-white px-2 dark:border-slate-700 dark:bg-slate-900"
    />
  );
}
