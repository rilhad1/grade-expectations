import type { AcademicYearDto } from '@ge/shared';

import { Field, Input, Select } from '../../design-system';
import { uk } from '../../shared/i18n/uk';

import { PeriodsEditor } from './PeriodsEditor';
import { suggestYearTitle, type SemesterFormValues } from './semesterForm';

export function SemesterForm({
  values,
  onChange,
  years,
  editing = false,
}: {
  values: SemesterFormValues;
  onChange: (values: SemesterFormValues) => void;
  years: readonly AcademicYearDto[];
  /** При редагуванні рік і номер семестру не змінюються. */
  editing?: boolean;
}) {
  const set = <K extends keyof SemesterFormValues>(key: K, value: SemesterFormValues[K]) => {
    onChange({ ...values, [key]: value });
  };
  const s = uk.semesters;

  return (
    <div className="flex flex-col gap-16">
      {!editing ? (
        <div className="flex flex-wrap gap-12">
          <Field label={s.year} className="min-w-[200px] flex-1">
            {(c) => (
              <Select
                {...c}
                value={values.yearId}
                onChange={(e) => {
                  set('yearId', e.target.value);
                }}
              >
                {years.map((y) => (
                  <option key={y.id} value={y.id}>
                    {y.title}
                  </option>
                ))}
                <option value="new">{s.newYear}</option>
              </Select>
            )}
          </Field>
          <Field label={s.number} className="w-[160px]">
            {(c) => (
              <Select
                {...c}
                value={values.number}
                onChange={(e) => {
                  set('number', Number(e.target.value) === 2 ? 2 : 1);
                }}
              >
                <option value={1}>I</option>
                <option value={2}>II</option>
              </Select>
            )}
          </Field>
        </div>
      ) : null}

      {values.yearId === 'new' && !editing ? (
        <div className="flex flex-wrap gap-12">
          <Field label={s.yearTitle} className="min-w-[160px] flex-1">
            {(c) => (
              <Input
                {...c}
                placeholder={suggestYearTitle(values.startDate)}
                value={values.newYearTitle}
                onChange={(e) => {
                  set('newYearTitle', e.target.value);
                }}
              />
            )}
          </Field>
          <Field label={`${s.year}: ${s.startDate.toLowerCase()}`} className="flex-1">
            {(c) => (
              <Input
                {...c}
                type="date"
                value={values.newYearStart}
                onChange={(e) => {
                  set('newYearStart', e.target.value);
                }}
              />
            )}
          </Field>
          <Field label={`${s.year}: ${s.endDate.toLowerCase()}`} className="flex-1">
            {(c) => (
              <Input
                {...c}
                type="date"
                value={values.newYearEnd}
                onChange={(e) => {
                  set('newYearEnd', e.target.value);
                }}
              />
            )}
          </Field>
        </div>
      ) : null}

      <div className="flex flex-wrap gap-12">
        <Field label={s.startDate} className="flex-1">
          {(c) => (
            <Input
              {...c}
              type="date"
              value={values.startDate}
              onChange={(e) => {
                set('startDate', e.target.value);
              }}
            />
          )}
        </Field>
        <Field label={s.endDate} className="flex-1">
          {(c) => (
            <Input
              {...c}
              type="date"
              value={values.endDate}
              onChange={(e) => {
                set('endDate', e.target.value);
              }}
            />
          )}
        </Field>
      </div>

      <div className="flex flex-wrap gap-12">
        <Field label={s.firstWeek} className="flex-1">
          {(c) => (
            <Select
              {...c}
              value={values.firstWeekParity}
              onChange={(e) => {
                set('firstWeekParity', e.target.value === 'BOTTOM' ? 'BOTTOM' : 'TOP');
              }}
            >
              <option value="TOP">{s.top}</option>
              <option value="BOTTOM">{s.bottom}</option>
            </Select>
          )}
        </Field>
        <Field label={s.parityAfterBreak} className="flex-1">
          {(c) => (
            <Select
              {...c}
              value={values.parityAfterBreak}
              onChange={(e) => {
                set('parityAfterBreak', e.target.value === 'RESTART' ? 'RESTART' : 'CONTINUE');
              }}
            >
              <option value="CONTINUE">{s.continue}</option>
              <option value="RESTART">{s.restart}</option>
            </Select>
          )}
        </Field>
      </div>

      <PeriodsEditor
        value={values.periods}
        onChange={(periods) => {
          set('periods', periods);
        }}
      />
    </div>
  );
}
