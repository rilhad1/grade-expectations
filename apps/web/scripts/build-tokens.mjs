// Генерує src/design-system/tokens.css зі спільного джерела tokens.json.
// Запуск: pnpm --filter @ge/web tokens
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'design-system');
const tokens = JSON.parse(readFileSync(join(dir, 'tokens.json'), 'utf8'));

const ref = (v) => (v.startsWith('{') ? `var(--${v.slice(1, -1)})` : v);
const themed = (family, theme) =>
  family.tokens.map((t) => {
    const raw = typeof t.value === 'string' ? t.value : (t.value[theme] ?? t.value.light);
    return `  --${t.name}: ${ref(raw)};`;
  });

const [light, dark] = tokens.color.themes.map((t) => t.id);
const flat = ['spacing', 'radius', 'size', 'zindex', 'duration', 'easing'].flatMap((f) =>
  tokens[f].tokens.map((t) => `  --${t.name}: ${t.value};`),
);
const text = tokens.type.groups.flatMap((g) =>
  g.styles.flatMap((s) => [
    `  --text-${s.name}-size: ${s.fontSize};`,
    `  --text-${s.name}-leading: ${s.lineHeight};`,
  ]),
);

const css = [
  '/* Згенеровано з tokens.json (pnpm --filter @ge/web tokens). Не редагувати вручну. */',
  ':root {',
  '  color-scheme: light;',
  ...themed(tokens.color, light),
  ...themed(tokens.shadow, light),
  ...flat,
  ...text,
  `  --font-sans: ${tokens.type.families.sans};`,
  '}',
  '',
  '/* Темна тема: атрибут ставить скрипт в index.html (той самий, що й для MUI) */',
  `:root[data-color-scheme='dark'] {`,
  '  color-scheme: dark;',
  ...themed(tokens.color, dark),
  ...themed(tokens.shadow, dark),
  '}',
  '',
].join('\n');

writeFileSync(join(dir, 'tokens.css'), css);
console.log(`tokens.css: ${tokens.color.tokens.length} кольорів, ${flat.length} значень`);
