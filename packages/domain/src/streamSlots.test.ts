import { describe, expect, it } from 'vitest';

import { checkStreamSlots } from './streamSlots.js';
import type { LoadInput, ScheduleSlotInput } from './types.js';

const load = (id: string, o: Partial<LoadInput> = {}, named = true): LoadInput => ({
  id,
  groupId: `g-${id}`,
  ...(named ? { groupName: `КІт-${id}` } : {}),
  subgroupId: null,
  teacherId: 't1',
  kind: 'LECTURE',
  plannedHours: 32,
  controlForm: 'CREDIT',
  streamId: 'st1',
  ...o,
});

const slot = (
  id: string,
  loadId: string,
  o: Partial<ScheduleSlotInput> = {},
): ScheduleSlotInput => ({
  id,
  loadId,
  weekday: 1,
  pairNumber: 2,
  parity: 'EVERY',
  roomId: null,
  validFrom: '2026-09-01',
  validTo: null,
  ...o,
});

describe('checkStreamSlots', () => {
  it('однакові слоти потоку: ні конфліктів, ні попереджень (аудиторія не важить)', () => {
    const r = checkStreamSlots(
      [
        slot('s1', '31', { roomId: 'r1' }),
        slot('s2', '32', { roomId: 'r2' }),
        slot('s3', '31', { weekday: 3, parity: 'TOP', validTo: '2026-12-01' }),
        slot('s4', '32', { weekday: 3, parity: 'TOP', validTo: '2026-12-01' }),
      ],
      [load('31'), load('32')],
    );
    expect(r).toEqual({ conflicts: [], warnings: [] });
  });

  it('навантаження без потоку й потік з однієї групи не перевіряються', () => {
    const r = checkStreamSlots(
      [slot('s1', 'a'), slot('s2', 'b', { pairNumber: 5 }), slot('s3', 'c')],
      [
        load('a', { streamId: null }),
        load('b', { streamId: null, groupId: 'g-x' }),
        load('c', { streamId: 'solo' }),
      ],
    );
    expect(r).toEqual({ conflicts: [], warnings: [] });
  });

  it('потік без жодного слота: нічого не повідомляє', () => {
    expect(checkStreamSlots([], [load('31'), load('32')])).toEqual({
      conflicts: [],
      warnings: [],
    });
  });

  it('різна пара в групах потоку: STREAM_SLOT_MISMATCH на кожен ключ часу', () => {
    const r = checkStreamSlots(
      [slot('s1', '31'), slot('s2', '32', { pairNumber: 3 })],
      [load('31'), load('32')],
    );
    expect(r.warnings).toEqual([]);
    expect(r.conflicts).toEqual([
      {
        type: 'STREAM_SLOT_MISMATCH',
        slotIds: ['s1'],
        loadIds: ['32'],
        message:
          'Слоти потоку не збігаються: день 1, пара 2, щотижня, з 2026-09-01 немає в групах: КІт-32',
      },
      {
        type: 'STREAM_SLOT_MISMATCH',
        slotIds: ['s2'],
        loadIds: ['31'],
        message:
          'Слоти потоку не збігаються: день 1, пара 3, щотижня, з 2026-09-01 немає в групах: КІт-31',
      },
    ]);
  });

  it('різні парність, validFrom чи validTo теж розбіжність', () => {
    const r = checkStreamSlots(
      [
        slot('s1', '31', { parity: 'BOTTOM', validTo: '2026-11-01' }),
        slot('s2', '32', { parity: 'BOTTOM', validFrom: '2026-09-08', validTo: '2026-11-01' }),
      ],
      [load('31'), load('32')],
    );
    expect(r.conflicts.map((c) => c.message)).toEqual([
      'Слоти потоку не збігаються: день 1, пара 2, нижній тиждень, з 2026-09-01 до 2026-11-01 немає в групах: КІт-32',
      'Слоти потоку не збігаються: день 1, пара 2, нижній тиждень, з 2026-09-08 до 2026-11-01 немає в групах: КІт-31',
    ]);
  });

  it('дубль слота в одній групі: інші групи потоку мають «менше»', () => {
    const r = checkStreamSlots(
      [slot('s1', '31'), slot('s2', '31'), slot('s3', '32')],
      [load('31'), load('32', {}, false)],
    );
    expect(r.conflicts).toHaveLength(1);
    expect(r.conflicts[0]?.slotIds).toEqual(['s1', 's2', 's3']);
    expect(r.conflicts[0]?.loadIds).toEqual(['32']);
    // Без назви групи повідомлення бере її id
    expect(r.conflicts[0]?.message).toContain('немає в групах: g-32');
  });

  it('група потоку без слотів: лише попередження STREAM_SLOT_MISSING', () => {
    const r = checkStreamSlots(
      [slot('s1', '31'), slot('s2', '32')],
      [load('31'), load('32'), load('33')],
    );
    expect(r.conflicts).toEqual([]);
    expect(r.warnings).toEqual([
      {
        type: 'STREAM_SLOT_MISSING',
        slotIds: [],
        loadIds: ['33'],
        message: 'Потік: у групи КІт-33 немає слотів, хоча інші групи потоку розставлені',
      },
    ]);
  });

  it('кілька потоків перевіряються окремо', () => {
    const r = checkStreamSlots(
      [slot('s1', 'a'), slot('s2', 'b'), slot('s3', 'c', { weekday: 2 }), slot('s4', 'd')],
      [load('a'), load('b'), load('c', { streamId: 'st2' }), load('d', { streamId: 'st2' })],
    );
    expect(r.conflicts.map((c) => c.loadIds)).toEqual([['d'], ['c']]);
  });
});
