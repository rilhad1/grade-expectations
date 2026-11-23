import type { GradeEntry, LessonDetailDto, RosterEntry } from '@ge/shared';
import { useState } from 'react';

import {
  Button,
  Dialog,
  DialogContent,
  DialogFooter,
  Field,
  GradeChip,
  Input,
  SegmentedControl,
} from '../../design-system';
import { cx } from '../../design-system/cx';
import { uk } from '../../shared/i18n/uk';

import { gradeLabel, isValidGrade, keypadValues, scaleRange } from './model';

type Kind = GradeEntry['kind'];
const KINDS: Kind[] = ['ORAL', 'PRACTICE', 'LAB', 'TEST'];
const MAX: Record<LessonDetailDto['scale'], number> = {
  TWELVE: 12,
  FIVE: 5,
  HUNDRED: 100,
  PASS_FAIL: 1,
};

export interface GradeDialogResult {
  kind: Kind;
  value: number;
}

/**
 * Оцінка студенту: тип (усна, практична…) і клавіатура за шкалою дисципліни. Тап по числу зберігає
 * одразу й закриває діалог (оцінка за секунду); для 100-бальної: поле й «Зберегти».
 */
export function GradeDialog({
  student,
  grade,
  scale,
  defaultKind,
  dateLabel,
  onSave,
  onDelete,
  onClose,
}: {
  student: Pick<RosterEntry, 'lastName' | 'firstName'>;
  grade?: GradeEntry | undefined;
  scale: LessonDetailDto['scale'];
  defaultKind: Kind;
  dateLabel: string;
  onSave: (result: GradeDialogResult) => void;
  onDelete?: (() => void) | undefined;
  onClose: () => void;
}) {
  const [kind, setKind] = useState<Kind>(grade?.kind ?? defaultKind);
  const [custom, setCustom] = useState(grade ? String(grade.value) : '');
  const pad = keypadValues(scale);
  const { min, max } = scaleRange[scale];
  const customValue = Number(custom);
  const customValid = custom !== '' && isValidGrade(scale, customValue);

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent
        title={uk.lesson.gradeFor(student.lastName, student.firstName)}
        description={uk.lesson.gradeDate(dateLabel)}
      >
        {grade ? (
          <div className="flex items-center gap-8 text-body-sm text-ink-muted">
            Поточна оцінка: <GradeChip value={grade.value} max={MAX[scale]} />
          </div>
        ) : null}
        <SegmentedControl
          ariaLabel={uk.lesson.gradeKind}
          value={kind}
          onValueChange={setKind}
          options={KINDS.map((k) => ({ value: k, label: uk.lesson.gradeKinds[k] }))}
        />
        {pad ? (
          <div className={cx('grid gap-8', scale === 'TWELVE' ? 'grid-cols-4' : 'grid-cols-5')}>
            {pad.map((n) => (
              <button
                key={n}
                type="button"
                aria-pressed={grade?.value === n}
                onClick={() => {
                  onSave({ kind, value: n });
                }}
                className={cx(
                  'h-[56px] cursor-pointer rounded-md border bg-surface font-sans text-mobile-grade tabular-nums text-ink',
                  'hover:bg-accent-soft focus-visible:outline-none focus-visible:shadow-focus',
                  grade?.value === n ? 'border-2 border-accent' : 'border-border-control',
                )}
              >
                {n}
              </button>
            ))}
          </div>
        ) : scale === 'PASS_FAIL' ? (
          <div className="flex gap-8">
            {[1, 0].map((v) => (
              <Button
                key={v}
                size="touch"
                variant={grade?.value === v ? 'primary' : 'secondary'}
                className="flex-1"
                onClick={() => {
                  onSave({ kind, value: v });
                }}
              >
                {gradeLabel(scale, v) === 'зар.' ? uk.lesson.passed : uk.lesson.failed}
              </Button>
            ))}
          </div>
        ) : (
          <div className="flex items-end gap-8">
            <Field label={`${min}–${max}`} className="flex-1">
              {(c) => (
                <Input
                  {...c}
                  type="number"
                  inputMode="numeric"
                  min={min}
                  max={max}
                  autoFocus
                  value={custom}
                  onChange={(e) => {
                    setCustom(e.target.value);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && customValid) onSave({ kind, value: customValue });
                  }}
                />
              )}
            </Field>
            <Button
              variant="primary"
              disabled={!customValid}
              onClick={() => {
                onSave({ kind, value: customValue });
              }}
            >
              {uk.common.save}
            </Button>
          </div>
        )}
        <DialogFooter>
          {onDelete ? (
            <Button variant="danger" className="mr-auto" onClick={onDelete}>
              {uk.lesson.deleteGrade}
            </Button>
          ) : null}
          <Button onClick={onClose}>{uk.common.cancel}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
