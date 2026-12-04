import * as DialogPrimitive from '@radix-ui/react-dialog';
import * as DropdownPrimitive from '@radix-ui/react-dropdown-menu';
import * as ToastPrimitive from '@radix-ui/react-toast';
import * as TooltipPrimitive from '@radix-ui/react-tooltip';
import type { IconProps } from '@tabler/icons-react';
import type { ComponentProps, ComponentType, ReactNode } from 'react';

import { cx } from '../cx';
import { IconAlertTriangle, IconCircleCheck, IconX } from '../icons';

import { Button } from './Button';
import { Icon } from './Icon';
import { Kbd } from './Surface';

/* ── Діалог ─────────────────────────────────────────────────────────────── */

export const Dialog = DialogPrimitive.Root;
export const DialogTrigger = DialogPrimitive.Trigger;
export const DialogClose = DialogPrimitive.Close;

/** Модальний діалог (Radix): тримає фокус, Esc закриває, фокус повертається на ініціатор. */
export function DialogContent({
  title,
  description,
  children,
  className,
  wide = false,
  ...rest
}: Omit<ComponentProps<typeof DialogPrimitive.Content>, 'title'> & {
  title: string;
  description?: string;
  /** Широкий діалог (форми з таблицями, майстри). */
  wide?: boolean;
}) {
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay className="fixed inset-0 z-dialog bg-overlay" />
      <DialogPrimitive.Content
        className={cx(
          'fixed left-1/2 top-1/2 z-dialog flex max-h-[calc(100vh-32px)] max-w-[calc(100vw-32px)] overflow-y-auto',
          wide ? 'w-[760px]' : 'w-dialog',
          ' -translate-x-1/2 -translate-y-1/2 flex-col gap-16',
          'rounded-xl bg-surface p-24 font-sans text-body text-ink shadow-lg focus-visible:outline-none',
          className,
        )}
        {...rest}
      >
        <DialogPrimitive.Title className="m-0 text-title">{title}</DialogPrimitive.Title>
        {description ? (
          <DialogPrimitive.Description className="m-0 text-body">
            {description}
          </DialogPrimitive.Description>
        ) : (
          <DialogPrimitive.Description className="sr-only">{title}</DialogPrimitive.Description>
        )}
        {children}
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  );
}

export function DialogFooter({ children }: { children: ReactNode }) {
  return <div className="flex flex-wrap justify-end gap-8">{children}</div>;
}

/**
 * Діалог підтвердження. Заголовок це суть, опис це питання, кнопки це дієслова.
 * Фокус спочатку на безпечній дії («Скасувати»); `destructive` робить підтвердження небезпечним.
 */
