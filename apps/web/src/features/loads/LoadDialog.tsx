import type { DisciplineDto, GroupDto, LoadDto, SemesterFullDto, UserDto } from '@ge/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import {
  Button,
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  Field,
  Input,
  Select,
} from '../../design-system';
import { ErrorText } from '../../shared/ErrorText';
import { uk } from '../../shared/i18n/uk';
import { fetchGroup } from '../groups/api';

import { createLoad, updateLoad, type LoadFormValues } from './api';

const l = uk.loads;
const KINDS = ['LECTURE', 'PRACTICE', 'LAB', 'SEMINAR', 'CONTROL'] as const;

export function LoadDialog({
  semester,
  disciplines,
  groups,
  teachers,
  load,
  onClose,
}: {
  semester: SemesterFullDto;
  disciplines: readonly DisciplineDto[];
  groups: readonly GroupDto[];
  teachers: readonly UserDto[];
  load?: LoadDto;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const [v, setV] = useState<LoadFormValues>({
    disciplineId: load?.discipline.id ?? disciplines[0]?.id ?? '',
    groupId: load?.group.id ?? groups[0]?.id ?? '',
    subgroupId: load?.subgroup?.id ?? null,
    teacherId: load?.teacher.id ?? teachers[0]?.id ?? '',
    kind: load?.kind ?? 'LECTURE',
    plannedHours: load?.plannedHours ?? 32,
    controlForm: load?.controlForm ?? 'EXAM',
  });
  const set = <K extends keyof LoadFormValues>(key: K, value: LoadFormValues[K]) => {
    setV({ ...v, [key]: value });
  };

  const group = useQuery({
    queryKey: ['group', v.groupId],
    queryFn: () => fetchGroup(v.groupId),
    enabled: v.groupId !== '' && !load,
  });

  const save = useMutation({
    mutationFn: () =>
      load
        ? updateLoad(load.id, load.version, {
            teacherId: v.teacherId,
            plannedHours: v.plannedHours,
            controlForm: v.controlForm,
          })
        : createLoad(semester.id, v),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['loads'] });
      onClose();
    },
  });

  const editing = load !== undefined;
  const valid =
    v.disciplineId !== '' && v.groupId !== '' && v.teacherId !== '' && v.plannedHours > 0;
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent title={editing ? l.edit : l.add}>
        <form
          className="flex flex-col gap-16"
          onSubmit={(e) => {
            e.preventDefault();
            if (valid) save.mutate();
          }}
        >
          <Field label={l.discipline}>
            {(c) => (
              <Select
                {...c}
                value={v.disciplineId}
                disabled={editing}
                onChange={(e) => {
                  set('disciplineId', e.target.value);
                }}
              >
                {disciplines.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.title}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <div className="flex gap-12">
            <Field label={l.group} className="flex-1">
              {(c) => (
                <Select
                  {...c}
                  value={v.groupId}
                  disabled={editing}
                  onChange={(e) => {
                    setV({ ...v, groupId: e.target.value, subgroupId: null });
                  }}
                >
                  {groups.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
            <Field label={l.subgroup} className="flex-1">
              {(c) => (
                <Select
                  {...c}
                  value={v.subgroupId ?? ''}
                  disabled={editing}
                  onChange={(e) => {
                    set('subgroupId', e.target.value === '' ? null : e.target.value);
                  }}
                >
                  <option value="">{l.wholeGroup}</option>
                  {(group.data?.subgroups ?? []).map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                  {editing && load.subgroup ? (
                    <option value={load.subgroup.id}>{load.subgroup.name}</option>
                  ) : null}
                </Select>
              )}
            </Field>
          </div>
          <Field label={l.teacher}>
            {(c) => (
              <Select
                {...c}
                value={v.teacherId}
                onChange={(e) => {
                  set('teacherId', e.target.value);
                }}
              >
                {teachers.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.fullName}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <div className="flex flex-wrap gap-12">
            <Field label={l.kind} className="min-w-[140px] flex-1">
              {(c) => (
                <Select
                  {...c}
                  value={v.kind}
                  disabled={editing}
                  onChange={(e) => {
                    set('kind', KINDS.find((k) => k === e.target.value) ?? 'LECTURE');
                  }}
                >
                  {KINDS.map((k) => (
                    <option key={k} value={k}>
                      {l.kinds[k]}
                    </option>
                  ))}
                </Select>
              )}
            </Field>
            <Field label={l.plannedHours} className="min-w-[140px] flex-1">
              {(c) => (
                <Input
                  {...c}
                  type="number"
                  min={1}
                  value={v.plannedHours}
                  onChange={(e) => {
                    set('plannedHours', Number(e.target.value));
                  }}
                />
              )}
            </Field>
            <Field label={l.controlForm} className="min-w-[140px] flex-1">
              {(c) => (
                <Select
                  {...c}
                  value={v.controlForm}
                  onChange={(e) => {
                    set('controlForm', e.target.value === 'CREDIT' ? 'CREDIT' : 'EXAM');
                  }}
                >
                  <option value="EXAM">{l.controlForms.EXAM}</option>
                  <option value="CREDIT">{l.controlForms.CREDIT}</option>
                </Select>
              )}
            </Field>
          </div>
          <ErrorText error={save.error} />
          <DialogFooter>
            <DialogClose asChild>
              <Button type="button">{uk.common.cancel}</Button>
            </DialogClose>
            <Button type="submit" variant="primary" disabled={!valid} loading={save.isPending}>
              {uk.common.save}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
