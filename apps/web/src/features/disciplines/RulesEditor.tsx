import type { GradingRules, LoadDto } from '@ge/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { saveRules } from '../../api/teaching';
import { Button, Field, Input, Select } from '../../design-system';
import { IconMinus, IconPlus } from '../../design-system/icons';
import { uk } from '../../shared/i18n/uk';

import { WEIGHT_KINDS, weightsFromForm } from './rulesModel';

const d = uk.disciplines;
const SCALES = ['TWELVE', 'FIVE', 'HUNDRED', 'PASS_FAIL'] as const;

/** Числове поле з кнопками «−» і «+» (межі та крок задає викликач). */
function NumberStepper({
  label,
  value,
  onChange,
  min,
  max,
  step = 1,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  min: number;
  max: number;
  step?: number;
}) {
  const n = Number(value);
  const bump = (delta: number) => {
    const base = Number.isFinite(n) ? n : 0;
    onChange(String(Math.min(max, Math.max(min, base + delta))));
  };
  return (
    <Field label={label}>
      {(c) => (
        <div className="flex items-center gap-8">
          <Button
            iconOnly
            icon={IconMinus}
            aria-label={`${label}: −`}
            disabled={n <= min}
            onClick={() => {
              bump(-step);
            }}
          />
          <Input
            {...c}
            type="number"
            min={min}
            max={max}
            step={step}
            value={value}
            className="text-center"
            onChange={(e) => {
              onChange(e.target.value);
            }}
          />
          <Button
            iconOnly
            icon={IconPlus}
            aria-label={`${label}: +`}
            disabled={n >= max}
            onClick={() => {
              bump(step);
            }}
          />
        </div>
      )}
    </Field>
  );
}

/** Правила оцінювання навантаження: шкала, ваги типів оцінок, пороги «н/а». */
export function RulesEditor({ load }: { load: LoadDto }) {
  const queryClient = useQueryClient();
  const r = load.gradingRules;
  const [scale, setScale] = useState<GradingRules['scale']>(r.scale);
  const [weights, setWeights] = useState<Record<(typeof WEIGHT_KINDS)[number], string>>({
    ORAL: String(r.weights.ORAL ?? ''),
    PRACTICE: String(r.weights.PRACTICE ?? ''),
    LAB: String(r.weights.LAB ?? ''),
    TEST: String(r.weights.TEST ?? ''),
  });
  const [minGrades, setMinGrades] = useState(String(r.minGrades));
  const [maxAbsence, setMaxAbsence] = useState(String(r.maxUnexcusedAbsencePercent));
  const [missed, setMissed] = useState<GradingRules['missedTest']>(r.missedTest);

  const next: GradingRules = {
    scale,
    weights: weightsFromForm(weights),
    minGrades: Number(minGrades),
    maxUnexcusedAbsencePercent: Number(maxAbsence),
    rounding: 'HALF_UP',
    missedTest: missed,
  };
  const valid =
    Number.isInteger(next.minGrades) &&
    next.minGrades >= 0 &&
    next.maxUnexcusedAbsencePercent >= 0 &&
    next.maxUnexcusedAbsencePercent <= 100;

  const save = useMutation({
    mutationFn: () => saveRules(load.id, next),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['loads'] });
      await queryClient.invalidateQueries({ queryKey: ['gradebook'] });
    },
  });

  return (
    <div className="flex flex-col gap-16">
      <Field label={d.scale}>
        {(c) => (
          <Select
            {...c}
            value={scale}
            onChange={(e) => {
              save.reset();
              setScale(SCALES.find((s) => s === e.target.value) ?? 'TWELVE');
            }}
          >
            {SCALES.map((s) => (
              <option key={s} value={s}>
                {d.scales[s]}
              </option>
            ))}
          </Select>
        )}
      </Field>
      <fieldset className="m-0 border-0 p-0">
        <legend className="mb-8 p-0 text-label">{d.weights}</legend>
        <div className="grid grid-cols-2 gap-12">
          {WEIGHT_KINDS.map((k) => (
            <Field key={k} label={uk.lesson.gradeKinds[k]} className="min-w-0">
              {(c) => (
                <Input
                  {...c}
                  inputMode="decimal"
                  value={weights[k]}
                  onChange={(e) => {
                    save.reset();
                    setWeights({ ...weights, [k]: e.target.value });
                  }}
                />
              )}
            </Field>
          ))}
        </div>
      </fieldset>
      <NumberStepper
        label={d.minGrades}
        value={minGrades}
        onChange={setMinGrades}
        min={0}
        max={50}
      />
      <NumberStepper
        label={d.maxAbsence}
        value={maxAbsence}
        onChange={setMaxAbsence}
        min={0}
        max={100}
        step={5}
      />
      <Field label={d.missedTest}>
        {(c) => (
          <Select
            {...c}
            value={missed}
            onChange={(e) => {
              setMissed(e.target.value === 'ZERO' ? 'ZERO' : 'IGNORE');
            }}
          >
            <option value="IGNORE">{d.missedIgnore}</option>
            <option value="ZERO">{d.missedZero}</option>
          </Select>
        )}
      </Field>
      <p className="m-0 rounded-md bg-surface-sunken px-16 py-12 text-body-sm text-ink-muted">
        {d.rulesSummary(next.minGrades, next.maxUnexcusedAbsencePercent)}
      </p>
      {save.error ? (
        <p role="alert" className="m-0 text-body-sm font-semibold text-danger-fg">
          {save.error.message}
        </p>
      ) : null}
      {save.isSuccess ? (
        <p role="status" className="m-0 text-body-sm font-semibold text-success-fg">
          {d.rulesSaved}
        </p>
      ) : null}
      <div>
        <Button
          variant="primary"
          disabled={!valid}
          loading={save.isPending}
          onClick={() => {
            save.mutate();
          }}
        >
          {d.saveRules}
        </Button>
      </div>
    </div>
  );
}
