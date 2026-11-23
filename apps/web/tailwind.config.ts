import { readFileSync } from 'node:fs';

import type { Config } from 'tailwindcss';

type FontSize = [string, { lineHeight: string; fontWeight: string }];

interface Token {
  name: string;
  value: unknown;
}
interface Tokens {
  color: { tokens: Token[] };
  type: { groups: { styles: { name: string; fontWeight: number | string }[] }[] };
  spacing: { tokens: Token[] };
  radius: { tokens: Token[] };
  shadow: { tokens: Token[] };
  size: { tokens: Token[] };
  zindex: { tokens: Token[] };
  duration: { tokens: Token[] };
  easing: { tokens: Token[] };
}

// Джерело правди: src/design-system/tokens.json; значення йдуть через CSS-змінні (tokens.css),
// тому світла/темна тема перемикається без перегенерації класів.
const tokens = JSON.parse(
  readFileSync(new URL('./src/design-system/tokens.json', import.meta.url), 'utf8'),
) as Tokens;

const toMap = (list: Token[], strip = ''): Record<string, string> =>
  Object.fromEntries(list.map((t) => [t.name.replace(strip, ''), `var(--${t.name})`]));

const fontSize: Record<string, FontSize> = Object.fromEntries(
  tokens.type.groups.flatMap((g) =>
    g.styles.map((s): [string, FontSize] => [
      s.name,
      [
        `var(--text-${s.name}-size)`,
        { lineHeight: `var(--text-${s.name}-leading)`, fontWeight: String(s.fontWeight) },
      ],
    ]),
  ),
);

// Відступи названо за пікселями: p-8 це 8px, gap-12 це 12px (як space-8, space-12 у токенах).
const spacing = { 0: '0px', px: '1px', ...toMap(tokens.spacing.tokens, 'space-') };
const sizes = toMap(tokens.size.tokens);

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  darkMode: ['selector', ":root[data-color-scheme='dark']"],
  // Preflight вимкнено: поки на екранах живе MUI (CssBaseline), глобальний reset не конфліктує.
  corePlugins: { preflight: false },
  theme: {
    colors: { transparent: 'transparent', current: 'currentColor', ...toMap(tokens.color.tokens) },
    spacing,
    borderRadius: { none: '0px', ...toMap(tokens.radius.tokens, 'radius-'), full: '9999px' },
    boxShadow: { none: 'none', ...toMap(tokens.shadow.tokens, 'shadow-') },
    fontFamily: { sans: ['var(--font-sans)'] },
    fontSize,
    zIndex: toMap(tokens.zindex.tokens, 'z-'),
    transitionDuration: toMap(tokens.duration.tokens, 'dur-'),
    transitionTimingFunction: toMap(tokens.easing.tokens, 'ease-'),
    extend: {
      height: sizes,
      minHeight: sizes,
      width: sizes,
      minWidth: sizes,
      maxWidth: sizes,
      borderWidth: { DEFAULT: '1px', 0: '0px', 1.5: '1.5px', 2: '2px', 3: '3px' },
      keyframes: {
        'ds-spin': { to: { transform: 'rotate(360deg)' } },
        'ds-pulse': { '50%': { opacity: '0.5' } },
      },
      animation: {
        'ds-spin': 'ds-spin 900ms linear infinite',
        'ds-pulse': 'ds-pulse 1.4s var(--ease-in-out) infinite',
      },
    },
  },
} satisfies Config;
