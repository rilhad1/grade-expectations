import type { LoadDto } from '@ge/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { q } from '../../api/queries';
import { useCurrentSemester } from '../../app/useCurrentSemester';
import {
  Badge,
  Button,
  Checkbox,
  ConfirmDialog,
  EmptyState,
  Field,
  Progress,
  Select,
  Skeleton,
  Table,
  TableWrap,
  Td,
  Th,
} from '../../design-system';
import { IconBriefcase, IconPencil, IconPlus, IconTrash } from '../../design-system/icons';
import { ErrorText } from '../../shared/ErrorText';
import { uk } from '../../shared/i18n/uk';

import { LoadDialog } from './LoadDialog';
import { deleteLoad, leaveLoadStream, mergeLoadsStream } from './api';

const l = uk.loads;

function HoursCell({ load }: { load: LoadDto }) {
  const { planned, held, deficit } = load.hours;
  return (
    <div className="flex min-w-[150px] flex-col gap-4">
      <span className="tabular-nums">
        {held} {l.hoursOf} {planned} год
        {deficit > 0 ? (
          <span className="font-semibold text-warning-fg">
            {' '}
            · {l.deficit} {deficit}
          </span>
        ) : null}
      </span>
      <Progress
        value={planned > 0 ? (held / planned) * 100 : 0}
        label={`${l.hours}: ${String(held)} ${l.hoursOf} ${String(planned)}`}
      />
    </div>
  );
}

