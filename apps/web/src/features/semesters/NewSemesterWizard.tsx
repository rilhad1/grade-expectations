import { LAST_COURSE, promoteGroupName } from '@ge/domain';
import type {
  AcademicYearDto,
  CloneSemesterResult,
  GroupDto,
  PromoteGroupsResult,
  SemesterFullDto,
} from '@ge/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { useState } from 'react';

import { q } from '../../api/queries';
import { semesterLabel } from '../../app/semesterLabel';
import {
  Button,
  Checkbox,
  Dialog,
  DialogContent,
  DialogFooter,
  Field,
  Select,
} from '../../design-system';
import { cx } from '../../design-system/cx';
import { IconCheck } from '../../design-system/icons';
import { ErrorText } from '../../shared/ErrorText';
import { uk } from '../../shared/i18n/uk';

import { SemesterForm } from './SemesterFields';
import { cloneSemester, createSemesterFromForm, promoteGroups } from './api';
import { emptySemesterValues, type SemesterFormValues } from './semesterForm';

const w = uk.semesters.wizard;

function Note({ tone, children }: { tone: 'success' | 'warning' | 'info'; children: string }) {
  const cls = {
    success: 'bg-success-bg text-success-fg',
    warning: 'bg-warning-bg text-warning-fg',
    info: 'bg-info-bg text-info-fg',
  }[tone];
  return (
    <p role="status" className={cx('m-0 rounded-md p-12 text-body-sm font-semibold', cls)}>
      {children}
    </p>
  );
}

/** Крок 2: переведення груп з попереднього навчального року. */
function GroupsStep({
  semester,
  years,
  onResult,
  result,
}: {
  semester: SemesterFullDto;
  years: readonly AcademicYearDto[];
  onResult: (r: PromoteGroupsResult) => void;
  result: PromoteGroupsResult | null;
}) {
  const queryClient = useQueryClient();
  const candidates = years.filter((y) => y.id !== semester.academicYearId);
  const [sourceYearId, setSourceYearId] = useState(candidates.at(-1)?.id ?? '');
  const groups = useQuery({ ...q.groups(sourceYearId), enabled: sourceYearId !== '' });
  const [selected, setSelected] = useState<Set<string> | null>(null);
  const items: GroupDto[] = groups.data ?? [];
  // За замовчуванням вибрано всі групи, у назві яких можна підняти курс; випускний (4) курс не переводиться
  const nextName = (g: GroupDto) => (g.course >= LAST_COURSE ? null : promoteGroupName(g.name));
  const chosen = selected ?? new Set(items.filter((g) => nextName(g) !== null).map((g) => g.id));

  const promote = useMutation({
    mutationFn: () => promoteGroups(semester.academicYearId, [...chosen]),
    onSuccess: async (r) => {
      onResult(r);
      await queryClient.invalidateQueries({ queryKey: ['groups'] });
    },
  });

  if (candidates.length === 0) return <Note tone="info">{w.sameYear}</Note>;

  return (
    <div className="flex flex-col gap-12">
      <p className="m-0 text-body-sm text-ink-muted">{w.stepGroupsHint}</p>
      <Field label={w.sourceYear} className="max-w-[260px]">
        {(c) => (
          <Select
            {...c}
            value={sourceYearId}
            onChange={(e) => {
              setSourceYearId(e.target.value);
              setSelected(null);
            }}
          >
            {candidates.map((y) => (
              <option key={y.id} value={y.id}>
                {y.title}
              </option>
            ))}
          </Select>
        )}
      </Field>
      {items.length === 0 && !groups.isPending ? <Note tone="info">{w.noGroups}</Note> : null}
      <div className="flex flex-col gap-4">
        {items.map((g) => {
          const next = nextName(g);
          return (
            <Checkbox
              key={g.id}
              checked={chosen.has(g.id)}
              disabled={next === null}
              label={`${g.name} → ${next?.name ?? '—'} (${String(g.studentCount)})`}
              onCheckedChange={(checked) => {
                const copy = new Set(chosen);
                if (checked === true) copy.add(g.id);
                else copy.delete(g.id);
                setSelected(copy);
              }}
            />
          );
        })}
      </div>
      <div>
        <Button
          disabled={chosen.size === 0}
          loading={promote.isPending}
          onClick={() => {
            promote.mutate();
          }}
        >
          {w.promote}
        </Button>
      </div>
      <ErrorText error={promote.error} />
      {result ? (
        <Note tone="success">
          {`${w.promoted}: ${String(result.promoted.length)}${
            result.skipped.length > 0 ? ` · ${w.skipped}: ${String(result.skipped.length)}` : ''
          }`}
        </Note>
      ) : null}
    </div>
  );
}

