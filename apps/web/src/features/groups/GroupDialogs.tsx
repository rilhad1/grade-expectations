import type {
  AcademicYearDto,
  CohortDto,
  GroupDetailDto,
  StudentDto,
  SubgroupDto,
  ImportStudentsResult,
} from '@ge/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { todayKyiv } from '../../app/today';
import {
  Badge,
  Button,
  Checkbox,
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  Field,
  Input,
  Select,
  Table,
  TableWrap,
  Td,
  Textarea,
  Th,
} from '../../design-system';
import { ErrorText } from '../../shared/ErrorText';
import { uk } from '../../shared/i18n/uk';

import {
  createCohort,
  createGroup,
  createStudent,
  createSubgroup,
  importStudents,
  updateStudent,
  updateSubgroup,
} from './api';

const g = uk.groups;

function useClose(onClose: () => void) {
  return (open: boolean) => {
    if (!open) onClose();
  };
}

export function GroupDialog({
  year,
  cohorts,
  onClose,
}: {
  year: AcademicYearDto;
  cohorts: readonly CohortDto[];
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const [cohortId, setCohortId] = useState(cohorts.at(-1)?.id ?? 'new');
  const [specialty, setSpecialty] = useState('');
  const [entryYear, setEntryYear] = useState(String(new Date().getFullYear()));
  const [name, setName] = useState('');
  const [course, setCourse] = useState('1');

  const save = useMutation({
    mutationFn: async () => {
      const id =
        cohortId === 'new'
          ? (await createCohort(specialty.trim(), Number(entryYear))).id
          : cohortId;
      return createGroup({
        cohortId: id,
        academicYearId: year.id,
        name: name.trim(),
        course: Number(course),
      });
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['groups'] }),
        queryClient.invalidateQueries({ queryKey: ['cohorts'] }),
      ]);
      onClose();
    },
  });
  const valid = name.trim() !== '' && (cohortId !== 'new' || specialty.trim() !== '');

  return (
    <Dialog open onOpenChange={useClose(onClose)}>
      <DialogContent title={`${g.addGroup} · ${year.title}`}>
        <form
          className="flex flex-col gap-16"
          onSubmit={(e) => {
            e.preventDefault();
            if (valid) save.mutate();
          }}
        >
          <Field label={g.cohort}>
            {(c) => (
              <Select
                {...c}
                value={cohortId}
                onChange={(e) => {
                  setCohortId(e.target.value);
                }}
              >
                {cohorts.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.specialty}, {x.entryYear}
                  </option>
                ))}
                <option value="new">{g.newCohort}</option>
              </Select>
            )}
          </Field>
          {cohortId === 'new' ? (
            <div className="flex gap-12">
              <Field label={g.specialty} className="flex-1">
                {(c) => (
                  <Input
                    {...c}
                    value={specialty}
                    onChange={(e) => {
                      setSpecialty(e.target.value);
                    }}
                  />
                )}
              </Field>
              <Field label={g.entryYear} className="w-[120px]">
                {(c) => (
                  <Input
                    {...c}
                    inputMode="numeric"
                    value={entryYear}
                    onChange={(e) => {
                      setEntryYear(e.target.value);
                    }}
                  />
                )}
              </Field>
            </div>
          ) : null}
          <div className="flex gap-12">
            <Field label={g.groupName} className="flex-1">
              {(c) => (
                <Input
                  {...c}
                  placeholder="ПДт-11"
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                  }}
                />
              )}
            </Field>
            <Field label={g.course} className="w-[96px]">
              {(c) => (
                <Select
                  {...c}
                  value={course}
                  onChange={(e) => {
                    setCourse(e.target.value);
                  }}
                >
                  {[1, 2, 3, 4].map((n) => (
                    <option key={n} value={String(n)}>
                      {n}
                    </option>
                  ))}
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
              {uk.common.create}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function StudentDialog({
  groupId,
  student,
  onClose,
}: {
  groupId: string;
  student?: Pick<StudentDto, 'id' | 'lastName' | 'firstName' | 'middleName' | 'version'>;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const [lastName, setLastName] = useState(student?.lastName ?? '');
  const [firstName, setFirstName] = useState(student?.firstName ?? '');
  const [middleName, setMiddleName] = useState(student?.middleName ?? '');

  const save = useMutation({
    mutationFn: () => {
      const names = {
        lastName: lastName.trim(),
        firstName: firstName.trim(),
        middleName: middleName.trim() || null,
      };
      return student
        ? updateStudent(student.id, student.version, names)
        : createStudent({ ...names, groupId, fromDate: todayKyiv() });
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['group', groupId] });
      await queryClient.invalidateQueries({ queryKey: ['groups'] });
      onClose();
    },
  });
  const valid = lastName.trim() !== '' && firstName.trim() !== '';

  return (
    <Dialog open onOpenChange={useClose(onClose)}>
      <DialogContent title={student ? uk.common.edit : g.addStudent}>
        <form
          className="flex flex-col gap-16"
          onSubmit={(e) => {
            e.preventDefault();
            if (valid) save.mutate();
          }}
        >
          <Field label={g.lastName}>
            {(c) => (
              <Input
                {...c}
                autoFocus
                value={lastName}
                onChange={(e) => {
                  setLastName(e.target.value);
                }}
              />
            )}
          </Field>
          <Field label={g.firstName}>
            {(c) => (
              <Input
                {...c}
                value={firstName}
                onChange={(e) => {
                  setFirstName(e.target.value);
                }}
              />
            )}
          </Field>
          <Field label={g.middleName}>
            {(c) => (
              <Input
                {...c}
                value={middleName}
                onChange={(e) => {
                  setMiddleName(e.target.value);
                }}
              />
            )}
          </Field>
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

export function SubgroupDialog({
  group,
  subgroup,
  onClose,
}: {
  group: GroupDetailDto;
  subgroup?: SubgroupDto;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const [name, setName] = useState(subgroup?.name ?? '');
  const [members, setMembers] = useState(new Set(subgroup?.enrollmentIds ?? []));
  const active = group.enrollments.filter((e) => e.status === 'ACTIVE');

  const save = useMutation({
    mutationFn: () =>
      subgroup
        ? updateSubgroup(subgroup.id, subgroup.version, {
            name: name.trim(),
            enrollmentIds: [...members],
          })
        : createSubgroup(group.id, name.trim(), [...members]),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['group', group.id] });
      onClose();
    },
  });

  return (
    <Dialog open onOpenChange={useClose(onClose)}>
      <DialogContent title={subgroup ? uk.common.edit : g.addSubgroup}>
        <form
          className="flex flex-col gap-16"
          onSubmit={(e) => {
            e.preventDefault();
            if (name.trim() !== '') save.mutate();
          }}
        >
          <Field label={g.subgroupName}>
            {(c) => (
              <Input
                {...c}
                autoFocus
                placeholder="1 підгрупа"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                }}
              />
            )}
          </Field>
          <fieldset className="m-0 flex max-h-[320px] flex-col gap-4 overflow-y-auto border-0 p-0">
            <legend className="mb-8 text-label">{g.subgroupMembers}</legend>
            {active.map((e) => (
              <Checkbox
                key={e.id}
                checked={members.has(e.id)}
                label={`${e.student.lastName} ${e.student.firstName}`}
                onCheckedChange={(checked) => {
                  const copy = new Set(members);
                  if (checked === true) copy.add(e.id);
                  else copy.delete(e.id);
                  setMembers(copy);
                }}
              />
            ))}
          </fieldset>
          <ErrorText error={save.error} />
          <DialogFooter>
            <DialogClose asChild>
              <Button type="button">{uk.common.cancel}</Button>
            </DialogClose>
            <Button
              type="submit"
              variant="primary"
              disabled={name.trim() === ''}
              loading={save.isPending}
            >
              {uk.common.save}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** Імпорт списку студентів: вставка тексту → попередній перегляд з помилками → запис. */
export function ImportDialog({ groupId, onClose }: { groupId: string; onClose: () => void }) {
  const queryClient = useQueryClient();
  const [text, setText] = useState('');
  const [fromDate, setFromDate] = useState(todayKyiv());
  const [preview, setPreview] = useState<ImportStudentsResult | null>(null);

  const run = useMutation({
    mutationFn: (dryRun: boolean) => importStudents({ groupId, fromDate, text, dryRun }),
    onSuccess: async (result) => {
      setPreview(result);
      if (!result.dryRun) {
        await queryClient.invalidateQueries({ queryKey: ['groups'] });
        await queryClient.invalidateQueries({ queryKey: ['group', groupId] });
        await queryClient.invalidateQueries({ queryKey: ['students'] });
      }
    },
  });

  const fresh = preview?.rows.filter((r) => !r.duplicate).length ?? 0;
  const committed = preview !== null && !preview.dryRun;

  return (
    <Dialog open onOpenChange={useClose(onClose)}>
      <DialogContent title={g.import} className="max-w-[720px]">
        <p className="m-0 text-body-sm text-ink-muted">{g.importHint}</p>
        <Field label={g.import} className="mt-12">
          {(c) => (
            <Textarea
              {...c}
              rows={6}
              placeholder={g.importPlaceholder}
              value={text}
              disabled={committed}
              onChange={(e) => {
                setText(e.target.value);
                setPreview(null);
              }}
            />
          )}
        </Field>
        <Field label={g.importDate} className="mt-12 max-w-[220px]">
          {(c) => (
            <Input
              {...c}
              type="date"
              value={fromDate}
              onChange={(e) => {
                setFromDate(e.target.value);
              }}
            />
          )}
        </Field>
        <div className="mt-12 flex flex-col gap-8">
          <ErrorText error={run.error} />
          {preview && preview.errors.length > 0 ? (
            <p role="alert" className="m-0 text-body-sm font-semibold text-danger-fg">
              {g.importErrors}:{' '}
              {preview.errors
                .map((e) => `${g.importLine} ${String(e.line)}: «${e.text}»`)
                .join('; ')}
            </p>
          ) : null}
          {preview && preview.rows.length === 0 && preview.errors.length === 0 ? (
            <p role="status" className="m-0 text-body-sm font-semibold text-warning-fg">
              {g.importNoRows}
            </p>
          ) : null}
          {committed ? (
            <p role="status" className="m-0 text-body-sm font-semibold text-success-fg">
              {g.importResult}: {preview.created}
            </p>
          ) : null}
          {preview && preview.rows.length > 0 && !committed ? (
            <TableWrap className="max-h-[260px]">
              <Table>
                <thead>
                  <tr>
                    <Th>№</Th>
                    <Th className="text-left">{g.lastName}</Th>
                    <Th className="text-left">{g.firstName}</Th>
                    <Th className="text-left">{g.middleName}</Th>
                    <Th />
                  </tr>
                </thead>
                <tbody>
                  {preview.rows.map((r, i) => (
                    <tr key={i} className={r.duplicate ? 'opacity-60' : undefined}>
                      <Td>{i + 1}</Td>
                      <Td className="text-left">{r.lastName}</Td>
                      <Td className="text-left">{r.firstName}</Td>
                      <Td className="text-left">{r.middleName ?? uk.common.none}</Td>
                      <Td>
                        {r.duplicate ? <Badge tone="warning">{g.importDuplicate}</Badge> : null}
                      </Td>
                    </tr>
                  ))}
                </tbody>
              </Table>
            </TableWrap>
          ) : null}
        </div>
        <DialogFooter>
          <Button onClick={onClose}>{committed ? uk.common.done : uk.common.cancel}</Button>
          {!committed ? (
            <>
              <Button
                disabled={text.trim() === ''}
                loading={run.isPending && run.variables}
                onClick={() => {
                  run.mutate(true);
                }}
              >
                {g.importCheck}
              </Button>
              <Button
                variant="primary"
                disabled={!preview || preview.errors.length > 0 || fresh === 0}
                loading={run.isPending && !run.variables}
                onClick={() => {
                  run.mutate(false);
                }}
              >
                {g.importRun} {fresh > 0 ? `(${String(fresh)})` : ''}
              </Button>
            </>
          ) : null}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