export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel,
  cancelLabel = 'Скасувати',
  destructive = false,
  onConfirm,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel?: string;
  destructive?: boolean;
  onConfirm: () => void;
  children?: ReactNode;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title={title} description={description} role="alertdialog">
        {children}
        <DialogFooter>
          <DialogClose asChild>
            <Button autoFocus>{cancelLabel}</Button>
          </DialogClose>
          <Button
            variant={destructive ? 'danger' : 'primary'}
            onClick={() => {
              onConfirm();
              onOpenChange(false);
            }}
          >
            {confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* ── Меню ───────────────────────────────────────────────────────────────── */

export const Menu = DropdownPrimitive.Root;
export const MenuTrigger = DropdownPrimitive.Trigger;

export function MenuContent({
  className,
  ...rest
}: ComponentProps<typeof DropdownPrimitive.Content>) {
  return (
    <DropdownPrimitive.Portal>
      <DropdownPrimitive.Content
        sideOffset={6}
        className={cx(
          'z-popover min-w-[220px] rounded-md border border-border bg-surface p-4 font-sans shadow-md',
          className,
        )}
        {...rest}
      />
    </DropdownPrimitive.Portal>
  );
}

export function MenuItem({
  icon,
  shortcut,
  danger = false,
  className,
  children,
  ...rest
}: ComponentProps<typeof DropdownPrimitive.Item> & {
  icon?: ComponentType<IconProps> | undefined;
  shortcut?: string | undefined;
  danger?: boolean | undefined;
}) {
  return (
    <DropdownPrimitive.Item
      className={cx(
        'flex min-h-control-default cursor-pointer items-center gap-8 rounded-sm px-12 text-body-sm outline-none',
        'data-[highlighted]:bg-accent-soft data-[disabled]:cursor-not-allowed data-[disabled]:text-ink-disabled',
        danger ? 'text-danger-fg' : 'text-ink',
        className,
      )}
      {...rest}
    >
      {icon ? <Icon as={icon} /> : null}
      {children}
      {shortcut ? (
        <span className="ml-auto">
          <Kbd>{shortcut}</Kbd>
        </span>
      ) : null}
    </DropdownPrimitive.Item>
  );
}

export function MenuLabel({ children }: { children: ReactNode }) {
  return (
    <DropdownPrimitive.Label className="px-12 pb-4 pt-8 font-sans text-caption font-semibold text-ink-muted">
      {children}
    </DropdownPrimitive.Label>
  );
}

export function MenuSeparator() {
  return <DropdownPrimitive.Separator className="my-4 h-px bg-border" />;
}

/* ── Підказка ───────────────────────────────────────────────────────────── */

export const TooltipProvider = TooltipPrimitive.Provider;

/** Спливна підказка (затримка 400 мс). На телефоні підказок немає: важливе дублюйте текстом. */
export function Tooltip({ content, children }: { content: ReactNode; children: ReactNode }) {
  return (
    <TooltipPrimitive.Root>
      <TooltipPrimitive.Trigger asChild>{children}</TooltipPrimitive.Trigger>
      <TooltipPrimitive.Portal>
        <TooltipPrimitive.Content
          sideOffset={6}
          className="z-popover max-w-[260px] rounded-sm bg-ink px-8 py-4 font-sans text-caption text-bg shadow-md"
        >
          {content}
        </TooltipPrimitive.Content>
      </TooltipPrimitive.Portal>
    </TooltipPrimitive.Root>
  );
}

/* ── Тост ───────────────────────────────────────────────────────────────── */

export const ToastProvider = ToastPrimitive.Provider;

export function ToastViewport() {
  return (
    <ToastPrimitive.Viewport className="fixed bottom-16 right-16 z-toast flex w-[360px] max-w-[calc(100vw-32px)] flex-col gap-8 outline-none" />
  );
}

const TOAST_ICON = {
  success: { icon: IconCircleCheck, cls: 'text-success-fg' },
  warning: { icon: IconAlertTriangle, cls: 'text-warning-fg' },
  danger: { icon: IconAlertTriangle, cls: 'text-danger-fg' },
} as const;

/**
 * Тост результату дії. `success` зникає сам, `warning` лишається, поки не закриють,
 * `danger` (конфлікт) не зникає й має дію.
 */
export function Toast({
  tone,
  title,
  description,
  action,
  open,
  onOpenChange,
}: {
  tone: keyof typeof TOAST_ICON;
  title: string;
  description?: string;
  action?: ReactNode;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const t = TOAST_ICON[tone];
  return (
    <ToastPrimitive.Root
      open={open}
      onOpenChange={onOpenChange}
      duration={tone === 'success' ? 4000 : tone === 'warning' ? 8000 : Infinity}
      type={tone === 'danger' ? 'foreground' : 'background'}
      className={cx(
        'flex items-start gap-12 rounded-md border bg-surface px-16 py-12 font-sans text-body-sm text-ink shadow-md',
        tone === 'danger' ? 'border-sync-conflict' : 'border-border-control',
      )}
    >
      <Icon as={t.icon} className={cx('mt-2', t.cls)} />
      <div className="flex-1">
        <ToastPrimitive.Title className="m-0 font-bold">{title}</ToastPrimitive.Title>
        {description ? (
          <ToastPrimitive.Description className="m-0">{description}</ToastPrimitive.Description>
        ) : null}
      </div>
      {action}
      <ToastPrimitive.Close asChild>
        <Button variant="ghost" size="dense" iconOnly icon={IconX} aria-label="Закрити" />
      </ToastPrimitive.Close>
    </ToastPrimitive.Root>
  );
}
