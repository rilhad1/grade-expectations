import type { AttestationKind, AttestationStudent, LoadAttestationsDto } from '@ge/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { useState } from 'react';

import {
  fetchLoadAttestations,
  fetchSheet,
  saveResults,
  type ResultInput,
} from '../../api/attestations';
import { useMe } from '../../app/useMe';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Icon,
  Input,
  Progress,
  Skeleton,
  Table,
  TableWrap,
  Tabs,
  TabsList,
  TabsTrigger,
  Td,
  Th,
  Tooltip,
} from '../../design-system';
import { cx } from '../../design-system/cx';
import {
  IconAlertTriangle,
  IconCheck,
  IconInfoCircle,
  IconPencil,
} from '../../design-system/icons';
import { formatShortDate } from '../../shared/format';
import { uk } from '../../shared/i18n/uk';
import { DocumentJobStatus } from '../documents/DocumentJobStatus';
import { useDocumentJob } from '../documents/useDocumentJob';

import {
  acceptAllInputs,
  confirmInput,
  confirmedCount,
  fieldError,
  fieldValue,
  reopenInput,
  rowState,
  rulesSummary,
} from './model';

const t = uk.attestations;

const STATE_BADGE = {
  confirmed: { tone: 'success', icon: IconCheck },
  edited: { tone: 'info', icon: IconPencil },
  proposed: { tone: 'neutral', icon: IconInfoCircle },
} as const;

