/**
 * Резервний експорт усіх таблиць у JSON (pg_dump v16 несумісний з Neon, Postgres 18).
 * Запуск: pnpm exec tsx --env-file=.env.neon prisma/backup-json.ts <каталог>  (лише читання).
 * Файл містить персональні дані: зберігати в data/ (gitignored).
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { Prisma, PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();
const dir = process.argv[2];
if (!dir) throw new Error('Вкажіть каталог для резервної копії');
mkdirSync(dir, { recursive: true });

// Сирий SELECT *: копія не залежить від того, чи накочено останню міграцію на базі
const dump: Record<string, unknown[]> = {};
for (const { name, dbName } of Prisma.dmmf.datamodel.models) {
  dump[name] = await prisma.$queryRawUnsafe<unknown[]>(`SELECT * FROM "${dbName ?? name}"`);
}
const file = join(dir, `backup-neon-${new Date().toISOString().replace(/[:.]/g, '-')}.json`);
writeFileSync(
  file,
  JSON.stringify(dump, (_k, v: unknown) => (typeof v === 'bigint' ? v.toString() : v)),
);
console.log(file);
console.log(Object.fromEntries(Object.entries(dump).map(([k, v]) => [k, v.length])));
await prisma.$disconnect();
