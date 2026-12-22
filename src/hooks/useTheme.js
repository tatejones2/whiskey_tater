import { useEffect, useState } from 'react';
import { THEME_KEY } from '../config.js';

/** Light ("cream") by default; optional dark "walnut lounge". */
export function useTheme() {
  const [theme, setTheme] = useState(() => {
    try {
      return localStorage.getItem(THEME_KEY) === 'lounge' ? 'lounge' : 'cream';
    } catch {
      return 'cream';
    }
  });
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'lounge' ? '#1E140D' : '#5C3A21');
    try {
      localStorage.setItem(THEME_KEY, theme);
    } catch {
      /* ignore */
    }
  }, [theme]);
  return [theme, () => setTheme((t) => (t === 'lounge' ? 'cream' : 'lounge'))];
}
