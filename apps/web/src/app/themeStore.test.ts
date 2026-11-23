import { beforeEach, describe, expect, it } from 'vitest';

import { THEME_KEY, readStoredMode, resolveScheme, useThemeStore } from './themeStore';

describe('themeStore', () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.removeAttribute('data-color-scheme');
  });

  it('режим «Авто» береться з системи, явний режим ні', () => {
    expect(resolveScheme('system', true)).toBe('dark');
    expect(resolveScheme('system', false)).toBe('light');
    expect(resolveScheme('light', true)).toBe('light');
    expect(resolveScheme('dark', false)).toBe('dark');
  });

  it('зберігає вибір і ставить атрибут data-color-scheme', () => {
    useThemeStore.getState().setMode('dark');
    expect(localStorage.getItem(THEME_KEY)).toBe('dark');
    expect(document.documentElement.getAttribute('data-color-scheme')).toBe('dark');
    expect(readStoredMode()).toBe('dark');
  });

  it('некоректне збережене значення дає «Авто»', () => {
    localStorage.setItem(THEME_KEY, 'neon');
    expect(readStoredMode()).toBe('system');
  });
});
