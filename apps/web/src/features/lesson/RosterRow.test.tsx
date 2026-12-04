import type { RosterEntry } from '@ge/shared';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { RosterRow, rosterState } from './RosterRow';

const entry = (over: Partial<RosterEntry> = {}): RosterEntry => ({
  enrollmentId: 'e1',
  studentId: 's1',
  lastName: 'Бондар',
  firstName: 'Юрій',
  middleName: null,
  attendance: null,
  marked: false,
  auto: false,
  grades: [],
  ...over,
});

describe('rosterState', () => {
  it('без відмітки — «не відмічено», авто-«н» окремо, ручні статуси як є', () => {
    expect(rosterState(entry())).toBe('unmarked');
    expect(rosterState(entry({ attendance: 'ABSENT', auto: true, marked: true }))).toBe('auto');
    expect(rosterState(entry({ attendance: 'ABSENT', marked: true }))).toBe('absent');
    expect(rosterState(entry({ attendance: 'LATE', marked: true }))).toBe('late');
  });
});

describe('RosterRow', () => {
  const setup = (e: RosterEntry, scale: 'TWELVE' | 'HUNDRED' | 'PASS_FAIL' = 'TWELVE') => {
    const onAttendance = vi.fn();
    const onQuickGrade = vi.fn();
    const onOpenGrade = vi.fn();
    render(
      <ul>
        <RosterRow
          index={1}
          entry={e}
          scale={scale}
          disabled={false}
          onAttendance={onAttendance}
          onQuickGrade={onQuickGrade}
          onOpenGrade={onOpenGrade}
        />
      </ul>,
    );
    return { onAttendance, onQuickGrade, onOpenGrade };
  };

  it('невідмічений студент має бейдж, жодна кнопка відмітки не натиснута', () => {
    setup(entry());
    expect(screen.getByText('не відмічено')).toBeInTheDocument();
    for (const name of ['був', 'не був', 'не був за поважною причиною', 'запізнився'])
      expect(screen.getByRole('button', { name })).toHaveAttribute('aria-pressed', 'false');
  });

  it('тап по кнопці викликає відмітку; авто-«н» показується натиснутим «н»', async () => {
    const { onAttendance } = setup(entry({ attendance: 'ABSENT', auto: true, marked: true }));
    expect(screen.getByRole('button', { name: 'не був' })).toHaveAttribute('aria-pressed', 'true');
    await userEvent.click(screen.getByRole('button', { name: 'був' }));
    expect(onAttendance).toHaveBeenCalledWith('PRESENT');
  });

  it('швидка оцінка: Enter зберігає значення в межах шкали, поза шкалою ігнорується', async () => {
    const { onQuickGrade } = setup(entry({ attendance: 'PRESENT', marked: true }));
    const field = screen.getByLabelText(/Поле оцінки/);
    await userEvent.type(field, '13{Enter}');
    expect(onQuickGrade).not.toHaveBeenCalled();
    await userEvent.type(field, '9{Enter}');
    expect(onQuickGrade).toHaveBeenCalledWith(9);
  });

  it('для «зараховано» поля оцінки немає', () => {
    setup(entry(), 'PASS_FAIL');
    expect(screen.queryByLabelText(/Поле оцінки/)).toBeNull();
  });
});
