import { describe, expect, it } from 'vitest';

import { hasEnded } from './autoAbsent.js';

const bells = new Map([
  [1, '09:20'],
  [2, '10:55'],
]);
const lesson = (date: string, pairNumber: number) => ({ date: new Date(date), pairNumber });

describe('hasEnded', () => {
  it('минулі дні закінчились завжди, майбутні ніколи', () => {
    const now = new Date('2026-10-12T07:30:00Z'); // 10:30 за Києвом
    expect(hasEnded(lesson('2026-10-11', 2), '2026-10-12', bells, now)).toBe(true);
    expect(hasEnded(lesson('2026-10-13', 1), '2026-10-12', bells, now)).toBe(false);
  });
  it('сьогодні: пара закінчилась, коли час за Києвом не менший за кінець пари', () => {
    expect(
      hasEnded(lesson('2026-10-12', 1), '2026-10-12', bells, new Date('2026-10-12T07:30:00Z')),
    ).toBe(true); // 10:30 > 09:20
    expect(
      hasEnded(lesson('2026-10-12', 2), '2026-10-12', bells, new Date('2026-10-12T07:30:00Z')),
    ).toBe(false); // 10:30 < 10:55
    expect(
      hasEnded(lesson('2026-10-12', 2), '2026-10-12', bells, new Date('2026-10-12T07:55:00Z')),
    ).toBe(true); // 10:55
  });
  it('без дзвінка для цієї пари сьогоднішня пара не вважається завершеною', () => {
    expect(
      hasEnded(lesson('2026-10-12', 7), '2026-10-12', bells, new Date('2026-10-12T20:00:00Z')),
    ).toBe(false);
  });
});
