import type { ReactNode } from 'react';
import type { Route } from './useHashRoute';

const NAV: { route: Route; label: string; soon?: boolean }[] = [
  { route: 'profile', label: 'Profile' },
  { route: 'nutrition', label: 'Nutrition' },
  { route: 'training', label: 'Training', soon: true },
  { route: 'physio', label: 'Physio', soon: true },
];

export function Layout({ route, children }: { route: Route; children: ReactNode }) {
  return (
    <div className="min-h-dvh bg-white text-slate-900 md:flex dark:bg-slate-950 dark:text-slate-100">
      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-10 border-t border-slate-200 bg-white md:static md:w-56 md:shrink-0 md:border-t-0 md:border-r dark:border-slate-800 dark:bg-slate-900"
      >
        <p className="hidden px-4 py-5 text-lg font-bold md:block">Fitness App</p>
        <ul className="grid grid-cols-4 md:grid-cols-1">
          {NAV.map((item) => (
            <li key={item.route}>
              <a
                href={`#/${item.route}`}
                aria-current={route === item.route ? 'page' : undefined}
                className="flex min-h-14 flex-col items-center justify-center px-2 py-2 text-sm aria-[current=page]:font-semibold aria-[current=page]:text-emerald-700 md:min-h-11 md:flex-row md:justify-start md:gap-2 md:px-4 dark:aria-[current=page]:text-emerald-400"
              >
                {item.label}
                {item.soon && <span className="text-xs text-slate-600 dark:text-slate-400">Soon</span>}
              </a>
            </li>
          ))}
        </ul>
      </nav>
      <div className="flex-1 pb-20 md:pb-0">
        <main className="mx-auto max-w-3xl px-4 py-6">{children}</main>
        <footer className="mx-auto max-w-3xl px-4 pb-6 text-sm text-slate-600 dark:text-slate-400">
          General guidance, not medical advice. Speak to a healthcare professional before making big changes to your diet or exercise.
        </footer>
      </div>
    </div>
  );
}
