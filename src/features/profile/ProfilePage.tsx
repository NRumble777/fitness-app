import { useAppState } from '../../app/AppState';
import { ProfileForm } from './ProfileForm';

export function ProfilePage() {
  const { data } = useAppState();
  // Re-mount the form when the stored profile changes (e.g. import or clear) so the draft resets.
  return <ProfileForm key={JSON.stringify(data.profile)} />;
}
