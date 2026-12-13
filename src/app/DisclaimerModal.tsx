export function DisclaimerModal({ onAcknowledge }: { onAcknowledge: () => void }) {
  return (
    <div className="fixed inset-0 z-20 flex items-center justify-center bg-black/60 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="disclaimer-title"
        className="max-h-full max-w-lg overflow-y-auto rounded-xl bg-white p-6 text-slate-900 shadow-xl dark:bg-slate-900 dark:text-slate-100"
      >
        <h2 id="disclaimer-title" className="text-xl font-bold">Before you start</h2>
        <p className="mt-3">
          Fitness App gives general fitness and nutrition guidance based on standard formulas. It is not medical advice and
          does not replace a doctor, registered dietitian or physiotherapist.
        </p>
        <p className="mt-3">
          Speak to a healthcare professional before making big changes to your diet or exercise, especially if you have a
          medical condition, are pregnant or breastfeeding, or have a history of disordered eating.
        </p>
        <p className="mt-3">Everything you enter stays on this device. Nothing is sent to a server.</p>
        <button
          type="button"
          autoFocus
          onClick={onAcknowledge}
          className="mt-6 min-h-11 w-full rounded-lg bg-emerald-700 px-4 font-semibold text-white hover:bg-emerald-800"
        >
          I understand
        </button>
      </div>
    </div>
  );
}
