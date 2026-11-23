import type { IconProps } from '@tabler/icons-react';
import type { ComponentType } from 'react';

import { cx } from '../cx';
import {
  IconAlertTriangle,
  IconCircleCheck,
  IconCloudOff,
  IconCloudUpload,
  IconRefresh,
} from '../icons';

import { Icon } from './Icon';

export type SyncState = 'synced' | 'syncing' | 'pending' | 'offline' | 'conflict';

const META: Record<SyncState, { icon: ComponentType<IconProps>; text: string; tone: string }> = {
  synced: { icon: IconCircleCheck, text: 'Синхронізовано', tone: 'bg-success-bg text-sync-synced' },
  syncing: { icon: IconRefresh, text: 'Синхронізуємо…', tone: 'bg-surface-sunken text-ink' },
  pending: {
    icon: IconCloudUpload,
    text: 'Очікує синхронізації',
    tone: 'bg-warning-bg text-sync-pending',
  },
  offline: {
    icon: IconCloudOff,
    text: 'Офлайн: збережено локально',
    tone: 'border border-border-control bg-surface-sunken text-ink',
  },
  conflict: { icon: IconAlertTriangle, text: 'Конфлікт', tone: 'bg-danger-bg text-sync-conflict' },
};

/** Текст стану: «Очікує синхронізації (3)», «Конфлікт (1)». */
export function syncLabel(state: SyncState, count?: number): string {
  const base = META[state].text;
  return count !== undefined && (state === 'pending' || state === 'conflict')
    ? `${base} (${String(count)})`
    : base;
}

/**
 * Індикатор синхронізації для верхньої панелі: завжди іконка й слово, без звуку й модальних вікон.
 * `count` це розмір черги (pending) або число конфліктів.
 */
export function SyncStatus({
  state,
  count,
  compact = false,
  className,
}: {
  state: SyncState;
  count?: number;
  /** Лише іконка (телефон): слово лишається в aria-label. */
  compact?: boolean;
  className?: string;
}) {
  const meta = META[state];
  const label = syncLabel(state, count);
  return (
    <span
      role="status"
      aria-label={compact ? label : undefined}
      className={cx(
        'inline-flex min-h-control-dense items-center gap-8 rounded-pill px-12 font-sans text-label',
        meta.tone,
        className,
      )}
    >
      <Icon
        as={meta.icon}
        size="sm"
        className={state === 'syncing' ? 'animate-ds-spin motion-reduce:animate-none' : undefined}
      />
      {compact ? (count !== undefined ? String(count) : null) : label}
    </span>
  );
}

/** Іконка-фільтр видимості з явним «вкл/викл» (стан не лише кольором). */
export function FilterToggle({
  icon,
  label,
  pressed,
  onPressedChange,
}: {
  icon: ComponentType<IconProps>;
  label: string;
  pressed: boolean;
  onPressedChange: (pressed: boolean) => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={() => {
        onPressedChange(!pressed);
      }}
      className={cx(
        'inline-flex min-h-control-dense cursor-pointer items-center gap-8 whitespace-nowrap rounded-pill border px-12 font-sans text-label',
        'focus-visible:outline-none focus-visible:shadow-focus',
        pressed
          ? 'border-accent bg-accent-soft text-accent-ink'
          : 'border-border-control bg-surface text-ink-muted hover:border-accent hover:text-ink',
      )}
    >
      <Icon as={icon} size="md" />
      {label}
      <span className="text-[11px] font-bold">{pressed ? 'вкл' : 'викл'}</span>
    </button>
  );
}
