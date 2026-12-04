import * as ProgressPrimitive from '@radix-ui/react-progress';
import type { IconProps } from '@tabler/icons-react';
import type { ComponentType, HTMLAttributes, ReactNode } from 'react';

import { cx } from '../cx';
import { IconAlertCircle } from '../icons';

import { Icon } from './Icon';

export type Tone = 'neutral' | 'success' | 'warning' | 'danger' | 'info';

const BADGE: Record<Tone, string> = {
  neutral: 'bg-surface-sunken text-ink',
  success: 'bg-success-bg text-success-fg',
  warning: 'bg-warning-bg text-warning-fg',
  danger: 'bg-danger-bg text-danger-fg',
  info: 'bg-info-bg text-info-fg',
};

/** Бейдж стану. Колір не єдиний носій: завжди слово, для станів ще й іконка. */
export function Badge({
  tone = 'neutral',
  icon,
  children,
  className,
}: {
  tone?: Tone;
  icon?: ComponentType<IconProps>;
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cx(
        'inline-flex h-[22px] items-center gap-4 rounded-pill px-8 font-sans text-caption font-semibold',
        BADGE[tone],
        className,
      )}
    >
      {icon ? <Icon as={icon} size="sm" className="!h-[14px] !w-[14px]" /> : null}
      {children}
    </span>
  );
}

/** Картка: рамка, без тіні. `selected` додає м'яку заливку й подвійну межу. */
export function Card({
  selected = false,
  className,
  ...rest
}: HTMLAttributes<HTMLDivElement> & { selected?: boolean }) {
  return (
    <div
      className={cx(
        'rounded-lg border bg-surface font-sans text-body text-ink',
        // Власний відступ у className замінює типовий (клас не змагається з p-16)
        !/(^|\s)!?p-/.test(className ?? '') && 'p-16',
        selected
          ? 'border-accent bg-accent-soft shadow-[inset_0_0_0_1px_var(--accent)]'
          : 'border-border',
        className,
      )}
      {...rest}
    />
  );
}

/** Смуга прогресу (Radix); завжди показуйте поруч число. */
export function Progress({ value, label }: { value: number; label: string }) {
  const v = Math.min(100, Math.max(0, value));
  return (
    <ProgressPrimitive.Root
      value={v}
      aria-label={label}
      className="h-8 overflow-hidden rounded-pill bg-surface-sunken"
    >
      <ProgressPrimitive.Indicator
        className="h-full rounded-pill bg-accent"
        style={{ width: `${String(v)}%` }}
      />
    </ProgressPrimitive.Root>
  );
}

/** Скелетон у формі майбутнього елемента; за prefers-reduced-motion статичний. */
export function Skeleton({ className }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={cx(
        'block h-16 animate-ds-pulse rounded-sm bg-surface-sunken motion-reduce:animate-none',
        className,
      )}
    />
  );
}

/** Порожній або помилковий стан: заголовок називає місце, текст пояснює, дія це дієслово. */
export function EmptyState({
  icon = IconAlertCircle,
  title,
  description,
  action,
  tone = 'default',
}: {
  icon?: ComponentType<IconProps>;
  title: string;
  description?: string;
  action?: ReactNode;
  tone?: 'default' | 'error';
}) {
  return (
    <div
      role={tone === 'error' ? 'alert' : undefined}
      className={cx(
        'flex flex-col items-center gap-8 rounded-lg border bg-surface px-24 py-40 text-center font-sans text-ink',
        tone === 'error' ? 'border-danger-fg' : 'border-dashed border-border-control',
      )}
    >
      <Icon as={icon} size="lg" />
      <h3 className="m-0 text-heading">{title}</h3>
      {description ? (
        <p className="m-0 max-w-[44ch] text-body text-ink-muted">{description}</p>
      ) : null}
      {action}
    </div>
  );
}

export function Kbd({ children }: { children: ReactNode }) {
  return (
    <kbd className="inline-block min-w-[22px] rounded-sm border border-b-2 border-border-control bg-surface px-6 text-center font-sans text-caption font-semibold text-ink">
      {children}
    </kbd>
  );
}
