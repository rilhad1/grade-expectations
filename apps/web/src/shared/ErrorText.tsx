import { errorMessage } from '../api/http';

import { uk } from './i18n/uk';

/** Помилка запиту українською: код домену → текст з uk.errors. */
export function ErrorText({ error }: { error: unknown }) {
  if (error === null || error === undefined) return null;
  return (
    <p role="alert" className="m-0 text-body-sm font-semibold text-danger-fg">
      {errorMessage(error, uk.errors)}
    </p>
  );
}
