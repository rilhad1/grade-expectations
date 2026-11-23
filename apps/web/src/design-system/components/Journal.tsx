import type { HTMLAttributes, ReactNode } from 'react';

import { ATTENDANCE_META, gradeLevel } from '../attendance';
import type { AttendanceState, GradeLevel } from '../attendance';
import { cx } from '../cx';
import { IconClock } from '../icons';

const CHIP: Record<Exclude<AttendanceState, 'unmarked' | 'auto'>, string> = {
  present: 'bg-att-present-bg text-att-present-fg',
  absent: 'bg-att-absent-bg text-att-absent-fg',
  excused: 'bg-att-excused-bg text-att-excused-fg',
  late: 'bg-att-late-bg text-att-late-fg',
};

/**
 * Чип відвідуваності. Стан передається літерою (Б, н, нп, з), а не кольором:
 * «не відмічено» це порожнє пунктирне коло, автоматичне «н» має годинник і пунктирну межу.
 */
export function AttendanceChip({
  state,
  large = false,
  className,
}: {
  state: AttendanceState;
  /** Велика ціль для телефона (44 px). */
  large?: boolean;
  className?: string;
}) {
  const meta = ATTENDANCE_META[state];
  const size = large
    ? 'h-control-touch min-w-touch-min px-12 text-mobile-body'
    : 'h-24 min-w-[30px] px-8 text-label';
  if (state === 'unmarked') {
    return (
      <span
        role="img"
        aria-label={meta.name}
        className={cx(
          'inline-block h-24 w-24 rounded-full border-1.5 border-dashed border-att-unmarked-fg',
          className,
        )}
      />
    );
  }
  return (
    <span
      role="img"
      aria-label={meta.name}
      className={cx(
        'inline-flex items-center justify-center gap-2 rounded-pill border-1.5 font-sans font-bold',
        size,
        state === 'auto'
          ? 'border-dashed border-att-absent-fg bg-att-absent-bg text-att-absent-fg'
          : cx('border-transparent', CHIP[state]),
        className,
      )}
    >
      {state === 'auto' ? <IconClock size={12} stroke={2.25} aria-hidden /> : null}
      {meta.letter}
    </span>
  );
}

const GRADE: Record<GradeLevel, string> = {
  low: 'bg-grade-low-bg text-grade-low-fg',
  mid: 'bg-grade-mid-bg text-grade-mid-fg',
  high: 'bg-grade-high-bg text-grade-high-fg',
};

/** Число оцінки; рівень (низька/середня/висока) рахується від максимуму шкали групи. */
export function GradeChip({
  value,
  max = 100,
  className,
}: {
  value: number;
  /** Максимум шкали групи: 12 для 1–2 курсів, 100 для 3–4. */
  max?: number;
  className?: string;
}) {
  return (
    <span
      className={cx(
        'inline-flex h-24 min-w-[36px] items-center justify-center rounded-sm px-8 font-sans text-grade tabular-nums',
        GRADE[gradeLevel(value, max)],
        className,
      )}
    >
      {value}
    </span>
  );
}

export interface JournalCellProps extends HTMLAttributes<HTMLDivElement> {
  /** У виділеному діапазоні. */
  selected?: boolean;
  /** Активна клітинка (курсор). */
  active?: boolean;
  /** Редагується: усередині поле вводу. */
  editing?: boolean;
  error?: boolean;
  /** Зміна ще не на сервері / конфлікт із новішою зміною з іншого пристрою. */
  sync?: 'pending' | 'conflict';
  /** Неможливо: оцінку не можна поставити без відмітки «був». */
  blocked?: boolean;
  /** Пропозиція модуля, ще не підтверджена. */
  proposal?: boolean;
  /** Колонка роботи, а не дати (ширша). */
  wide?: boolean;
  children?: ReactNode;
}

/**
 * Клітинка журналу. Кожен стан має і форму, не лише колір: контур (активна, редагується, помилка, конфлікт),
 * кутовий трикутник (очікує синхронізації / конфлікт), штриховка (неможливо), пунктир (пропозиція).
 */
export function JournalCell({
  selected = false,
  active = false,
  editing = false,
  error = false,
  sync,
  blocked = false,
  proposal = false,
  wide = false,
  className,
  children,
  ...rest
}: JournalCellProps) {
  const ring = error
    ? 'bg-danger-bg text-danger-fg shadow-[inset_0_0_0_2px_var(--danger-fg)]'
    : editing
      ? 'bg-surface shadow-[inset_0_0_0_2px_var(--focus)]'
      : sync === 'conflict'
        ? 'shadow-[inset_0_0_0_2px_var(--sync-conflict)]'
        : active
          ? 'shadow-[inset_0_0_0_2px_var(--accent)]'
          : '';
  return (
    <div
      role="gridcell"
      aria-selected={selected || undefined}
      aria-invalid={error || undefined}
      aria-disabled={blocked || undefined}
      className={cx(
        'relative inline-grid h-row-default place-items-center border border-border font-sans text-table tabular-nums text-ink',
        wide ? 'w-cell-w-work' : 'w-cell-w',
        blocked
          ? 'cursor-not-allowed bg-[repeating-linear-gradient(135deg,var(--surface-sunken)_0_4px,var(--surface)_4px_8px)] text-ink-disabled'
          : proposal
            ? 'border-dashed border-warning-fg bg-warning-bg font-bold text-warning-fg'
            : selected
              ? 'bg-accent-soft'
              : 'bg-surface hover:bg-accent-soft',
        ring,
        className,
      )}
      {...rest}
    >
      {children}
      {sync ? (
        <span
          aria-hidden
          className={cx(
            'absolute right-0 top-0 [clip-path:polygon(0_0,100%_0,100%_100%)]',
            sync === 'conflict'
              ? 'h-12 w-12 bg-sync-conflict'
              : 'h-[10px] w-[10px] bg-sync-pending',
          )}
        />
      ) : null}
    </div>
  );
}
