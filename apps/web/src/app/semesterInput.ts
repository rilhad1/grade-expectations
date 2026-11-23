import type { SemesterInput } from '@ge/domain';
import type { SemesterFullDto } from '@ge/shared';

/** Перетворює DTO семестру на вхід доменних функцій. */
export const toSemesterInput = (s: SemesterFullDto): SemesterInput => ({
  startDate: s.startDate,
  endDate: s.endDate,
  firstWeekParity: s.firstWeekParity,
  parityAfterBreak: s.parityAfterBreak,
  periods: s.periods.map((p) => ({ kind: p.kind, startDate: p.startDate, endDate: p.endDate })),
});
