import { useState } from 'react';
import './theme.css';

type Theme = 'light' | 'dark';
const storageKey = 'chess-trainer-theme';

function initialTheme(): Theme {
  try {
    const saved = localStorage.getItem(storageKey);
    if (saved === 'light' || saved === 'dark') return saved;
  } catch { /* Theme selection also works without browser storage. */ }
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

// Set the page palette before React renders the first screen.
document.documentElement.dataset.theme = initialTheme();

export function ThemeToggle() {
  const [theme, setTheme] = useState<Theme>(() => document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light');
  function toggle() {
    const next = theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    setTheme(next);
    try { localStorage.setItem(storageKey, next); } catch { /* Keep the session usable. */ }
  }
  return <button className="theme-toggle" onClick={toggle} aria-label="Dark Mode" aria-pressed={theme === 'dark'} title={theme === 'dark' ? 'Zum hellen Design wechseln' : 'Zum dunklen Design wechseln'}><span aria-hidden="true">{theme === 'dark' ? '☀' : '☾'}</span><span>{theme === 'dark' ? 'Hell' : 'Dunkel'}</span></button>;
}
