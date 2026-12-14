import { useCallback, useEffect, useState } from 'react';

export type Navigate = (path: string) => void;

const configuredBase = import.meta.env.BASE_URL;
const basePath = configuredBase === '/' ? '' : configuredBase.replace(/\/+$/, '');

function stripBase(pathname: string): string {
  if (!basePath) return pathname;
  if (pathname === basePath) return '/';
  if (pathname.startsWith(`${basePath}/`)) return pathname.slice(basePath.length) || '/';
  return pathname;
}

export function useBrowserLocation(): { path: string; navigate: Navigate } {
  const [path, setPath] = useState(() => stripBase(window.location.pathname));

  useEffect(() => {
    const onPopState = () => setPath(stripBase(window.location.pathname));
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = useCallback((nextPath: string) => {
    window.history.pushState({}, '', `${basePath}${nextPath}`);
    setPath(nextPath);
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, []);

  return { path, navigate };
}
