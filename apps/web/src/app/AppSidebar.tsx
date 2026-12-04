import type { MeResponse } from '@ge/shared';
import { Link } from '@tanstack/react-router';

import { Badge, Icon } from '../design-system';
import { cx } from '../design-system/cx';
import { IconChevronLeft, IconChevronRight } from '../design-system/icons';
import { uk } from '../shared/i18n/uk';

import { UserMenu } from './UserMenu';
import type { NavItem } from './nav';

/** Посилання навігації; активний розділ позначено `aria-current="page"` і заливкою. */
export function NavLink({
  item,
  collapsed,
  requestsCount,
}: {
  item: NavItem;
  collapsed: boolean;
  requestsCount: number;
}) {
  const count = item.badge === 'requests' ? requestsCount : 0;
  return (
    <Link
      to={item.to}
      activeOptions={{ exact: item.to === '/' }}
      title={collapsed ? item.label : undefined}
      aria-label={collapsed ? item.label : undefined}
      className={cx(
        'flex min-h-control-default items-center gap-12 rounded-md px-12 font-sans text-body-sm font-semibold text-ink no-underline',
        'hover:bg-accent-soft focus-visible:outline-none focus-visible:shadow-focus',
        'data-[status=active]:bg-accent-soft data-[status=active]:text-accent-ink',
        collapsed && 'justify-center px-0',
      )}
    >
      <Icon as={item.icon} />
      {collapsed ? null : <span className="min-w-0 flex-1 truncate">{item.label}</span>}
      {count > 0 && !collapsed ? <Badge tone="warning">{count}</Badge> : null}
    </Link>
  );
}

/** Бічне меню ноутбука: розділи викладача, блок «Деканат», згортання, користувач. */
export function AppSidebar({
  me,
  items,
  requestsCount,
  collapsed,
  onToggle,
  onLogout,
}: {
  me: MeResponse;
  items: NavItem[];
  requestsCount: number;
  collapsed: boolean;
  onToggle: () => void;
  onLogout: () => void;
}) {
  const main = items.filter((i) => i.section === 'main');
  const dean = items.filter((i) => i.section === 'dean');
  return (
    <aside
      className={cx(
        'sticky top-0 hidden h-screen shrink-0 flex-col gap-4 border-r border-border bg-surface p-12 md:flex',
        collapsed ? 'w-sidebar-w-mini' : 'w-sidebar-w',
      )}
    >
      <div
        className={cx(
          'flex min-h-control-default items-center px-12 font-sans text-heading text-accent-ink',
          collapsed && 'justify-center px-0',
        )}
      >
        {collapsed ? 'GE' : uk.app.name}
      </div>
      <nav aria-label={uk.nav.menu} className="flex flex-col gap-2">
        {main.map((item) => (
          <NavLink key={item.to} item={item} collapsed={collapsed} requestsCount={requestsCount} />
        ))}
        {dean.length > 0 ? (
          <div role="group" aria-label={uk.nav.dean} className="mt-12 flex flex-col gap-2">
            {collapsed ? (
              <hr className="m-0 mb-4 h-px w-full border-0 bg-border" />
            ) : (
              <span className="px-12 pb-4 font-sans text-caption font-semibold text-ink-muted">
                {uk.nav.dean}
              </span>
            )}
            {dean.map((item) => (
              <NavLink
                key={item.to}
                item={item}
                collapsed={collapsed}
                requestsCount={requestsCount}
              />
            ))}
          </div>
        ) : null}
      </nav>
      <div className="flex-1" />
      <button
        type="button"
        onClick={onToggle}
        aria-label={collapsed ? uk.nav.expandPanel : uk.nav.collapsePanel}
        title={collapsed ? uk.nav.expandPanel : uk.nav.collapsePanel}
        className={cx(
          'flex min-h-control-default cursor-pointer items-center gap-12 rounded-md border-0 bg-transparent px-12 font-sans text-body-sm text-ink-muted',
          'hover:bg-accent-soft hover:text-ink focus-visible:outline-none focus-visible:shadow-focus',
          collapsed && 'justify-center px-0',
        )}
      >
        <Icon as={collapsed ? IconChevronRight : IconChevronLeft} />
        {collapsed ? null : uk.nav.collapse}
      </button>
      <UserMenu me={me} onLogout={onLogout} collapsed={collapsed} />
    </aside>
  );
}
