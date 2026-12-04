import type { MeResponse } from '@ge/shared';
import { useRouterState } from '@tanstack/react-router';
import type { ReactNode } from 'react';

import { Badge, ToastProvider, ToastViewport, TooltipProvider } from '../design-system';
import { uk } from '../shared/i18n/uk';

import { AppSidebar } from './AppSidebar';
import { MobileTabBar } from './MobileTabBar';
import { SemesterSwitcher } from './SemesterSwitcher';
import { SyncIndicator } from './SyncIndicator';
import { SyncToasts } from './SyncToasts';
import { WeekBadge } from './WeekBadge';
import { navFor } from './nav';
import { resolveActiveRole, useRoleStore } from './roleStore';
import { useSidebarStore } from './sidebarStore';
import { useCurrentSemester } from './useCurrentSemester';
import { useIsWide } from './useIsWide';
import { usePendingRequests } from './usePendingRequests';

/**
 * Оболонка. Ноутбук: бічне меню 232 px (згортається до 64) і верхня панель 56 px з тижнем, семестром
 * і станом синхронізації. Телефон: тонка смуга стану зверху й нижня панель на 4 розділи; на екрані
 * заняття (`/lessons/...`) вони ховаються, там власна шапка.
 */
export function AppShell({
  me,
  onLogout,
  children,
}: {
  me: MeResponse;
  onLogout: () => void;
  children: ReactNode;
}) {
  const preferred = useRoleStore((s) => s.preferredRole);
  const role = resolveActiveRole(me.roles, preferred);
  const items = navFor(role);
  const requestsCount = usePendingRequests(role === 'MODERATOR');
  const { semester } = useCurrentSemester();
  const path = useRouterState({ select: (s) => s.location.pathname });
  const wide = useIsWide();
  const storedCollapsed = useSidebarStore((s) => s.collapsed);
  const setCollapsed = useSidebarStore((s) => s.setCollapsed);
  const collapsed = storedCollapsed ?? !wide;
  const bare = path.startsWith('/lessons/');
  const archived = semester?.status === 'CLOSED';

  return (
    <TooltipProvider>
      <ToastProvider>
        <div className="min-h-screen bg-bg font-sans text-body text-ink md:flex">
          <AppSidebar
            me={me}
            items={items}
            requestsCount={requestsCount}
            collapsed={collapsed}
            onToggle={() => {
              setCollapsed(!collapsed);
            }}
            onLogout={onLogout}
          />
          <div className="flex min-w-0 flex-1 flex-col">
            <header className="sticky top-0 z-header hidden h-header-h items-center gap-12 border-b border-border bg-surface px-24 md:flex">
              <span className="flex-1" />
              {archived ? <Badge tone="warning">{uk.header.archive}</Badge> : null}
              <WeekBadge semester={semester} />
              <SemesterSwitcher />
              <SyncIndicator />
            </header>
            {bare ? null : (
              <div className="flex items-center justify-between gap-8 border-b border-border bg-surface px-16 py-8 md:hidden">
                {archived ? (
                  <Badge tone="warning">{uk.header.archive}</Badge>
                ) : (
                  <WeekBadge semester={semester} />
                )}
                <SyncIndicator compact />
              </div>
            )}
            <main
              className={
                bare
                  ? 'min-w-0 flex-1 p-16 md:p-24'
                  : 'min-w-0 flex-1 p-16 pb-[96px] md:p-24 md:pb-24 lg:px-32'
              }
            >
              {children}
            </main>
          </div>
          {bare ? null : <MobileTabBar />}
        </div>
        <SyncToasts />
        <ToastViewport />
      </ToastProvider>
    </TooltipProvider>
  );
}
