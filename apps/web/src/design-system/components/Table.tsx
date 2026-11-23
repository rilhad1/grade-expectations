import type { HTMLAttributes, TdHTMLAttributes, ThHTMLAttributes } from 'react';

import { cx } from '../cx';

/** Контейнер таблиці: рамка, прокрутка всередині (шапка й перша колонка липкі). */
export function TableWrap({ className, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cx(
        'max-w-full overflow-auto rounded-lg border border-border bg-surface',
        className,
      )}
      {...rest}
    />
  );
}

/** Щільна таблиця журналу. `dense` 32 px, інакше 40 px; парні рядки ледь підсвічені. */
export function Table({
  dense = false,
  className,
  ...rest
}: HTMLAttributes<HTMLTableElement> & { dense?: boolean }) {
  return (
    <table
      className={cx(
        'w-max min-w-full border-separate border-spacing-0 font-sans text-table tabular-nums text-ink',
        dense
          ? '[&_td]:h-row-dense [&_th]:h-row-dense'
          : '[&_td]:h-row-default [&_th]:h-row-default',
        '[&_tbody_tr:nth-child(even)_td]:bg-surface-zebra [&_tbody_tr:hover_td]:bg-accent-soft',
        className,
      )}
      {...rest}
    />
  );
}

interface CellOptions {
  /** Липка перша колонка (ім'я студента). */
  sticky?: boolean | undefined;
  /** Товста межа праворуч між блоками (дати | роботи). */
  groupEnd?: boolean | undefined;
  /** Сьогоднішня колонка: лінія accent зверху. */
  today?: boolean | undefined;
}

const cell = ({ sticky, groupEnd, today }: CellOptions) =>
  cx(
    'border-b border-r border-border px-8',
    sticky ? 'sticky left-0 z-[11] min-w-[220px] text-left' : 'text-center',
    groupEnd && '!border-r-2 !border-r-border-control',
    today && 'border-t-3 border-t-accent',
  );

export function Th({
  sticky,
  groupEnd,
  today,
  className,
  ...rest
}: ThHTMLAttributes<HTMLTableCellElement> & CellOptions) {
  return (
    <th
      className={cx(
        cell({ sticky, groupEnd, today }),
        'sticky top-0 z-sticky bg-surface-sunken text-table-head text-ink-muted shadow-sm',
        sticky && '!z-[12]',
        className,
      )}
      {...rest}
    />
  );
}

export function Td({
  sticky,
  groupEnd,
  today,
  className,
  ...rest
}: TdHTMLAttributes<HTMLTableCellElement> & CellOptions) {
  return (
    <td
      className={cx(
        cell({ sticky, groupEnd, today }),
        'bg-surface',
        sticky && 'whitespace-nowrap',
        className,
      )}
      {...rest}
    />
  );
}
