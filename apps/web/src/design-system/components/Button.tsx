import type { IconProps } from '@tabler/icons-react';
import type { ButtonHTMLAttributes, ComponentType, MouseEvent } from 'react';

import { cx } from '../cx';
import { IconLoader2 } from '../icons';

import { Icon } from './Icon';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
export type ButtonSize = 'dense' | 'default' | 'touch';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  /** dense 28 px (тулбар ноутбука), default 36 px, touch 48 px (телефон). */
  size?: ButtonSize;
  /** Іконка зліва від тексту; для іконкової кнопки передайте лише її й aria-label. */
  icon?: ComponentType<IconProps>;
  /** Лише іконка: квадратна кнопка, обов'язковий aria-label. */
  iconOnly?: boolean;
  /** Дія виконується: показує спіннер, клік ігнорується (кнопка лишається в фокусі). */
  loading?: boolean;
}

const VARIANT: Record<ButtonVariant, string> = {
  secondary:
    'border-border-control bg-surface text-ink hover:border-accent hover:bg-accent-soft active:bg-surface-sunken',
  primary:
    'border-accent bg-accent text-on-accent hover:border-accent-hover hover:bg-accent-hover active:bg-accent-hover',
  ghost: 'border-transparent bg-transparent text-accent-ink hover:bg-accent-soft',
  danger: 'border-danger-solid bg-danger-solid text-on-danger hover:border-danger-fg',
};

const SIZE: Record<ButtonSize, [string, string]> = {
  dense: ['min-h-control-dense px-12', 'h-control-dense w-control-dense px-0'],
  default: ['min-h-control-default px-16', 'h-control-default w-control-default px-0'],
  touch: ['min-h-control-touch px-20 text-mobile-body', 'h-control-touch w-control-touch px-0'],
};

/** Кнопка. Одна основна (`primary`) на екран; небезпечна лише в діалозі підтвердження. */
export function Button({
  variant = 'secondary',
  size = 'default',
  icon,
  iconOnly = false,
  loading = false,
  className,
  children,
  onClick,
  type = 'button',
  ...rest
}: ButtonProps) {
  const handleClick = (e: MouseEvent<HTMLButtonElement>) => {
    if (loading) return;
    onClick?.(e);
  };
  return (
    <button
      type={type}
      aria-busy={loading || undefined}
      onClick={handleClick}
      className={cx(
        'inline-flex cursor-pointer items-center justify-center gap-8 whitespace-nowrap rounded-pill border font-sans text-label',
        'transition-colors duration-fast ease-out motion-reduce:transition-none',
        'focus-visible:outline-none focus-visible:shadow-focus',
        'disabled:cursor-not-allowed disabled:border-border disabled:bg-surface-sunken disabled:text-ink-disabled',
        VARIANT[variant],
        SIZE[size][iconOnly ? 1 : 0],
        loading && 'cursor-progress',
        className,
      )}
      {...rest}
    >
      {loading ? (
        <Icon as={IconLoader2} className="animate-ds-spin motion-reduce:animate-none" />
      ) : icon ? (
        <Icon as={icon} />
      ) : null}
      {children}
    </button>
  );
}
