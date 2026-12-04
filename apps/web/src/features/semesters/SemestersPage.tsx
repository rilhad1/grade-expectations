import type { SemesterFullDto } from '@ge/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { q } from '../../api/queries';
import { semesterLabel } from '../../app/semesterLabel';
import {
  Badge,
  Button,
  ConfirmDialog,
  EmptyState,
  Skeleton,
  Table,
  TableWrap,
  Td,
  Th,
} from '../../design-system';
import { IconCalendarPlus, IconPencil, IconPlus } from '../../design-system/icons';
import { ErrorText } from '../../shared/ErrorText';
import { formatDate } from '../../shared/format';
import { uk } from '../../shared/i18n/uk';

import { NewSemesterWizard } from './NewSemesterWizard';
import { SemesterDialog } from './SemesterDialog';
import { activateSemester, closeSemester } from './api';

const tone = { DRAFT: 'neutral', ACTIVE: 'success', CLOSED: 'neutral' } as const;

/** «Семестри»: календар, періоди по курсах, статуси й майстер нового семестру. */
export function SemestersPage() {
  const queryClient = useQueryClient();
  const semesters = useQuery(q.semesters());
  const years = useQuery(q.years());
  const [editing, setEditing] = useState<SemesterFullDto | null>(null);
  const [creating, setCreating] = useState(false);
  const [wizard, setWizard] = useState(false);
  const [closing, setClosing] = useState<SemesterFullDto | null>(null);

  const change = useMutation({
    mutationFn: ({ id, action }: { id: string; action: 'activate' | 'close' }) =>
      action === 'activate' ? activateSemester(id) : closeSemester(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['semesters'] }),
  });

  const list = semesters.data ?? [];
  const yearList = years.data ?? [];

  return (
    <div className="flex flex-col gap-16">
      <div className="flex flex-wrap items-center gap-8">
        <h1 className="m-0 flex-1 text-title">{uk.semesters.title}</h1>
        <Button
          icon={IconPlus}
          onClick={() => {
            setCreating(true);
          }}
        >
          {uk.semesters.createSemester}
        </Button>
        <Button
          variant="primary"
          icon={IconCalendarPlus}
          onClick={() => {
            setWizard(true);
          }}
        >
          {uk.semesters.newSemester}
        </Button>
      </div>
      <ErrorText error={change.error ?? semesters.error} />
      {semesters.isPending ? <Skeleton className="h-[160px]" /> : null}
      {semesters.isSuccess && list.length === 0 ? (
        <EmptyState icon={IconCalendarPlus} title={uk.semesters.empty} />
      ) : null}

      {list.length > 0 ? (
        <TableWrap>
          <Table>
            <thead>
              <tr>
                <Th className="text-left">{uk.nav.semesters}</Th>
                <Th className="text-left">{uk.semesters.dates}</Th>
                <Th className="text-left">{uk.semesters.status}</Th>
                <Th>{uk.semesters.periods}</Th>
                <Th className="w-[1%]">{uk.common.actions}</Th>
              </tr>
            </thead>
            <tbody>
              {list.map((s) => (
                <tr key={s.id}>
                  <Td className="text-left">{semesterLabel(s, yearList)}</Td>
                  <Td className="text-left tabular-nums">
                    {formatDate(s.startDate)} — {formatDate(s.endDate)}
                  </Td>
                  <Td className="text-left">
                    <Badge tone={tone[s.status]}>{uk.semesterStatus[s.status]}</Badge>
                  </Td>
                  <Td>{s.periods.length}</Td>
                  <Td>
                    <span className="flex justify-end gap-4">
                      {s.status !== 'CLOSED' ? (
                        <Button
                          size="dense"
                          variant="ghost"
                          icon={IconPencil}
                          aria-label={`${uk.common.edit}: ${semesterLabel(s, yearList)}`}
                          onClick={() => {
                            setEditing(s);
                          }}
                        >
                          <span className="max-sm:sr-only">{uk.common.edit}</span>
                        </Button>
                      ) : null}
                      {s.status === 'DRAFT' ? (
                        <Button
                          size="dense"
                          onClick={() => {
                            change.mutate({ id: s.id, action: 'activate' });
                          }}
                        >
                          {uk.semesters.activate}
                        </Button>
                      ) : null}
                      {s.status === 'ACTIVE' ? (
                        <Button
                          size="dense"
                          onClick={() => {
                            setClosing(s);
                          }}
                        >
                          {uk.semesters.close}
                        </Button>
                      ) : null}
                    </span>
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
        </TableWrap>
      ) : null}

      {creating ? (
        <SemesterDialog
          years={yearList}
          onClose={() => {
            setCreating(false);
          }}
        />
      ) : null}
      {editing ? (
        <SemesterDialog
          key={editing.id}
          years={yearList}
          semester={editing}
          onClose={() => {
            setEditing(null);
          }}
        />
      ) : null}
      {wizard ? (
        <NewSemesterWizard
          years={yearList}
          semesters={list}
          onClose={() => {
            setWizard(false);
          }}
        />
      ) : null}
      <ConfirmDialog
        open={closing !== null}
        onOpenChange={(open) => {
          if (!open) setClosing(null);
        }}
        title={uk.semesters.close}
        description={uk.semesters.closeConfirm}
        confirmLabel={uk.semesters.close}
        destructive
        onConfirm={() => {
          if (closing) change.mutate({ id: closing.id, action: 'close' });
        }}
      />
    </div>
  );
}
