import { useEffect, useState } from 'react';

export type Route = 'profile' | 'nutrition' | 'training' | 'physio';
const ROUTES: readonly string[] = ['profile', 'nutrition', 'training', 'physio'];

export function parseRoute(hash: string): Route {
  const name = hash.replace(/^#\/?/, '');
  return ROUTES.includes(name) ? (name as Route) : 'nutrition';
}

export function navigate(route: Route) {
  window.location.hash = `/${route}`;
}

export function useHashRoute(): Route {
  const [route, setRoute] = useState(() => parseRoute(window.location.hash));
  useEffect(() => {
    const onChange = () => {
      setRoute(parseRoute(window.location.hash));
      window.scrollTo?.(0, 0);
    };
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  return route;
}
