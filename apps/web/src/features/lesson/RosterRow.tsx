import type { GradeEntry, LessonDetailDto, RosterEntry } from '@ge/shared';
import { useState } from 'react';

import { AttendanceButtons, AttendanceChip, Badge, Button, GradeChip } from '../../design-system';
import type { AttendanceState } from '../../design-system';
import { IconPlus } from '../../design-system/icons';
import { uk } from '../../shared/i18n/uk';

import { isValidGrade, scaleRange } from './model';

const MAX: Record<LessonDetailDto['scale'], number> = {
  TWELVE: 12,
  FIVE: 5,
  HUNDRED: 100,
  PASS_FAIL: 1,
};

/** Вигляд відмітки в рядку: без відмітки «не відмічено»; авто-«н» окремо (ADR-032). */
export function rosterState(entry: Pick<RosterEntry, 'attendance' | 'auto'>): AttendanceState {
  if (entry.attendance === null) return 'unmarked';
  if (entry.auto && entry.attendance === 'ABSENT') return 'auto';
  return { PRESENT: 'present', ABSENT: 'absent', EXCUSED: 'excused', LATE: 'late' }[
    entry.attendance
  ] as AttendanceState;
}

/**
 * Рядок студента на парі: ім'я, відмітка Б/н/нп/з одним дотиком, оцінки чіпами (тап по чіпу змінює),
 * швидке поле оцінки (Enter або вихід із поля зберігає) і «+» для діалогу оцінки.
 */
export function RosterRow({
  index,
  entry,
  scale,
  disabled,
  onAttendance,
  onQuickGrade,
  onOpenGrade,
}: {
  index: number;
  entry: RosterEntry;
  scale: LessonDetailDto['scale'];
  disabled: boolean;
  onAttendance: (status: 'PRESENT' | 'ABSENT' | 'EXCUSED' | 'LATE') => void;
  onQuickGrade: (value: number) => void;
  onOpenGrade: (grade?: GradeEntry) => void;
}) {
  const state = rosterState(entry);
  const last = entry.grades.at(-1);
  const [text, setText] = useState('');
  const name = `${entry.lastName} ${entry.firstName}`;
  const { min, max } = scaleRange[scale];

  const commit = () => {
    const n = Number(text);
    setText('');
    if (text.trim() !== '' && isValidGrade(scale, n)) onQuickGrade(n);
  };

  return (
    <li className="flex flex-col gap-8 border-0 border-b border-solid border-border p-12 last:border-b-0">
      <div className="flex items-center gap-8">
        <span className="w-[24px] shrink-0 text-right text-body-sm text-ink-muted">{index}</span>
        <span className="min-w-0 flex-1 truncate text-body font-semibold">{name}</span>
        {state === 'unmarked' ? <Badge>не відмічено</Badge> : null}
        {state === 'auto' ? <AttendanceChip state="auto" /> : null}
        {entry.grades.map((g) => (
          <button
            key={g.id}
            type="button"
            disabled={disabled}
            aria-label={`Змінити оцінку ${String(g.value)}: ${name}`}
            onClick={() => {
              onOpenGrade(g);
            }}
            className="cursor-pointer rounded-sm border-0 bg-transparent p-0 focus-visible:outline-none focus-visible:shadow-focus"
          >
            <GradeChip value={g.value} max={MAX[scale]} />
          </button>
        ))}
      </div>
      <div className="flex items-center gap-8">
        <AttendanceButtons
          label={uk.lesson.attendanceToggleFor(name)}
          value={state}
          large
          className="flex-1"
          onSelect={(status) => {
            if (!disabled) onAttendance(status);
          }}
        />
        {scale !== 'PASS_FAIL' ? (
          <input
            inputMode="numeric"
            aria-label={uk.lesson.gradeInputFor(name)}
            placeholder={`${String(min)}–${String(max)}`}
            disabled={disabled}
            value={text}
            onChange={(e) => {
              setText(e.target.value.replace(/\D/g, '').slice(0, 3));
            }}
            onBlur={commit}
            onKeyDown={(e) => {
              if (e.key === 'Enter') commit();
            }}
            className="h-touch-min w-[72px] rounded-md border border-border-control bg-surface px-8 text-center font-sans text-mobile-grade text-ink placeholder:text-body-sm placeholder:text-ink-muted focus-visible:outline-none focus-visible:shadow-focus disabled:cursor-not-allowed"
          />
        ) : null}
        <Button
          iconOnly
          size="touch"
          icon={IconPlus}
          disabled={disabled}
          aria-label={uk.lesson.addGradeFor(name)}
          onClick={() => {
            onOpenGrade(last && scale === 'PASS_FAIL' ? last : undefined);
          }}
        />
      </div>
    </li>
  );
}
