import type { AcademicYearDto, SemesterFullDto } from '@ge/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';

import { Button, Dialog, DialogClose, DialogContent, DialogFooter } from '../../design-system';
import { ErrorText } from '../../shared/ErrorText';
import { uk } from '../../shared/i18n/uk';

import { SemesterForm } from './SemesterFields';
import { createSemesterFromForm, updateSemesterFromForm } from './api';
import { emptySemesterValues, valuesFromSemester, type SemesterFormValues } from './semesterForm';

/** Створення або редагування семестру (разом із періодами). */
export function SemesterDialog({
  onClose,
  years,
  semester,
}: {
  onClose: () => void;
  years: readonly AcademicYearDto[];
  semester?: SemesterFullDto;
}) {
  const queryClient = useQueryClient();
  const [values, setValues] = useState<SemesterFormValues>(() =>
    semester ? valuesFromSemester(semester) : emptySemesterValues(years),
  );

  const save = useMutation({
    mutationFn: () =>
      semester ? updateSemesterFromForm(semester, values) : createSemesterFromForm(values),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['semesters'] }),
        queryClient.invalidateQueries({ queryKey: ['years'] }),
      ]);
      onClose();
    },
  });

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent
        wide
        title={semester ? uk.semesters.editSemester : uk.semesters.createSemester}
      >
        <SemesterForm
          values={values}
          onChange={setValues}
          years={years}
          editing={semester !== undefined}
        />
        <ErrorText error={save.error} />
        <DialogFooter>
          <DialogClose asChild>
            <Button>{uk.common.cancel}</Button>
          </DialogClose>
          <Button
            variant="primary"
            loading={save.isPending}
            onClick={() => {
              save.mutate();
            }}
          >
            {uk.common.save}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
