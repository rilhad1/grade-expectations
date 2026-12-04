import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import {
  documentFileUrl,
  fetchCalendar,
  fetchDocuments,
  rotateCalendar,
} from '../../api/attestations';
import { Button, Card, ConfirmDialog, Input } from '../../design-system';
import { IconCopy } from '../../design-system/icons';
import { uk } from '../../shared/i18n/uk';
import { DocumentJobStatus } from '../documents/DocumentJobStatus';
import { useDocumentJob } from '../documents/useDocumentJob';

const t = uk.profile;

/** Підписка на розклад у календарі (ICS) і експорт усіх даних викладача. */
export function ProfileScreen() {
  const queryClient = useQueryClient();
  const feed = useQuery({ queryKey: ['calendar-feed'], queryFn: fetchCalendar });
  const rotate = useMutation({
    mutationFn: rotateCalendar,
    onSuccess: (data) => {
      queryClient.setQueryData(['calendar-feed'], data);
    },
  });
  const documents = useQuery({ queryKey: ['documents'], queryFn: fetchDocuments });
  const exportJob = useDocumentJob();
  const [copied, setCopied] = useState(false);
  const [confirmRotate, setConfirmRotate] = useState(false);

  const url = feed.data ? `${window.location.origin}${feed.data.path}` : '';
  const ready = documents.data?.items.filter((d) => d.status === 'READY') ?? [];
  const error = feed.error ?? rotate.error ?? exportJob.error;

  return (
    <div className="flex flex-col gap-16">
      <h1 className="m-0 text-title">{t.title}</h1>
      {error ? (
        <p role="alert" className="m-0 text-body-sm font-semibold text-danger-fg">
          {error.message}
        </p>
      ) : null}
      <div className="grid grid-cols-1 items-start gap-24 lg:grid-cols-2">
        <Card role="region" aria-label={t.calendarTitle} className="flex flex-col gap-16 p-24">
          <h2 className="m-0 text-heading">{t.calendarTitle}</h2>
          <p className="m-0 text-body-sm text-ink-muted">{t.calendarHint}</p>
          <div className="flex items-center gap-8">
            <Input readOnly value={url} aria-label={t.calendarLink} />
            <Button
              icon={IconCopy}
              disabled={url === ''}
              onClick={() => {
                void navigator.clipboard.writeText(url).then(() => {
                  setCopied(true);
                });
              }}
            >
              {copied ? t.copied : t.copy}
            </Button>
          </div>
          <div>
            <Button
              variant="danger"
              size="dense"
              loading={rotate.isPending}
              onClick={() => {
                setConfirmRotate(true);
              }}
            >
              {t.rotate}
            </Button>
          </div>
          <ol className="m-0 flex flex-col gap-4 pl-[20px] text-body-sm text-ink-muted">
            {t.steps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
        </Card>

        <Card role="region" aria-label={t.exportTitle} className="flex flex-col gap-16 p-24">
          <h2 className="m-0 text-heading">{t.exportTitle}</h2>
          <p className="m-0 text-body-sm text-ink-muted">{t.exportHint}</p>
          <div className="flex flex-wrap items-center gap-16">
            <Button
              variant="primary"
              loading={exportJob.busy}
              onClick={() => {
                exportJob.start({ kind: 'DATA_EXPORT' });
              }}
            >
              {t.exportStart}
            </Button>
            <DocumentJobStatus document={exportJob.document} />
          </div>
          <h3 className="m-0 text-label">{t.recent}</h3>
          {ready.length > 0 ? (
            <ul className="m-0 flex list-none flex-col gap-8 p-0">
              {ready.map((d) => (
                <li key={d.id} className="flex flex-col">
                  <a
                    href={documentFileUrl(d.id)}
                    download={d.fileName ?? true}
                    className="text-body-sm font-semibold text-accent-ink"
                  >
                    {d.fileName ?? d.id}
                  </a>
                  <span className="text-caption text-ink-muted">
                    {new Date(d.createdAt).toLocaleString('uk-UA')}
                  </span>
                </li>
              ))}
            </ul>
          ) : documents.isSuccess ? (
            <p className="m-0 text-body-sm text-ink-muted">{t.noDocuments}</p>
          ) : null}
        </Card>
      </div>
      <ConfirmDialog
        open={confirmRotate}
        onOpenChange={setConfirmRotate}
        title={t.rotate}
        description={t.rotateConfirm}
        confirmLabel={t.rotate}
        destructive
        onConfirm={() => {
          setCopied(false);
          rotate.mutate();
        }}
      />
    </div>
  );
}
