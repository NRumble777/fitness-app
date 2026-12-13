import { useAppState } from './AppState';

const bannerClass = 'mb-4 rounded-lg bg-amber-100 px-4 py-3 text-sm text-amber-950';

export function StorageBanner() {
  const { storageStatus, loadNotice, dismissLoadNotice } = useAppState();
  return (
    <>
      {storageStatus === 'unavailable' && (
        <p role="status" className={bannerClass}>Your browser is blocking storage, so your data won't be saved on this device.</p>
      )}
      {storageStatus === 'newer-version' && (
        <p role="status" className={bannerClass}>
          Your saved data comes from a newer version of the app. Reload the page to update. Changes you make now won't be saved.
        </p>
      )}
      {storageStatus === 'save-failed' && (
        <p role="status" className={bannerClass}>We couldn't save your latest changes. Your browser storage may be full.</p>
      )}
      {loadNotice === 'recovered' && (
        <div role="status" className={`${bannerClass} flex items-center justify-between gap-3`}>
          <span>We couldn't read your saved data, so we've started fresh.</span>
          <button type="button" onClick={dismissLoadNotice} className="min-h-11 px-2 font-semibold underline">Dismiss</button>
        </div>
      )}
    </>
  );
}
