/**
 * Стирає навчальні дані (студенти, групи, розклад, заняття, відмітки, оцінки, атестації, журнал змін…)
 * і лишає доступ: Organization, User, Session, Account, Verification, Membership, BellTime.
 * Лише з окремим явним дозволом користувача: потрібні --confirm-wipe й ALLOW_REMOTE_DB=1 на віддаленій базі.
 * Перед запуском зробити prisma/backup-json.ts. Запуск: tsx --env-file=.env.neon prisma/wipe-academic.ts --confirm-wipe
 */
import { Prisma, PrismaClient } from '@prisma/client';

import { assertLocalDatabase } from './local-guard.js';

assertLocalDatabase('wipe-academic');
if (!process.argv.includes('--confirm-wipe')) throw new Error('Потрібен прапорець --confirm-wipe');

const KEEP = new Set([
  'Organization',
  'User',
  'Session',
  'Account',
  'Verification',
  'Membership',
  'BellTime',
]);
const prisma = new PrismaClient();
const tables = Prisma.dmmf.datamodel.models
  .map((m) => m.dbName ?? m.name)
  .filter((name) => !KEEP.has(name));

const count = async (name: string) =>
  Number((await prisma.$queryRawUnsafe<{ n: bigint }[]>(`SELECT count(*) n FROM "${name}"`))[0]?.n);

const before = Object.fromEntries(
  await Promise.all(tables.map(async (t): Promise<[string, number]> => [t, await count(t)])),
);
await prisma.$executeRawUnsafe(
  `TRUNCATE TABLE ${tables.map((t) => `"${t}"`).join(', ')} RESTART IDENTITY`,
);
const after = Object.fromEntries(
  await Promise.all(tables.map(async (t): Promise<[string, number]> => [t, await count(t)])),
);
console.log('до:', before);
console.log('після:', after);
await prisma.$disconnect();
