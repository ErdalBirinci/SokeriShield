import { useEffect, useState } from 'react';

export type Route = 'home' | 'assess' | 'log' | 'learn' | 'settings' | 'handover';

const ROUTES: Record<string, Route> = {
  '/': 'home',
  '/assess': 'assess',
  '/log': 'log',
  '/learn': 'learn',
  '/settings': 'settings',
  '/handover': 'handover',
};

export function routeFromHash(hash: string): Route {
  if (!hash.startsWith('#/')) return 'home';
  const path = hash.slice(1).replace(/\/+$/, '') || '/';
  return ROUTES[path] ?? 'home';
}

export function useRoute(): Route {
  const [route, setRoute] = useState<Route>(() =>
    routeFromHash(typeof window === 'undefined' ? '#/' : window.location.hash),
  );

  useEffect(() => {
    const onHashChange = () => {
      const hash = window.location.hash;
      if (!hash.startsWith('#/')) return;
      setRoute(routeFromHash(hash));
      window.scrollTo({ top: 0, behavior: 'auto' });
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  return route;
}

export function navigate(
  path: '/' | '/assess' | '/log' | '/learn' | '/settings' | '/handover',
): void {
  window.location.hash = path;
}

export function scrollToSection(id: string): void {
  const target = document.getElementById(id);
  if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
}
