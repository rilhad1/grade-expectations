import type {
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from 'react';
import { useId } from 'react';

import { cx } from '../cx';
import { IconAlertCircle } from '../icons';

import { Icon } from './Icon';

interface ControlProps {
  id: string;
  'aria-invalid'?: true;
  'aria-describedby'?: string;
}

interface FieldProps {
  label: string;
  hint?: string;
  /** Текст помилки: що сталося і що зробити. Показується іконкою, текстом і товстою межею. */
  error?: string;
  className?: string;
  children: (control: ControlProps) => ReactNode;
}

/** Підпис, підказка й помилка навколо поля; передає полю id і aria-атрибути. */
export function Field({ label, hint, error, className, children }: FieldProps) {
  const id = useId();
  const noteId = `${id}-note`;
  const note = error ?? hint;
  const control: ControlProps = { id };
  if (error) control['aria-invalid'] = true;
  if (note) control['aria-describedby'] = noteId;
  return (
    <div className={cx('flex min-w-[220px] flex-col gap-4', className)}>
      <label htmlFor={id} className="text-label text-ink">
        {label}
      </label>
      {children(control)}
      {note ? (
        error ? (
          <p
            id={noteId}
            className="m-0 flex items-start gap-4 text-caption font-semibold text-danger-fg"
          >
            <Icon as={IconAlertCircle} size="sm" />
            {error}
          </p>
        ) : (
          <p id={noteId} className="m-0 text-caption text-ink-muted">
            {note}
          </p>
        )
      ) : null}
    </div>
  );
}

export const CONTROL =
  'w-full min-w-0 min-h-control-default rounded-md border border-border-control bg-surface px-12 font-sans text-body text-ink ' +
  'placeholder:text-ink-muted hover:border-accent focus-visible:outline-none focus-visible:shadow-focus ' +
  'disabled:cursor-not-allowed disabled:border-border disabled:bg-surface-sunken disabled:text-ink-disabled ' +
  'aria-[invalid=true]:border-2 aria-[invalid=true]:border-danger-fg';

export function Input({ className, ...rest }: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cx(CONTROL, className)} {...rest} />;
}

export function Textarea({ className, ...rest }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={cx(CONTROL, 'min-h-[88px] resize-y py-8', className)} {...rest} />;
}

export function Select({ className, ...rest }: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select className={cx(CONTROL, className)} {...rest} />;
}
