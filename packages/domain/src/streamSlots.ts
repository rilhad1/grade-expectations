import type { SlotParity } from '@ge/shared';

import type { ScheduleConflict } from './scheduleConflicts.js';
import type { LoadInput, ScheduleSlotInput } from './types.js';

export interface StreamSlotCheck {
  /** Блокують публікацію: групи потоку, у яких є слоти, мають різні слоти. */
  conflicts: ScheduleConflict[];
  /** Не блокують: група потоку ще без слотів, хоча інші групи потоку розставлені. */
  warnings: ScheduleConflict[];
}

const PARITY_TEXT: Record<SlotParity, string> = {
  EVERY: 'щотижня',
  TOP: 'верхній тиждень',
  BOTTOM: 'нижній тиждень',
};

/** Ключ часу слота: те, що має збігатися в усіх груп потоку (аудиторія не входить). */
const timeKey = (s: ScheduleSlotInput): string =>
  [s.weekday, s.pairNumber, s.parity, s.validFrom, s.validTo ?? ''].join('|');

const slotText = (s: ScheduleSlotInput): string =>
  `день ${String(s.weekday)}, пара ${String(s.pairNumber)}, ${PARITY_TEXT[s.parity]}, з ${s.validFrom}` +
  (s.validTo === null ? '' : ` до ${s.validTo}`);

const groupLabel = (l: LoadInput): string => l.groupName ?? l.groupId;

/**
 * Перевіряє, що слоти навантажень одного потоку (однаковий `streamId`) збігаються:
 * той самий день, пара, парність і період дії для кожної групи (ADR-029).
 * Потік розглядається цілим: одна розбіжність = один конфлікт на ключ часу.
 */
export function checkStreamSlots(
  slots: readonly ScheduleSlotInput[],
  loads: readonly LoadInput[],
): StreamSlotCheck {
  const streams = new Map<string, LoadInput[]>();
  for (const l of loads) {
    if (l.streamId == null) continue;
    streams.set(l.streamId, [...(streams.get(l.streamId) ?? []), l]);
  }

  const result: StreamSlotCheck = { conflicts: [], warnings: [] };
  for (const members of streams.values()) {
    if (members.length < 2) continue;
    const own = members.map((load) => ({ load, slots: slots.filter((s) => s.loadId === load.id) }));
    const placed = own.filter((o) => o.slots.length > 0);
    if (placed.length === 0) continue;

    for (const { load: l, slots: mine } of own) {
      if (mine.length > 0) continue;
      result.warnings.push({
        type: 'STREAM_SLOT_MISSING',
        slotIds: [],
        loadIds: [l.id],
        message: `Потік: у групи ${groupLabel(l)} немає слотів, хоча інші групи потоку розставлені`,
      });
    }

    // Ключ часу → скільки слотів із ним у кожного розставленого навантаження
    const byKey = new Map<
      string,
      { sample: ScheduleSlotInput; slotIds: string[]; count: Map<string, number> }
    >();
    for (const { load: l, slots: mine } of placed) {
      for (const s of mine) {
        const key = timeKey(s);
        const entry = byKey.get(key) ?? {
          sample: s,
          slotIds: [],
          count: new Map<string, number>(),
        };
        entry.slotIds.push(s.id);
        entry.count.set(l.id, (entry.count.get(l.id) ?? 0) + 1);
        byKey.set(key, entry);
      }
    }
    for (const { sample, slotIds, count } of byKey.values()) {
      const most = Math.max(...count.values());
      const short = placed.map((o) => o.load).filter((l) => (count.get(l.id) ?? 0) < most);
      if (short.length === 0) continue;
      result.conflicts.push({
        type: 'STREAM_SLOT_MISMATCH',
        slotIds,
        loadIds: short.map((l) => l.id),
        message: `Слоти потоку не збігаються: ${slotText(sample)} немає в групах: ${short.map(groupLabel).join(', ')}`,
      });
    }
  }
  return result;
}
