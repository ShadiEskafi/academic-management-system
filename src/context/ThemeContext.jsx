import { createContext, useContext, useEffect, useLayoutEffect, useState, useCallback } from 'react';

const ThemeContext = createContext(null);

function getInitialTheme() {
  try {
    const saved = localStorage.getItem('theme');
    if (saved === 'dark' || saved === 'light') return saved;
  } catch {}
  if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches) {
    return 'dark';
  }
  return 'dark';
}

export function ThemeProvider({ children }) {
  const [theme, setThemeState] = useState(getInitialTheme);
  const [forcedDarkCount, setForcedDarkCount] = useState(0);

  const effectiveTheme = forcedDarkCount > 0 ? 'dark' : theme;

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', effectiveTheme);
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', effectiveTheme === 'dark' ? '#14151F' : '#F8F6F1');
    }
  }, [effectiveTheme]);

  const setTheme = useCallback((nextTheme) => {
    const valid = nextTheme === 'light' ? 'light' : 'dark';
    setThemeState(valid);
    try {
      localStorage.setItem('theme', valid);
    } catch {}
  }, []);

  const toggleTheme = useCallback(() => {
    setThemeState((prev) => {
      const next = prev === 'dark' ? 'light' : 'dark';
      try {
        localStorage.setItem('theme', next);
      } catch {}
      return next;
    });
  }, []);

  const pushForcedDark = useCallback(() => {
    setForcedDarkCount((c) => c + 1);
    return () => setForcedDarkCount((c) => Math.max(0, c - 1));
  }, []);

  return (
    <ThemeContext.Provider
      value={{
        theme,
        effectiveTheme,
        setTheme,
        toggleTheme,
        pushForcedDark,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used inside ThemeProvider');
  return ctx;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useForcedDarkTheme() {
  const { pushForcedDark } = useTheme();
  useLayoutEffect(() => {
    const release = pushForcedDark();
    return release;
  }, [pushForcedDark]);
}
