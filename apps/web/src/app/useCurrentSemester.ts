import { useQuery } from '@tanstack/react-query';

import { q } from '../api/queries';

import { pickSemester, useSemesterStore } from './semesterStore';

/** Поточний семестр із шапки: збережений → активний → найновіший. */
export function useCurrentSemester() {
  const semesters = useQuery(q.semesters());
  const years = useQuery(q.years());
  const storedId = useSemesterStore((s) => s.semesterId);
  const semester = pickSemester(semesters.data ?? [], storedId);
  return {
    semester,
    semesters: semesters.data ?? [],
    years: years.data ?? [],
    isPending: semesters.isPending,
  };
}
