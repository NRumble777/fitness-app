import { NutritionPage } from '../features/nutrition/NutritionPage';
import { ProfilePage } from '../features/profile/ProfilePage';
import { TrainingPage } from '../features/training/TrainingPage';
import { AppStateProvider, useAppState } from './AppState';
import { ComingSoon } from './ComingSoon';
import { DisclaimerModal } from './DisclaimerModal';
import { Layout } from './Layout';
import { StorageBanner } from './StorageBanner';
import { useHashRoute, type Route } from './useHashRoute';

function Page({ route }: { route: Route }) {
  switch (route) {
    case 'profile': return <ProfilePage />;
    case 'nutrition': return <NutritionPage />;
    case 'training': return <TrainingPage />;
    case 'physio': return <ComingSoon section="Physio" />;
  }
}

export function AppShell() {
  const { data, dispatch } = useAppState();
  const route = useHashRoute();
  const showDisclaimer = !data.disclaimerAcknowledged;
  return (
    <>
      <div inert={showDisclaimer}>
        <Layout route={route}>
          <StorageBanner />
          <Page route={route} />
        </Layout>
      </div>
      {showDisclaimer && <DisclaimerModal onAcknowledge={() => dispatch({ type: 'acknowledgeDisclaimer' })} />}
    </>
  );
}

export function App() {
  return (
    <AppStateProvider>
      <AppShell />
    </AppStateProvider>
  );
}
