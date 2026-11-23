import { Link } from '@tanstack/react-router';

import { Icon } from '../design-system';
import { IconCalendarWeek, IconHome, IconMenu2, IconNotebook } from '../design-system/icons';
import { uk } from '../shared/i18n/uk';

const TABS = [
  { to: '/', label: uk.nav.today, icon: IconHome },
  { to: '/gradebook', label: uk.nav.gradebook, icon: IconNotebook },
  { to: '/schedule', label: uk.nav.schedule, icon: IconCalendarWeek },
  { to: '/more', label: uk.nav.more, icon: IconMenu2 },
] as const;

/** Нижня панель телефона: 4 розділи, активний позначено «таблеткою» під іконкою й підписом. */
export function MobileTabBar() {
  return (
    <nav
      aria-label={uk.nav.menu}
      className="fixed inset-x-0 bottom-0 z-header grid h-tabbar-h grid-cols-4 border-t border-border bg-surface md:hidden"
    >
      {TABS.map((t) => (
        <Link
          key={t.to}
          to={t.to}
          activeOptions={{ exact: t.to === '/' || t.to === '/more' }}
          className="group flex min-h-touch-min flex-col items-center justify-center gap-2 font-sans text-[11px] font-semibold leading-[14px] text-ink-muted no-underline focus-visible:outline-none focus-visible:shadow-focus data-[status=active]:text-accent-ink"
        >
          <span className="grid h-[30px] w-[56px] place-items-center rounded-pill group-data-[status=active]:bg-accent-soft">
            <Icon as={t.icon} size="lg" />
          </span>
          {t.label}
        </Link>
      ))}
    </nav>
  );
}