/** Атестація навантаження: вкладки модулів і відомість із підтвердженням результатів. */
export function AttestationScreen({ loadId }: { loadId: string }) {
  const modules = useQuery({
    queryKey: ['attestations', loadId],
    queryFn: () => fetchLoadAttestations(loadId),
  });
  const [picked, setPicked] = useState<AttestationKind | null>(null);
  if (modules.isPending)
    return (
      <div role="status" aria-label={uk.common.loading} className="flex flex-col gap-12">
        <Skeleton className="h-32 w-[320px]" />
        <Skeleton className="h-[44px]" />
        <Skeleton className="h-[280px]" />
      </div>
    );
  if (!modules.data)
    return (
      <EmptyState tone="error" title={uk.common.loadError} description="Перевірте з’єднання." />
    );

  const { load, modules: list } = modules.data;
  const kind = picked ?? list[0]?.kind ?? 'INTERIM';
  return (
    <div className="flex flex-col gap-16">
      <header className="flex flex-wrap items-center gap-12">
        <span
          aria-hidden
          className="inline-block h-[12px] w-[12px] rounded-full"
          style={{ background: load.discipline.color }}
        />
        <h1 className="m-0 text-title">
          {t.title}: {load.discipline.shortTitle} · {load.group.name}
          {load.subgroup ? ` · ${load.subgroup.name}` : ''}
        </h1>
        <Badge tone="info">{uk.loads.controlForms[load.controlForm]}</Badge>
      </header>
      <Tabs
        value={kind}
        onValueChange={(value) => {
          setPicked(value as AttestationKind);
        }}
      >
        <TabsList aria-label={t.modulesLabel} className="overflow-x-auto">
          {list.map((m) => (
            <TabsTrigger key={m.kind} value={m.kind}>
              {t.modules[m.kind]}
              <small className="text-caption font-normal text-ink-muted">
                {m.kind === 'AVERAGE'
                  ? t.wholeSemester
                  : `${formatShortDate(m.dateFrom)} – ${formatShortDate(m.dateTo)}`}
                {m.course > 0 ? ` · ${uk.semesters.courseN(m.course)}` : ''}
              </small>
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>
      <ModuleSheet key={kind} loadId={loadId} kind={kind} modules={modules.data} />
    </div>
  );
}

function ModuleSheet({
  loadId,
  kind,
  modules,
}: {
  loadId: string;
  kind: AttestationKind;
  modules: LoadAttestationsDto;
}) {
  const queryClient = useQueryClient();
  const me = useMe();
  const sheet = useQuery({
    queryKey: ['attestation-sheet', loadId, kind],
    queryFn: () => fetchSheet(loadId, kind),
  });
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [comments, setComments] = useState<Record<string, string>>({});
  const statement = useDocumentJob();

  const save = useMutation({
    mutationFn: (results: ResultInput[]) => saveResults(loadId, kind, results),
    onSuccess: async (data, results) => {
      queryClient.setQueryData(['attestation-sheet', loadId, kind], data);
      const saved = new Set(results.map((r) => r.enrollmentId));
      const without = (current: Record<string, string>) =>
        Object.fromEntries(Object.entries(current).filter(([id]) => !saved.has(id)));
      setDrafts(without);
      setComments(without);
      await queryClient.invalidateQueries({ queryKey: ['attestations', loadId] });
    },
  });

  if (sheet.isPending) return <Skeleton className="h-[320px]" />;
  if (!sheet.data)
    return (
      <EmptyState tone="error" title={uk.common.loadError} description="Перевірте з’єднання." />
    );

  const data = sheet.data;
  const { students } = data;
  const done = confirmedCount(students);
  const allConfirmed = done === students.length && students.length > 0;
  const naCount = students.filter((s) => s.proposal.isNa).length;
  const draftOf = (s: AttestationStudent) => drafts[s.enrollmentId];
  const commentOf = (s: AttestationStudent) => comments[s.enrollmentId] ?? s.result?.comment ?? '';
  const requestStatement = (format: 'DOCX' | 'PDF') => {
    statement.start({ kind: 'STATEMENT', format, loadId, attestationKind: kind });
  };

  return (
    <div className="flex flex-col gap-16">
      <Card className="flex flex-wrap items-start gap-12 p-16">
        <Icon as={IconInfoCircle} className="mt-2 text-accent-ink" />
        <p className="m-0 min-w-[240px] flex-1 text-body-sm text-ink-muted">
          <b className="text-ink">{t.howProposal}</b> {t.range} {formatShortDate(data.range.from)} –{' '}
          {formatShortDate(data.range.to)} {rulesSummary(modules.load.gradingRules)}
        </p>
        <Link
          to="/my-disciplines/$loadId"
          params={{ loadId }}
          className="whitespace-nowrap text-body-sm font-semibold text-accent-ink"
        >
          {t.rulesLink}
        </Link>
      </Card>

      {save.error ? (
        <p role="alert" className="m-0 text-body-sm font-semibold text-danger-fg">
          {save.error.message}
        </p>
      ) : null}

      {students.length === 0 ? (
        <EmptyState title={uk.gradebook.emptyStudents} />
      ) : (
        <TableWrap>
          <Table aria-label={t.title}>
            <thead>
              <tr>
                <Th className="w-[40px]">№</Th>
                <Th sticky>{t.student}</Th>
                <Th>{t.average}</Th>
                <Th>{t.absences}</Th>
                <Th>{t.proposal}</Th>
                <Th>{t.grade}</Th>
                <Th className="min-w-[200px]">{t.comment}</Th>
                <Th>{t.checked}</Th>
              </tr>
            </thead>
            <tbody>
              {students.map((s, i) => {
                const state = rowState(s, draftOf(s));
                const value = fieldValue(s, draftOf(s));
                const error = fieldError(data.load.scale, value);
                const confirmed = state === 'confirmed';
                const badge = STATE_BADGE[state];
                return (
                  <tr key={s.enrollmentId}>
                    <Td className="text-ink-muted">{i + 1}</Td>
                    <Td sticky>
                      {s.lastName} {s.firstName}
                    </Td>
                    <Td>
                      {s.average === null ? uk.common.none : s.average.toFixed(1).replace('.', ',')}
                    </Td>
                    <Td className={cx(s.absencePercent > 30 && 'font-bold text-danger-fg')}>
                      {s.absencePercent > 30 ? (
                        <Icon as={IconAlertTriangle} size="sm" className="mr-4 align-middle" />
                      ) : null}
                      {Math.round(s.absencePercent)}%
                    </Td>
                    <Td className="min-w-[160px] text-left">
                      <Tooltip content={s.proposal.explanation}>
                        <span
                          tabIndex={0}
                          className="inline-flex items-center gap-4 font-bold focus-visible:outline-none focus-visible:shadow-focus"
                        >
                          {s.proposal.isNa ? (
                            <Badge tone="warning" icon={IconAlertTriangle}>
                              {s.proposal.text}
                            </Badge>
                          ) : (
                            s.proposal.text
                          )}
                        </span>
                      </Tooltip>
                      <span className="block max-w-[260px] text-caption font-normal text-ink-muted">
                        {s.proposal.explanation}
                      </span>
                    </Td>
                    <Td>
                      <Input
                        value={value}
                        disabled={confirmed}
                        aria-label={`${t.grade}: ${s.lastName}`}
                        aria-invalid={error !== null ? true : undefined}
                        className="!w-[72px] text-center font-bold"
                        onChange={(e) => {
                          setDrafts((current) => ({
                            ...current,
                            [s.enrollmentId]: e.target.value,
                          }));
                        }}
                      />
                      {error ? (
                        <span className="block text-caption font-semibold text-danger-fg">
                          {error}
                        </span>
                      ) : null}
                    </Td>
                    <Td>
                      <Input
                        value={commentOf(s)}
                        disabled={confirmed}
                        placeholder={t.addComment}
                        aria-label={`${t.comment}: ${s.lastName}`}
                        onChange={(e) => {
                          setComments((current) => ({
                            ...current,
                            [s.enrollmentId]: e.target.value,
                          }));
                        }}
                      />
                    </Td>
                    <Td>
                      <div className="flex flex-col items-center gap-4">
                        <Badge tone={badge.tone} icon={badge.icon}>
                          {t.states[state]}
                        </Badge>
                        <Button
                          size="dense"
                          variant={confirmed ? 'secondary' : 'primary'}
                          disabled={save.isPending || (!confirmed && error !== null)}
                          aria-label={`${confirmed ? t.change : t.confirm}: ${s.lastName}`}
                          onClick={() => {
                            save.mutate([
                              confirmed
                                ? reopenInput(s)
                                : confirmInput(s, draftOf(s), comments[s.enrollmentId]),
                            ]);
                          }}
                        >
                          {confirmed ? t.change : t.confirm}
                        </Button>
                      </div>
                    </Td>
                  </tr>
                );
              })}
            </tbody>
          </Table>
        </TableWrap>
      )}

      <div className="sticky bottom-0 z-[20] -mx-16 flex flex-wrap items-center gap-16 border-0 border-t border-solid border-border bg-surface px-16 py-12 md:-mx-24 md:px-24">
        <div className="w-[280px] max-w-full">
          <b className="mb-4 block text-body-sm">
            {t.confirmed}: {done} {uk.loads.hoursOf} {students.length}
          </b>
          <Progress
            value={students.length === 0 ? 0 : (done / students.length) * 100}
            label={`${t.confirmed}: ${String(done)}`}
          />
        </div>
        {naCount > 0 ? (
          <span className="text-body-sm text-ink-muted">{t.naCount(naCount)}</span>
        ) : null}
        <span className="flex-1" />
        <Button
          disabled={save.isPending || done === students.length}
          onClick={() => {
            save.mutate(acceptAllInputs(students, drafts, comments));
          }}
        >
          {t.acceptAll}
        </Button>
        <Button
          disabled={!allConfirmed || statement.busy}
          onClick={() => {
            requestStatement('DOCX');
          }}
        >
          {t.statementDocx}
        </Button>
        {me.data?.features.pdf ? (
          <Button
            variant="primary"
            disabled={!allConfirmed || statement.busy}
            onClick={() => {
              requestStatement('PDF');
            }}
          >
            {t.statementPdf}
          </Button>
        ) : null}
        {!allConfirmed ? (
          <span className="w-full text-caption text-ink-muted">{t.needAll}</span>
        ) : null}
        <DocumentJobStatus document={statement.document} />
        {statement.error ? (
          <span role="alert" className="text-body-sm font-semibold text-danger-fg">
            {statement.error.message}
          </span>
        ) : null}
      </div>
    </div>
  );
}
