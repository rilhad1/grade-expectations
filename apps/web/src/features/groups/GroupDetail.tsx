import type { GroupDetailDto, SubgroupDto } from '@ge/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import {
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  Select,
  Skeleton,
  Table,
  TableWrap,
  Td,
  Th,
} from '../../design-system';
import { IconPencil, IconPlus, IconTrash, IconUsers } from '../../design-system/icons';
import { ErrorText } from '../../shared/ErrorText';
import { uk } from '../../shared/i18n/uk';

import { ImportDialog, StudentDialog, SubgroupDialog } from './GroupDialogs';
import { deleteSubgroup, fetchGroup, updateEnrollmentStatus } from './api';

const g = uk.groups;
const STATUSES = ['ACTIVE', 'ACADEMIC_LEAVE', 'EXPELLED', 'TRANSFERRED'] as const;
type Status = (typeof STATUSES)[number];
type Enrollment = GroupDetailDto['enrollments'][number];

/** Склад групи: студенти, статуси, імпорт і підгрупи. */
export function GroupDetail({ groupId }: { groupId: string }) {
  const queryClient = useQueryClient();
  const group = useQuery({ queryKey: ['group', groupId], queryFn: () => fetchGroup(groupId) });
  const [dialog, setDialog] = useState<'student' | 'import' | 'subgroup' | null>(null);
  const [editStudent, setEditStudent] = useState<Enrollment['student'] | null>(null);
  const [editSubgroup, setEditSubgroup] = useState<SubgroupDto | null>(null);
  const [pendingStatus, setPendingStatus] = useState<{ e: Enrollment; value: Status } | null>(null);
  const [removing, setRemoving] = useState<SubgroupDto | null>(null);

  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: ['group', groupId] });
    await queryClient.invalidateQueries({ queryKey: ['groups'] });
  };
  const status = useMutation({
    mutationFn: ({ e, value }: { e: Enrollment; value: Status }) =>
      updateEnrollmentStatus(e.id, e.version, value),
    onSuccess: refresh,
  });
  const removeSubgroup = useMutation({ mutationFn: deleteSubgroup, onSuccess: refresh });

  if (group.isPending) return <Skeleton className="h-[240px]" />;
  if (!group.data) return <ErrorText error={group.error} />;
  const data = group.data;
  const nameOf = (enrollmentId: string) => {
    const e = data.enrollments.find((x) => x.id === enrollmentId);
    return e ? `${e.student.lastName} ${e.student.firstName[0] ?? ''}.` : '';
  };
  const change = (e: Enrollment, value: Status) => {
    if (value === e.status) return;
    // Відрахування, переведення й академвідпустка змінюють відомості: просимо підтвердження
    if (value === 'ACTIVE') status.mutate({ e, value });
    else setPendingStatus({ e, value });
  };

  return (
    <Card className="flex flex-col gap-16" role="region" aria-label={data.name}>
      <div className="flex flex-wrap items-center gap-8">
        <h2 className="m-0 flex-1 text-heading">
          {data.name} · {g.studentsCount.toLowerCase()}: {data.studentCount}
        </h2>
        <Button
          onClick={() => {
            setDialog('import');
          }}
        >
          {g.import}
        </Button>
        <Button
          variant="primary"
          icon={IconPlus}
          onClick={() => {
            setDialog('student');
          }}
        >
          {g.addStudent}
        </Button>
      </div>

      <ErrorText error={status.error ?? removeSubgroup.error} />
      {data.enrollments.length === 0 ? (
        <EmptyState icon={IconUsers} title={g.noStudents} />
      ) : (
        <TableWrap>
          <Table>
            <thead>
              <tr>
                <Th className="w-[48px]">№</Th>
                <Th className="text-left">{g.students}</Th>
                <Th className="text-left">{g.status}</Th>
                <Th stickyEnd className="w-[1%]">
                  {uk.common.actions}
                </Th>
              </tr>
            </thead>
            <tbody>
              {data.enrollments.map((e, i) => (
                <tr key={e.id} className={e.status === 'ACTIVE' ? undefined : 'opacity-70'}>
                  <Td>{i + 1}</Td>
                  <Td className="text-left">
                    {e.student.lastName} {e.student.firstName} {e.student.middleName ?? ''}
                  </Td>
                  <Td className="text-left">
                    <Select
                      aria-label={`${g.changeStatus}: ${e.student.lastName}`}
                      value={e.status}
                      onChange={(ev) => {
                        const value = STATUSES.find((s) => s === ev.target.value);
                        if (value) change(e, value);
                      }}
                    >
                      {STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {g.enrollmentStatus[s]}
                        </option>
                      ))}
                    </Select>
                  </Td>
                  <Td stickyEnd>
                    <Button
                      size="dense"
                      variant="ghost"
                      icon={IconPencil}
                      aria-label={`${uk.common.edit}: ${e.student.lastName}`}
                      onClick={() => {
                        setEditStudent(e.student);
                      }}
                    >
                      <span className="max-sm:sr-only">{uk.common.edit}</span>
                    </Button>
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
        </TableWrap>
      )}

      <section className="flex flex-col gap-8">
        <div className="flex items-center gap-8">
          <h3 className="m-0 flex-1 text-title">{g.subgroups}</h3>
          <Button
            icon={IconPlus}
            onClick={() => {
              setDialog('subgroup');
            }}
          >
            {g.addSubgroup}
          </Button>
        </div>
        {data.subgroups.length === 0 ? (
          <p className="m-0 text-body-sm text-ink-muted">{g.noSubgroups}</p>
        ) : null}
        {data.subgroups.map((s) => (
          <div key={s.id} className="flex flex-wrap items-center gap-8">
            <Button
              size="dense"
              onClick={() => {
                setEditSubgroup(s);
              }}
            >
              {s.name} · {s.enrollmentIds.length}
            </Button>
            <span className="min-w-0 flex-1 text-body-sm text-ink-muted">
              {s.enrollmentIds.slice(0, 6).map(nameOf).join(', ')}
              {s.enrollmentIds.length > 6 ? '…' : ''}
            </span>
            <Button
              iconOnly
              size="dense"
              variant="ghost"
              icon={IconTrash}
              aria-label={`${uk.common.delete}: ${s.name}`}
              onClick={() => {
                setRemoving(s);
              }}
            />
          </div>
        ))}
      </section>

      {dialog === 'import' ? (
        <ImportDialog
          groupId={groupId}
          onClose={() => {
            setDialog(null);
          }}
        />
      ) : null}
      {dialog === 'student' ? (
        <StudentDialog
          groupId={groupId}
          onClose={() => {
            setDialog(null);
          }}
        />
      ) : null}
      {editStudent ? (
        <StudentDialog
          groupId={groupId}
          student={editStudent}
          onClose={() => {
            setEditStudent(null);
          }}
        />
      ) : null}
      {dialog === 'subgroup' ? (
        <SubgroupDialog
          group={data}
          onClose={() => {
            setDialog(null);
          }}
        />
      ) : null}
      {editSubgroup ? (
        <SubgroupDialog
          group={data}
          subgroup={editSubgroup}
          onClose={() => {
            setEditSubgroup(null);
          }}
        />
      ) : null}
      <ConfirmDialog
        open={pendingStatus !== null}
        onOpenChange={(open) => {
          if (!open) setPendingStatus(null);
        }}
        title={
          pendingStatus
            ? `${g.changeStatus}: ${g.enrollmentStatus[pendingStatus.value]}`
            : g.changeStatus
        }
        description={
          pendingStatus
            ? `${pendingStatus.e.student.lastName} ${pendingStatus.e.student.firstName}`
            : ''
        }
        confirmLabel={uk.common.yes}
        onConfirm={() => {
          if (pendingStatus) status.mutate(pendingStatus);
        }}
      />
      <ConfirmDialog
        open={removing !== null}
        onOpenChange={(open) => {
          if (!open) setRemoving(null);
        }}
        title={g.deleteSubgroupConfirm}
        description={removing?.name ?? ''}
        confirmLabel={uk.common.delete}
        destructive
        onConfirm={() => {
          if (removing) removeSubgroup.mutate(removing.id);
        }}
      />
    </Card>
  );
}
