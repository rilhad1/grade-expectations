import type { Role } from '@ge/shared';
import type { IconProps } from '@tabler/icons-react';
import type { ComponentType } from 'react';

import {
  IconBook2,
  IconBooks,
  IconBriefcase,
  IconCalendarEvent,
  IconCalendarWeek,
  IconChartBar,
  IconChecklist,
  IconHome,
  IconLayoutDashboard,
  IconNotebook,
  IconShieldCheck,
  IconArrowsExchange,
  IconUser,
  IconUsers,
} from '../design-system/icons';
import { uk } from '../shared/i18n/uk';

export interface NavItem {
  to:
    | '/'
    | '/gradebook'
    | '/schedule'
    | '/my-disciplines'
    | '/attestations'
    | '/hours'
    | '/profile'
    | '/admin/schedule-builder'
    | '/admin/semesters'
    | '/admin/groups'
    | '/admin/loads'
    | '/admin/requests'
    | '/admin/directory'
    | '/admin/moderation';
  label: string;
  icon: ComponentType<IconProps>;
  /** Розділ навігації: загальний чи «Деканат». */
  section: 'main' | 'dean';
  /** Показувати лічильник нових запитів. */
  badge?: 'requests';
}

const teacher: NavItem[] = [
  { to: '/', label: uk.nav.today, icon: IconHome, section: 'main' },
  { to: '/schedule', label: uk.nav.schedule, icon: IconCalendarWeek, section: 'main' },
  { to: '/gradebook', label: uk.nav.gradebook, icon: IconNotebook, section: 'main' },
  { to: '/attestations', label: uk.nav.attestations, icon: IconChecklist, section: 'main' },
  { to: '/my-disciplines', label: uk.nav.myDisciplines, icon: IconBook2, section: 'main' },
  { to: '/hours', label: uk.nav.hours, icon: IconChartBar, section: 'main' },
  { to: '/profile', label: uk.nav.profile, icon: IconUser, section: 'main' },
];

const dean: NavItem[] = [
  {
    to: '/admin/schedule-builder',
    label: uk.nav.scheduleBuilder,
    icon: IconLayoutDashboard,
    section: 'dean',
  },
  { to: '/admin/semesters', label: uk.nav.semesters, icon: IconCalendarEvent, section: 'dean' },
  { to: '/admin/groups', label: uk.nav.groups, icon: IconUsers, section: 'dean' },
  { to: '/admin/loads', label: uk.nav.loads, icon: IconBriefcase, section: 'dean' },
  { to: '/admin/directory', label: uk.nav.directory, icon: IconBooks, section: 'dean' },
  {
    to: '/admin/requests',
    label: uk.nav.requests,
    icon: IconArrowsExchange,
    section: 'dean',
    badge: 'requests',
  },
  { to: '/admin/moderation', label: uk.nav.moderation, icon: IconShieldCheck, section: 'dean' },
];

/** Навігація залежить від активної ролі (перемикач у меню користувача). */
export const navFor = (role: Role | null): NavItem[] =>
  role === 'MODERATOR' ? [...teacher, ...dean] : teacher;

/** Розділи, що відкриваються нижньою панеллю на телефоні; решта — на сторінці «Ще». */
export const MOBILE_PRIMARY: readonly NavItem['to'][] = ['/', '/schedule', '/gradebook'];