/** «Навантаження»: хто, що і для якої групи викладає в обраному семестрі. */
export function LoadsPage() {
  const queryClient = useQueryClient();
  const { semester } = useCurrentSemester();
  const loads = useQuery({ ...q.loads(semester?.id ?? ''), enabled: semester !== null });
  const disciplines = useQuery(q.disciplines());
  const groups = useQuery({ ...q.groups(semester?.academicYearId), enabled: semester !== null });
  const users = useQuery(q.users());
  const [group, setGroup] = useState('');
  const [teacher, setTeacher] = useState('');
  const [dialog, setDialog] = useState<'add' | LoadDto | null>(null);
  const [removing, setRemoving] = useState<LoadDto | null>(null);
  // Вибір лекцій для об'єднання в потік
  const [picked, setPicked] = useState<string[]>([]);

  const refresh = () => queryClient.invalidateQueries({ queryKey: ['loads'] });
  const remove = useMutation({ mutationFn: deleteLoad, onSuccess: refresh });
  const merge = useMutation({
    mutationFn: () => mergeLoadsStream(picked),
    onSuccess: async () => {
      setPicked([]);
      await refresh();
    },
  });
  const leave = useMutation({ mutationFn: leaveLoadStream, onSuccess: refresh });

  if (!semester) return <EmptyState icon={IconBriefcase} title={l.noSemester} />;
  const teachers = (users.data ?? []).filter((u) => u.roles.includes('TEACHER'));
  const rows = (loads.data ?? []).filter(
    (x) => (group === '' || x.group.id === group) && (teacher === '' || x.teacher.id === teacher),
  );
  const readOnly = semester.status === 'CLOSED';

  return (
    <div className="flex flex-col gap-16">
      <div className="flex flex-wrap items-end gap-12">
        <h1 className="m-0 flex-1 text-title">{l.title}</h1>
        <Field label={l.group}>
          {(c) => (
            <Select
              {...c}
              value={group}
              onChange={(e) => {
                setGroup(e.target.value);
              }}
            >
              <option value="">{l.filterGroup}</option>
              {(groups.data ?? []).map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label={l.teacher}>
          {(c) => (
            <Select
              {...c}
              value={teacher}
              onChange={(e) => {
                setTeacher(e.target.value);
              }}
            >
              <option value="">{l.filterTeacher}</option>
              {teachers.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.fullName}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Button
          variant="primary"
          icon={IconPlus}
          disabled={readOnly}
          onClick={() => {
            setDialog('add');
          }}
        >
          {l.add}
        </Button>
      </div>

      <ErrorText error={remove.error ?? merge.error ?? leave.error ?? loads.error} />
      {picked.length > 0 ? (
        <div
          role="status"
          className="flex flex-wrap items-center gap-12 rounded-md bg-info-bg p-12 text-body-sm text-info-fg"
        >
          <span className="min-w-0 flex-1">{l.mergeHint(picked.length)}</span>
          <Button
            variant="primary"
            disabled={picked.length < 2}
            loading={merge.isPending}
            onClick={() => {
              merge.mutate();
            }}
          >
            {l.mergeStream}
          </Button>
        </div>
      ) : null}
      {loads.isPending ? <Skeleton className="h-[200px]" /> : null}
      {loads.isSuccess && rows.length === 0 ? (
        <EmptyState icon={IconBriefcase} title={l.empty} />
      ) : null}

      {rows.length > 0 ? (
        <TableWrap>
          <Table>
            <thead>
              <tr>
                <Th className="w-[1%]" />
                <Th className="text-left">{l.discipline}</Th>
                <Th className="text-left">{l.group}</Th>
                <Th className="text-left">{l.kind}</Th>
                <Th className="text-left">{l.teacher}</Th>
                <Th className="text-left">{l.controlForm}</Th>
                <Th className="text-left">{l.hours}</Th>
                <Th stickyEnd className="w-[1%]">
                  {uk.common.actions}
                </Th>
              </tr>
            </thead>
            <tbody>
              {rows.map((x) => (
                <tr key={x.id}>
                  <Td>
                    {x.kind === 'LECTURE' && !x.subgroup ? (
                      <Checkbox
                        disabled={readOnly}
                        checked={picked.includes(x.id)}
                        label={<span className="sr-only">{l.pickForStream(x.group.name)}</span>}
                        onCheckedChange={(checked) => {
                          setPicked(
                            checked === true
                              ? [...picked, x.id]
                              : picked.filter((id) => id !== x.id),
                          );
                        }}
                      />
                    ) : null}
                  </Td>
                  <Td className="text-left">
                    <span
                      aria-hidden
                      className="mr-8 inline-block h-[10px] w-[10px] rounded-full align-middle"
                      style={{ background: x.discipline.color }}
                    />
                    {x.discipline.shortTitle}
                  </Td>
                  <Td className="text-left">
                    {x.group.name}
                    {x.subgroup ? ` · ${x.subgroup.name}` : ''}
                  </Td>
                  <Td className="text-left">
                    <span className="flex items-center gap-8">
                      {l.kindsShort[x.kind]}
                      {x.streamId ? <Badge tone="info">{l.stream}</Badge> : null}
                      {x.streamId && !readOnly ? (
                        <Button
                          size="dense"
                          variant="ghost"
                          onClick={() => {
                            leave.mutate(x.id);
                          }}
                        >
                          {l.leaveStream}
                        </Button>
                      ) : null}
                    </span>
                  </Td>
                  <Td className="text-left">{x.teacher.fullName}</Td>
                  <Td className="text-left">{l.controlForms[x.controlForm]}</Td>
                  <Td className="text-left">
                    <HoursCell load={x} />
                  </Td>
                  <Td stickyEnd>
                    <span className="flex justify-end gap-4">
                      <Button
                        size="dense"
                        variant="ghost"
                        icon={IconPencil}
                        disabled={readOnly}
                        aria-label={`${uk.common.edit}: ${x.discipline.shortTitle} ${x.group.name}`}
                        onClick={() => {
                          setDialog(x);
                        }}
                      >
                        <span className="max-sm:sr-only">{uk.common.edit}</span>
                      </Button>
                      <Button
                        size="dense"
                        variant="ghost"
                        icon={IconTrash}
                        disabled={readOnly}
                        aria-label={`${uk.common.delete}: ${x.discipline.shortTitle} ${x.group.name}`}
                        onClick={() => {
                          setRemoving(x);
                        }}
                      >
                        <span className="max-sm:sr-only">{uk.common.delete}</span>
                      </Button>
                    </span>
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
        </TableWrap>
      ) : null}

      {dialog !== null ? (
        <LoadDialog
          key={dialog === 'add' ? 'add' : dialog.id}
          semester={semester}
          disciplines={disciplines.data ?? []}
          groups={groups.data ?? []}
          teachers={teachers}
          {...(dialog === 'add' ? {} : { load: dialog })}
          onClose={() => {
            setDialog(null);
          }}
        />
      ) : null}
      <ConfirmDialog
        open={removing !== null}
        onOpenChange={(open) => {
          if (!open) setRemoving(null);
        }}
        title={l.deleteConfirm}
        description={removing ? `${removing.discipline.title} · ${removing.group.name}` : ''}
        confirmLabel={uk.common.delete}
        destructive
        onConfirm={() => {
          if (removing) remove.mutate(removing.id);
        }}
      />
    </div>
  );
}
