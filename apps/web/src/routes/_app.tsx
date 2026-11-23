import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Outlet, createFileRoute, redirect, useNavigate } from '@tanstack/react-router';
import { useEffect } from 'react';

import { authClient } from '../api/authClient';
import { UnauthenticatedError, fetchMe } from '../api/me';
import { AppShell } from '../app/AppShell';
import { useLogout } from '../app/useLogout';
import { EmptyState, Skeleton } from '../design-system';
import { getMeta } from '../offline/db';
import { bindUser, setOnSynced, startSync } from '../offline/sync';
import { uk } from '../shared/i18n/uk';

/** Усі захищені сторінки живуть під цим layout: без сесії — перенаправлення на вхід. */
export const Route = createFileRoute('/_app')({
  beforeLoad: async () => {
    // Без мережі getSession() кидає TypeError: це теж «немає зв'язку», а не помилка маршруту
    const result = await authClient.getSession().catch(() => null);
    if (result?.data) return;
    const error = result?.error ?? null;
    // Без зв'язку сесію не перевірити: пускаємо, якщо на пристрої є профіль останнього входу
    const offline =
      result === null ||
      !navigator.onLine ||
      error === null ||
      !error.status ||
      error.status >= 502;
    if (offline && (await getMeta('cache:me')) !== undefined) return;
    throw redirect({ to: '/login' });
  },
  component: AppLayout,
});

function AppLayout() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const logout = useLogout();
  const {
    data: me,
    error,
    isPending,
  } = useQuery({ queryKey: ['me'], queryFn: fetchMe, retry: false });

  const userId = me?.user.id;
  useEffect(() => {
    if (userId === undefined) return;
    setOnSynced(() => {
      void queryClient.invalidateQueries({ queryKey: ['lesson'] });
      void queryClient.invalidateQueries({ queryKey: ['today'] });
      void queryClient.invalidateQueries({ queryKey: ['gradebook'] });
    });
    let stop: (() => void) | undefined;
    let cancelled = false;
    void bindUser(userId).then(() => {
      if (!cancelled) stop = startSync();
    });
    return () => {
      cancelled = true;
      stop?.();
    };
  }, [userId, queryClient]);

  const unauthenticated = error instanceof UnauthenticatedError;
  useEffect(() => {
    if (unauthenticated) void navigate({ to: '/login' });
  }, [unauthenticated, navigate]);

  if (isPending) {
    return (
      <div role="status" aria-label={uk.common.loading} className="flex flex-col gap-12 p-24">
        <Skeleton className="h-32 w-[240px]" />
        <Skeleton className="h-[160px]" />
      </div>
    );
  }
  if (me === undefined) {
    return (
      <div className="p-24">
        <EmptyState tone="error" title={uk.common.loadError} />
      </div>
    );
  }

  return (
    <AppShell me={me} onLogout={logout}>
      <Outlet />
    </AppShell>
  );
}
