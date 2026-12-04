import type { MeResponse, Role } from '@ge/shared';

import {
  Icon,
  Menu,
  MenuContent,
  MenuItem,
  MenuLabel,
  MenuSeparator,
  MenuTrigger,
} from '../design-system';
import { cx } from '../design-system/cx';
import {
  IconCheck,
  IconDeviceDesktop,
  IconLogout,
  IconMoon,
  IconSun,
} from '../design-system/icons';
import { uk } from '../shared/i18n/uk';

import { resolveActiveRole, useRoleStore } from './roleStore';
import { useThemeStore } from './themeStore';
import type { ThemeMode } from './themeStore';

export const initials = (fullName: string): string =>
  fullName
    .split(/\s+/)
    .map((part) => part[0] ?? '')
    .join('')
    .slice(0, 2)
    .toUpperCase();

const MODES: { value: ThemeMode; label: string; icon: typeof IconSun }[] = [
  { value: 'light', label: uk.theme.light, icon: IconSun },
  { value: 'dark', label: uk.theme.dark, icon: IconMoon },
  { value: 'system', label: uk.theme.system, icon: IconDeviceDesktop },
];

/** Кнопка користувача: роль (якщо їх кілька), тема, вихід. */
export function UserMenu({
  me,
  onLogout,
  collapsed = false,
}: {
  me: MeResponse;
  onLogout: () => void;
  collapsed?: boolean;
}) {
  const preferred = useRoleStore((s) => s.preferredRole);
  const setPreferred = useRoleStore((s) => s.setPreferredRole);
  const active = resolveActiveRole(me.roles, preferred);
  const mode = useThemeStore((s) => s.mode);
  const setMode = useThemeStore((s) => s.setMode);

  return (
    <Menu>
      <MenuTrigger asChild>
        <button
          type="button"
          aria-label={uk.menu.account}
          className={cx(
            'flex min-h-control-default cursor-pointer items-center gap-8 rounded-md border-0 bg-transparent p-8 text-left font-sans',
            'text-ink hover:bg-accent-soft focus-visible:outline-none focus-visible:shadow-focus',
            collapsed && 'justify-center',
          )}
        >
          <span
            aria-hidden
            className="grid h-32 w-32 shrink-0 place-items-center rounded-full bg-accent-soft text-caption font-bold text-accent-ink"
          >
            {initials(me.user.fullName)}
          </span>
          {collapsed ? null : (
            <span className="min-w-0 flex-1">
              <span className="block truncate text-label">{me.user.fullName}</span>
              {active ? (
                <span className="block text-caption text-ink-muted">{uk.roles[active]}</span>
              ) : null}
            </span>
          )}
        </button>
      </MenuTrigger>
      <MenuContent side="top" align="start">
        {me.roles.length > 1 ? (
          <>
            <MenuLabel>{uk.menu.switchRole}</MenuLabel>
            {me.roles.map((role: Role) => (
              <MenuItem
                key={role}
                icon={role === active ? IconCheck : undefined}
                onSelect={() => {
                  setPreferred(role);
                }}
              >
                {uk.roles[role]}
              </MenuItem>
            ))}
            <MenuSeparator />
          </>
        ) : null}
        <MenuLabel>{uk.menu.theme}</MenuLabel>
        {MODES.map((m) => (
          <MenuItem
            key={m.value}
            icon={m.icon}
            onSelect={() => {
              setMode(m.value);
            }}
          >
            {m.label}
            {m.value === mode ? <Icon as={IconCheck} size="sm" className="ml-auto" /> : null}
          </MenuItem>
        ))}
        <MenuSeparator />
        <MenuItem icon={IconLogout} danger onSelect={onLogout}>
          {uk.menu.logout}
        </MenuItem>
      </MenuContent>
    </Menu>
  );
}
