import { Link } from '@tanstack/react-router';

import { SemesterSwitcher } from '../../app/SemesterSwitcher';
import { SyncIndicator } from '../../app/SyncIndicator';
import { initials } from '../../app/UserMenu';
import { MOBILE_PRIMARY, navFor } from '../../app/nav';
import { resolveActiveRole, useRoleStore } from '../../app/roleStore';
import { useThemeStore } from '../../app/themeStore';
import type { ThemeMode } from '../../app/themeStore';
import { useLogout } from '../../app/useLogout';
import { useMe } from '../../app/useMe';
import { Badge, Button, Card, Icon, SegmentedControl } from '../../design-system';
import { IconChevronRight, IconLogout } from '../../design-system/icons';
import { uk } from '../../shared/i18n/uk';

/** «Ще» на телефоні: інші розділи, семестр, роль, тема, стан синхронізації й вихід. */
export function MoreScreen() {
  const { me } = useMe();
  const preferred = useRoleStore((s) => s.preferredRole);
  const setPreferred = useRoleStore((s) => s.setPreferredRole);
  const mode = useThemeStore((s) => s.mode);
  const setMode = useThemeStore((s) => s.setMode);
  const logout = useLogout();
  if (!me) return null;
  const role = resolveActiveRole(me.roles, preferred);
  const rest = navFor(role).filter((i) => !MOBILE_PRIMARY.includes(i.to));
  const sections = [
    { title: null, items: rest.filter((i) => i.section === 'main') },
    { title: uk.nav.dean, items: rest.filter((i) => i.section === 'dean') },
  ].filter((s) => s.items.length > 0);

  return (
    <div className="flex flex-col gap-24">
      <h1 className="sr-only">{uk.more.title}</h1>
      <div className="flex items-center gap-12">
        <span
          aria-hidden
          className="grid h-[44px] w-[44px] shrink-0 place-items-center rounded-full bg-accent-soft text-label font-bold text-accent-ink"
        >
          {initials(me.user.fullName)}
        </span>
        <div className="flex min-w-0 flex-col items-start gap-4">
          <b className="truncate text-subheading">{me.user.fullName}</b>
          {role !== null ? <Badge tone="info">{uk.roles[role]}</Badge> : null}
        </div>
      </div>

      <nav aria-label={uk.nav.moreSections} className="flex flex-col gap-16">
        {sections.map((section) => (
          <div key={section.title ?? 'main'} className="flex flex-col gap-8">
            {section.title ? (
              <h2 className="m-0 text-label text-ink-muted">{section.title}</h2>
            ) : null}
            <Card className="overflow-hidden p-0">
              {section.items.map((item) => (
                <Link
                  key={item.to}
                  to={item.to}
                  className="flex min-h-[56px] items-center gap-12 border-0 border-b border-solid border-border px-16 text-body text-ink no-underline last:border-b-0 hover:bg-accent-soft focus-visible:outline-none focus-visible:shadow-focus"
                >
                  <Icon as={item.icon} className="text-ink-muted" />
                  <span className="flex-1">{item.label}</span>
                  <Icon as={IconChevronRight} size="sm" className="text-ink-muted" />
                </Link>
              ))}
            </Card>
          </div>
        ))}
      </nav>

      <div className="flex flex-col gap-8">
        <span className="text-label text-ink-muted">{uk.more.semester}</span>
        <SemesterSwitcher className="min-h-control-touch w-full" />
      </div>
      {me.roles.length > 1 ? (
        <div className="flex flex-col gap-8">
          <span className="text-label text-ink-muted">{uk.more.role}</span>
          <SegmentedControl
            touch
            ariaLabel={uk.more.role}
            value={role ?? me.roles[0] ?? 'TEACHER'}
            onValueChange={setPreferred}
            options={me.roles.map((r) => ({ value: r, label: uk.roles[r] }))}
          />
        </div>
      ) : null}
      <div className="flex flex-col gap-8">
        <span className="text-label text-ink-muted">{uk.menu.theme}</span>
        <SegmentedControl<ThemeMode>
          touch
          ariaLabel={uk.menu.theme}
          value={mode}
          onValueChange={setMode}
          options={[
            { value: 'light', label: uk.theme.light },
            { value: 'dark', label: uk.theme.dark },
            { value: 'system', label: uk.theme.system },
          ]}
        />
      </div>
      <SyncIndicator />
      <Button size="touch" icon={IconLogout} onClick={logout}>
        {uk.menu.logout}
      </Button>
    </div>
  );
}