/** Крок 3: копіювання навантаження й шаблону розкладу. */
function LoadsStep({
  semester,
  semesters,
  years,
  result,
  onResult,
}: {
  semester: SemesterFullDto;
  semesters: readonly SemesterFullDto[];
  years: readonly AcademicYearDto[];
  result: CloneSemesterResult | null;
  onResult: (r: CloneSemesterResult) => void;
}) {
  const queryClient = useQueryClient();
  const sources = semesters.filter((s) => s.id !== semester.id);
  const [sourceId, setSourceId] = useState(
    sources.find((s) => s.number === semester.number)?.id ?? sources[0]?.id ?? '',
  );

  const clone = useMutation({
    mutationFn: () => cloneSemester(semester.id, sourceId),
    onSuccess: async (r) => {
      onResult(r);
      await queryClient.invalidateQueries({ queryKey: ['loads'] });
    },
  });

  return (
    <div className="flex flex-col gap-12">
      <p className="m-0 text-body-sm text-ink-muted">{w.stepLoadsHint}</p>
      <Field label={w.sourceSemester} className="max-w-[300px]">
        {(c) => (
          <Select
            {...c}
            value={sourceId}
            onChange={(e) => {
              setSourceId(e.target.value);
            }}
          >
            {sources.map((s) => (
              <option key={s.id} value={s.id}>
                {semesterLabel(s, years)}
              </option>
            ))}
          </Select>
        )}
      </Field>
      <div>
        <Button
          disabled={sourceId === '' || result !== null}
          loading={clone.isPending}
          onClick={() => {
            clone.mutate();
          }}
        >
          {w.clone}
        </Button>
      </div>
      <ErrorText error={clone.error} />
      {result ? (
        <Note tone="success">
          {`${w.copiedLoads}: ${String(result.copiedLoads)} · ${w.copiedSlots}: ${String(result.copiedSlots)}`}
        </Note>
      ) : null}
    </div>
  );
}

/** Крок за кроком: чернетка семестру → переведення груп → копіювання навантаження. */
export function NewSemesterWizard({
  onClose,
  years,
  semesters,
}: {
  onClose: () => void;
  years: readonly AcademicYearDto[];
  semesters: readonly SemesterFullDto[];
}) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [values, setValues] = useState<SemesterFormValues>(() => emptySemesterValues(years));
  const [created, setCreated] = useState<SemesterFullDto | null>(null);
  const [promoted, setPromoted] = useState<PromoteGroupsResult | null>(null);
  const [cloned, setCloned] = useState<CloneSemesterResult | null>(null);

  const create = useMutation({
    mutationFn: () => createSemesterFromForm(values),
    onSuccess: async (semester) => {
      setCreated(semester);
      setStep(1);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['semesters'] }),
        queryClient.invalidateQueries({ queryKey: ['years'] }),
      ]);
    },
  });

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent wide title={w.title}>
        <ol aria-label={w.title} className="m-0 flex list-none flex-wrap gap-8 p-0">
          {w.steps.map((label, i) => (
            <li
              key={label}
              aria-current={i === step ? 'step' : undefined}
              className={cx(
                'inline-flex items-center gap-4 rounded-pill px-12 py-4 text-body-sm',
                i === step
                  ? 'bg-accent font-semibold text-on-accent'
                  : i < step
                    ? 'bg-success-bg text-success-fg'
                    : 'bg-surface-sunken text-ink-muted',
              )}
            >
              {i < step ? <IconCheck size={14} aria-hidden /> : null}
              {i + 1}. {label}
            </li>
          ))}
        </ol>

        {step === 0 ? (
          <>
            <p className="m-0 text-body-sm text-ink-muted">{w.stepDatesHint}</p>
            <SemesterForm values={values} onChange={setValues} years={years} />
            <ErrorText error={create.error} />
          </>
        ) : null}
        {step === 1 && created ? (
          <GroupsStep semester={created} years={years} onResult={setPromoted} result={promoted} />
        ) : null}
        {step === 2 && created ? (
          <LoadsStep
            semester={created}
            semesters={semesters}
            years={years}
            result={cloned}
            onResult={setCloned}
          />
        ) : null}
        {step === 3 ? (
          <div className="flex flex-col gap-8">
            <Note tone="success">{w.summary}</Note>
            {cloned ? (
              <>
                <p className="m-0">
                  {w.copiedLoads}: {cloned.copiedLoads}
                </p>
                <p className="m-0">
                  {w.copiedSlots}: {cloned.copiedSlots}
                </p>
                {cloned.skipped.length > 0 ? (
                  <Note tone="warning">
                    {`${w.skipped}: ${String(cloned.skipped.length)} (${[
                      ...new Set(cloned.skipped.map((s) => w.skipReason[s.reason])),
                    ].join(', ')})`}
                  </Note>
                ) : null}
              </>
            ) : null}
          </div>
        ) : null}

        <DialogFooter>
          {step === 3 ? (
            <>
              <Button
                onClick={() => {
                  onClose();
                  void navigate({ to: '/admin/schedule-builder' });
                }}
              >
                {w.openBuilder}
              </Button>
              <Button variant="primary" onClick={onClose}>
                {uk.common.done}
              </Button>
            </>
          ) : (
            <>
              <Button onClick={onClose}>{uk.common.close}</Button>
              {step === 0 ? (
                <Button
                  variant="primary"
                  loading={create.isPending}
                  onClick={() => {
                    create.mutate();
                  }}
                >
                  {uk.common.next}
                </Button>
              ) : (
                <Button
                  variant="primary"
                  onClick={() => {
                    setStep(step + 1);
                  }}
                >
                  {uk.common.next}
                </Button>
              )}
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
