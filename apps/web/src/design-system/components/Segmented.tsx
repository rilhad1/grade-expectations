import * as TabsPrimitive from '@radix-ui/react-tabs';
import * as ToggleGroup from '@radix-ui/react-toggle-group';
import type { ComponentProps } from 'react';

import { cx } from '../cx';

export interface SegmentOption<T extends string> {
  value: T;
  label: string;
}

interface SegmentedProps<T extends string> {
  value: T;
  onValueChange: (value: T) => void;
  options: SegmentOption<T>[];
  ariaLabel: string;
  touch?: boolean;
  className?: string;
}

const ROOT = 'inline-flex gap-2 rounded-pill bg-surface-sunken p-[3px]';
const ITEM =
  'inline-flex cursor-pointer items-center gap-4 whitespace-nowrap rounded-pill border-0 bg-transparent px-16 font-sans text-label text-ink-muted ' +
  'transition-colors duration-fast motion-reduce:transition-none hover:text-ink ' +
  'focus-visible:outline-none focus-visible:shadow-focus ' +
  'data-[state=on]:bg-surface data-[state=on]:text-accent-ink data-[state=on]:shadow-sm ' +
  'data-[state=active]:bg-surface data-[state=active]:text-accent-ink data-[state=active]:shadow-sm';

/** Сегмент-контрол: взаємовиключний вибір 2–5 варіантів («Усі | Лекції | Практичні»). */
export function SegmentedControl<T extends string>({
  value,
  onValueChange,
  options,
  ariaLabel,
  touch = false,
  className,
}: SegmentedProps<T>) {
  return (
    <ToggleGroup.Root
      type="single"
      value={value}
      aria-label={ariaLabel}
      onValueChange={(next) => {
        // Radix повертає '' при повторному кліку по вибраному: вибір не можна зняти
        const match = options.find((o) => o.value === next);
        if (match) onValueChange(match.value);
      }}
      className={cx(ROOT, className)}
    >
      {options.map((o) => (
        <ToggleGroup.Item
          key={o.value}
          value={o.value}
          className={cx(ITEM, touch ? 'min-h-touch-min' : 'min-h-control-dense')}
        >
          {o.label}
        </ToggleGroup.Item>
      ))}
    </ToggleGroup.Root>
  );
}

export const Tabs = TabsPrimitive.Root;
export const TabsContent = TabsPrimitive.Content;

/** Ряд вкладок з підкресленням для розділів одного екрана. */
export function TabsList({ className, ...rest }: ComponentProps<typeof TabsPrimitive.List>) {
  return (
    <TabsPrimitive.List className={cx('flex gap-4 border-b border-border', className)} {...rest} />
  );
}

export function TabsTrigger({ className, ...rest }: ComponentProps<typeof TabsPrimitive.Trigger>) {
  return (
    <TabsPrimitive.Trigger
      className={cx(
        'inline-flex min-h-control-default cursor-pointer items-center gap-4 whitespace-nowrap rounded-t-sm border-0 border-b-3 border-solid border-transparent bg-transparent px-12 font-sans text-body-sm font-semibold text-ink-muted',
        'hover:bg-accent-soft hover:text-ink focus-visible:outline-none focus-visible:shadow-focus',
        'data-[state=active]:border-accent data-[state=active]:text-accent-ink',
        className,
      )}
      {...rest}
    />
  );
}

export interface GroupOption {
  id: string;
  label: string;
  /** Кількість студентів у групі (показується бейджем). */
  count?: number;
}

/** Перемикач груп (КІт-31…34): одна група за раз, усі видно одразу. */
export function GroupSwitcher({
  groups,
  value,
  onValueChange,
  className,
}: {
  groups: GroupOption[];
  value: string;
  onValueChange: (id: string) => void;
  className?: string;
}) {
  return (
    <TabsPrimitive.Root value={value} onValueChange={onValueChange}>
      <TabsPrimitive.List aria-label="Група" className={cx(ROOT, className)}>
        {groups.map((g) => (
          <TabsPrimitive.Trigger
            key={g.id}
            value={g.id}
            className={cx(ITEM, 'min-h-control-dense px-12')}
          >
            {g.label}
            {g.count !== undefined ? (
              <span className="rounded-pill bg-surface-sunken px-6 text-caption font-semibold text-ink">
                {g.count}
              </span>
            ) : null}
          </TabsPrimitive.Trigger>
        ))}
      </TabsPrimitive.List>
    </TabsPrimitive.Root>
  );
}
