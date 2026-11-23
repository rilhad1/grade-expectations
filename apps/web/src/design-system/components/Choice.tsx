import * as CheckboxPrimitive from '@radix-ui/react-checkbox';
import * as SwitchPrimitive from '@radix-ui/react-switch';
import type { ComponentProps, ReactNode } from 'react';

import { cx } from '../cx';
import { IconCheck } from '../icons';

import { Icon } from './Icon';

type CheckboxProps = ComponentProps<typeof CheckboxPrimitive.Root> & { label: ReactNode };

/** Чекбокс (Radix): вибір кількох елементів. Клікабельний увесь рядок разом з підписом. */
export function Checkbox({ label, className, ...rest }: CheckboxProps) {
  return (
    <label
      className={cx(
        'inline-flex min-h-control-dense cursor-pointer items-center gap-8 font-sans text-body-sm text-ink',
        rest.disabled && 'cursor-not-allowed text-ink-disabled',
        className,
      )}
    >
      <CheckboxPrimitive.Root
        className={cx(
          'grid h-20 w-20 shrink-0 place-items-center rounded-sm border-1.5 border-border-control bg-surface text-on-accent',
          'hover:border-accent focus-visible:outline-none focus-visible:shadow-focus',
          'data-[state=checked]:border-accent data-[state=checked]:bg-accent',
          'disabled:border-border disabled:bg-surface-sunken',
        )}
        {...rest}
      >
        <CheckboxPrimitive.Indicator>
          <Icon as={IconCheck} size="sm" />
        </CheckboxPrimitive.Indicator>
      </CheckboxPrimitive.Root>
      {label}
    </label>
  );
}

type SwitchProps = ComponentProps<typeof SwitchPrimitive.Root> & { label: ReactNode };

/** Перемикач «вкл/викл» (Radix) з підписом: «Показати неактивних студентів». */
export function Switch({ label, className, ...rest }: SwitchProps) {
  return (
    <label
      className={cx(
        'inline-flex min-h-control-dense cursor-pointer items-center gap-8 font-sans text-body-sm text-ink',
        className,
      )}
    >
      <SwitchPrimitive.Root
        className={cx(
          'inline-flex h-24 w-40 shrink-0 items-center rounded-pill border-1.5 border-border-control bg-surface-sunken px-[3px]',
          'transition-colors duration-base motion-reduce:transition-none',
          'focus-visible:outline-none focus-visible:shadow-focus',
          'data-[state=checked]:border-accent data-[state=checked]:bg-accent',
        )}
        {...rest}
      >
        <SwitchPrimitive.Thumb
          className={cx(
            'block h-16 w-16 rounded-full bg-ink-muted transition-transform duration-base motion-reduce:transition-none',
            'data-[state=checked]:translate-x-16 data-[state=checked]:bg-on-accent',
          )}
        />
      </SwitchPrimitive.Root>
      {label}
    </label>
  );
}
