import type { DocumentDto } from '@ge/shared';

import { documentFileUrl } from '../../api/attestations';
import { Icon } from '../../design-system';
import { cx } from '../../design-system/cx';
import { IconAlertTriangle, IconDownload, IconLoader2 } from '../../design-system/icons';
import { uk } from '../../shared/i18n/uk';

/** Стан фонової генерації: прогрес, посилання на файл або помилка. */
export function DocumentJobStatus({ document }: { document: DocumentDto | undefined }) {
  if (!document) return null;
  if (document.status === 'PENDING')
    return (
      <span role="status" className="inline-flex items-center gap-8 text-body-sm">
        <Icon as={IconLoader2} className="animate-spin motion-reduce:animate-none" />
        {uk.documents.preparing}
      </span>
    );
  if (document.status === 'FAILED')
    return (
      <span role="alert" className="inline-flex items-center gap-8 text-body-sm text-danger-fg">
        <Icon as={IconAlertTriangle} />
        {uk.documents.failed}
        {document.error ? `: ${document.error}` : ''}
      </span>
    );
  return (
    <a
      href={documentFileUrl(document.id)}
      download={document.fileName ?? true}
      className={cx(
        'inline-flex min-h-control-default items-center gap-8 rounded-pill border border-border-control bg-surface px-16 font-sans text-label text-ink no-underline',
        'hover:border-accent hover:bg-accent-soft focus-visible:outline-none focus-visible:shadow-focus',
      )}
    >
      <Icon as={IconDownload} />
      {uk.documents.download}
      {document.fileName ? ` (${document.fileName})` : ''}
    </a>
  );
}
