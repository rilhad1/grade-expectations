// Генерує src/routeTree.gen.ts без Vite: потрібно для `tsc` на чистому checkout (CI), де плагін роутера ще не запускався.
// Налаштування мають збігатися з tanstackRouter(...) у vite.config.ts.
import { Generator, getConfig } from '@tanstack/router-generator';

const root = new URL('..', import.meta.url).pathname;
const config = getConfig({ target: 'react', autoCodeSplitting: true }, root);
await new Generator({ config, root }).run();
