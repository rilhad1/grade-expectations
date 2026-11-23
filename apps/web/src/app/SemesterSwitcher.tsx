import { useEffect } from 'react';

import { Select } from '../design-system';
import { uk } from '../shared/i18n/uk';

import { semesterLabel } from './semesterLabel';
import { useSemesterStore } from './semesterStore';
import { useCurrentSemester } from './useCurrentSemester';

/** Перемикач семестру: групи за навчальним роком, архівні й поточний позначені словом. */
export function SemesterSwitcher({ className }: { className?: string }) {
  const { semester, semesters, years } = useCurrentSemester();
  const setSemesterId = useSemesterStore((s) => s.setSemesterId);

  // Якщо збережений семестр зник, оновлюємо вибір на фактичний
  useEffect(() => {
    if (semester) setSemesterId(semester.id);
  }, [semester, setSemesterId]);

  if (!semester) return null;
  const yearIds = [...new Set(semesters.map((s) => s.academicYearId))];

  return (
    <Select
      aria-label={uk.header.semester}
      value={semester.id}
      onChange={(e) => {
        setSemesterId(e.target.value);
      }}
      className={className ?? 'min-h-control-dense !w-auto text-body-sm'}
    >
      {yearIds.map((yearId) => (
        <optgroup key={yearId} label={years.find((y) => y.id === yearId)?.title ?? ''}>
          {semesters
            .filter((s) => s.academicYearId === yearId)
            .map((s) => (
              <option key={s.id} value={s.id}>
                {semesterLabel(s, years)}
                {s.status === 'ACTIVE'
                  ? ` · ${uk.header.current}`
                  : s.status === 'CLOSED'
                    ? ` · ${uk.header.archived}`
                    : ''}
              </option>
            ))}
        </optgroup>
      ))}
    </Select>
  );
}
