import { pageOf, rescheduleRequestDtoSchema } from '@ge/shared';
import { useQuery } from '@tanstack/react-query';

import { get } from '../api/http';

/** Кількість запитів на перенесення, що чекають рішення (для лічильника в меню деканату). */
export function usePendingRequests(enabled: boolean): number {
  const { data } = useQuery({
    queryKey: ['requests', 'pending-count'],
    queryFn: () =>
      get('/reschedule-requests?status=PENDING&limit=200', pageOf(rescheduleRequestDtoSchema)),
    enabled,
    refetchInterval: 60_000,
  });
  return data?.items.length ?? 0;
}
