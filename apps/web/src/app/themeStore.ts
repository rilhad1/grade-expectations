import { create } from 'zustand';

export type ThemeMode = 'light' | 'dark' | 'system';

/** Ключ у localStorage; його ж читає скрипт у index.html, щоб тема була до першого малювання. */
export const THEME_KEY = 'ge-theme';

const isMode = (v: unknown): v is ThemeMode => v === 'light' || v === 'dark' || v === 'system';

export function readStoredMode(): ThemeMode {
  try {
    const raw = localStorage.getItem(THEME_KEY);
    return isMode(raw) ? raw : 'system';
  } catch {
    return 'system';
  }
}

/** Темна чи світла схема для режиму (система = за prefers-color-scheme). */
export const resolveScheme = (mode: ThemeMode, systemDark: boolean): 'light' | 'dark' =>
  mode === 'system' ? (systemDark ? 'dark' : 'light') : mode;

export function applyMode(mode: ThemeMode): void {
  const dark =
    typeof matchMedia === 'function' && matchMedia('(prefers-color-scheme: dark)').matches;
  document.documentElement.setAttribute('data-color-scheme', resolveScheme(mode, dark));
}

interface ThemeState {
  mode: ThemeMode;
  setMode: (mode: ThemeMode) => void;
}

export const useThemeStore = create<ThemeState>((set) => ({
  mode: readStoredMode(),
  setMode: (mode) => {
    try {
      localStorage.setItem(THEME_KEY, mode);
    } catch {
      // приватний режим без сховища: тема діє до закриття вкладки
    }
    applyMode(mode);
    set({ mode });
  },
}));

/** Слідкує за системною темою, поки обрано «Авто». Повертає функцію відписки. */
export function watchSystemTheme(): () => void {
  if (typeof matchMedia !== 'function') return () => undefined;
  const query = matchMedia('(prefers-color-scheme: dark)');
  const onChange = () => {
    if (useThemeStore.getState().mode === 'system') applyMode('system');
  };
  query.addEventListener('change', onChange);
  return () => {
    query.removeEventListener('change', onChange);
  };
}
