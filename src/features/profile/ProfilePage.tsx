import { useAppState } from '../../app/AppState';
import { DataPanel } from './DataPanel';
import { ProfileForm } from './ProfileForm';

export function ProfilePage() {
  const { data } = useAppState();
  return (
    <>
      {/* Re-mount the form when the stored profile changes (e.g. import or clear) so the draft resets. */}
      <ProfileForm key={JSON.stringify(data.profile)} />
      <DataPanel />
    </>
  );
}
