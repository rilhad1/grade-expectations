import type { GradebookCell } from '@ge/shared';
import { describe, expect, it } from 'vitest';

import {
  attendanceState,
  inRect,
  lessonCellsInRect,
  needsPresenceConfirm,
  selectionRect,
  shortDate,
  startColumn,
  visibleLessons,
} from './view';
import type { LessonCol } from './view';

const lesson = (id: string, date: string, kind: LessonCol['kind'], status: LessonCol['status']) =>
  ({ id, date, kind, status, pairNumber: 1, topic: null }) satisfies LessonCol;

const cell = (attendance: GradebookCell['attendance']): GradebookCell => ({
  attendance,
  grades: [],
});

describe('attendanceState', () => {
  it('явна відмітка має пріоритет', () => {
    expect(attendanceState(cell('ABSENT'), { status: 'HELD' })).toBe('absent');
    expect(attendanceState(cell('EXCUSED'), { status: 'HELD' })).toBe('excused');
    expect(attendanceState(cell('LATE'), { status: 'HELD' })).toBe('late');
  });
  it('без запису: проведене = присутній, заплановане = не відмічено', () => {
    expect(attendanceState(undefined, { status: 'HELD' })).toBe('present');
    expect(attendanceState(cell(null), { status: 'SUBSTITUTED' })).toBe('present');
    expect(attendanceState(cell(null), { status: 'PLANNED' })).toBe('unmarked');
  });
});

describe('needsPresenceConfirm', () => {
  it('питає, коли студент не відмічений, «н» або «нп»', () => {
    expect(needsPresenceConfirm(undefined, { status: 'PLANNED' })).toBe(true);
    expect(needsPresenceConfirm(cell('ABSENT'), { status: 'HELD' })).toBe(true);
    expect(needsPresenceConfirm(cell('EXCUSED'), { status: 'HELD' })).toBe(true);
  });
  it('не питає для присутнього, запізненого й проведеного без запису', () => {
    expect(needsPresenceConfirm(cell('PRESENT'), { status: 'HELD' })).toBe(false);
    expect(needsPresenceConfirm(cell('LATE'), { status: 'HELD' })).toBe(false);
    expect(needsPresenceConfirm(undefined, { status: 'HELD' })).toBe(false);
  });
});

describe('visibleLessons', () => {
  const lessons = [
    lesson('a', '2026-10-05', 'LECTURE', 'HELD'),
    lesson('b', '2026-10-12', 'PRACTICE', 'PLANNED'),
    lesson('c', '2026-10-19', 'PRACTICE', 'PLANNED'),
  ];
  it('ховає майбутні за замовчуванням, але лишає сьогоднішнє', () => {
    const ids = visibleLessons(lessons, { kind: 'ALL', showFuture: false, today: '2026-10-12' });
    expect(ids.map((l) => l.id)).toEqual(['a', 'b']);
  });
  it('показує все з увімкненим фільтром «майбутні»', () => {
    expect(
      visibleLessons(lessons, { kind: 'ALL', showFuture: true, today: '2026-10-12' }),
    ).toHaveLength(3);
  });
  it('фільтрує за видом', () => {
    const r = visibleLessons(lessons, { kind: 'PRACTICE', showFuture: true, today: '2026-10-12' });
    expect(r.map((l) => l.id)).toEqual(['b', 'c']);
  });
  it('якщо проведених ще немає, майбутні не ховає (інакше сітка порожня)', () => {
    const future = [lesson('x', '2026-11-01', 'LECTURE', 'PLANNED')];
    expect(
      visibleLessons(future, { kind: 'ALL', showFuture: false, today: '2026-10-12' }),
    ).toHaveLength(1);
  });
});

describe('startColumn', () => {
  it('вибирає найближче заняття до сьогодні або останнє', () => {
    const lessons = [
      lesson('a', '2026-10-05', 'LECTURE', 'HELD'),
      lesson('b', '2026-10-12', 'PRACTICE', 'PLANNED'),
    ];
    expect(startColumn(lessons, '2026-10-12')).toBe(1);
    expect(startColumn(lessons, '2026-12-01')).toBe(1);
    expect(startColumn([], '2026-10-12')).toBe(0);
  });
});

describe('діапазон виділення', () => {
  it('нормалізує прямокутник незалежно від напрямку', () => {
    const rect = selectionRect({ row: 1, col: 4, anchor: { row: 3, col: 2 } });
    expect(rect).toEqual({ r0: 1, r1: 3, c0: 2, c1: 4 });
    expect(inRect(rect, 2, 3)).toBe(true);
    expect(inRect(rect, 0, 3)).toBe(false);
  });
  it('без якоря виділена одна клітинка', () => {
    expect(selectionRect({ row: 2, col: 1 })).toEqual({ r0: 2, r1: 2, c0: 1, c1: 1 });
  });
  it('масова відмітка діє лише на колонки занять', () => {
    const cells = lessonCellsInRect({ r0: 0, r1: 1, c0: 1, c1: 4 }, 3);
    expect(cells).toEqual([
      { row: 0, col: 1 },
      { row: 0, col: 2 },
      { row: 1, col: 1 },
      { row: 1, col: 2 },
    ]);
  });
});

describe('shortDate', () => {
  it('форматує ДД.ММ', () => {
    expect(shortDate('2026-10-05')).toBe('05.10');
  });
});
