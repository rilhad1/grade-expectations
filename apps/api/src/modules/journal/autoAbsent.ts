import { audit } from '../../lib/audit.js';
import { isoOf } from '../../lib/db.js';
import type { AuthContext } from '../../plugins/session.js';

/** Найстаріший можливий час: будь-яка ручна відмітка (LWW, ADR-019) переважує автоматичну. */
export const AUTO_EDITED_AT = new Date(0);

const kyivTime = (now: Date): string =>
  new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Europe/Kyiv',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(now);

export interface SweepLesson {
  id: string;
  date: Date;
  pairNumber: number;
}

/** Чи пара вже закінчилась за розкладом дзвінків (минулі дні закінчились завжди). */
export function hasEnded(
  lesson: Pick<SweepLesson, 'date' | 'pairNumber'>,
  today: string,
  bellEnds: ReadonlyMap<number, string>,
  now: Date = new Date(),
): boolean {
  const day = isoOf(lesson.date);
  if (day < today) return true;
  if (day > today) return false;
  const endsAt = bellEnds.get(lesson.pairNumber);
  return endsAt !== undefined && endsAt <= kyivTime(now);
}

/**
 * Після кінця пари невідмічені студенти автоматично стають «н» з ознакою `auto` (ADR-032).
 * Запис ідемпотентний (існуючі відмітки не чіпаємо) і з найстарішим `editedAt`, тож ручна відмітка,
 * зокрема офлайн, завжди переважить. Закриті семестри лише читаються.
 */
export async function sweepAutoAbsent(
  ctx: AuthContext,
  scope: {
    groupId: string;
    subgroupId: string | null;
    lessons: readonly SweepLesson[];
    semesterClosed: boolean;
  },
): Promise<number> {
  const now = ctx.now();
  if (scope.semesterClosed || scope.lessons.length === 0) return 0;
  const today = ctx.today();
  const candidates = scope.lessons.filter((l) => isoOf(l.date) <= today);
  if (candidates.length === 0) return 0;

  const bells = await ctx.db.bellTime.findMany({
    where: { organizationId: ctx.organization.id, deletedAt: null },
    select: { pairNumber: true, endsAt: true },
  });
  const bellEnds = new Map(bells.map((b) => [b.pairNumber, b.endsAt]));
  const ended = candidates.filter((l) => hasEnded(l, today, bellEnds, now));
  if (ended.length === 0) return 0;

  const [enrollments, existing] = await Promise.all([
    ctx.db.enrollment.findMany({
      where: {
        groupId: scope.groupId,
        deletedAt: null,
        status: 'ACTIVE',
        student: { deletedAt: null },
        ...(scope.subgroupId !== null && {
          subgroups: { some: { subgroupId: scope.subgroupId, deletedAt: null } },
        }),
      },
      select: { id: true, fromDate: true, toDate: true },
    }),
    ctx.db.attendance.findMany({
      where: { lessonId: { in: ended.map((l) => l.id) } },
      select: { lessonId: true, enrollmentId: true },
    }),
  ]);
  const have = new Set(existing.map((a) => `${a.lessonId}|${a.enrollmentId}`));

  const rows = ended.flatMap((l) =>
    enrollments
      .filter(
        (e) =>
          e.fromDate <= l.date &&
          (e.toDate === null || e.toDate >= l.date) &&
          !have.has(`${l.id}|${e.id}`),
      )
      .map((e) => ({
        lessonId: l.id,
        enrollmentId: e.id,
        status: 'ABSENT' as const,
        auto: true,
        editedAt: AUTO_EDITED_AT,
      })),
  );
  if (rows.length === 0) return 0;

  await ctx.db.$transaction(async (tx) => {
    await tx.attendance.createMany({ data: rows, skipDuplicates: true });
    const perLesson = new Map<string, number>();
    for (const r of rows) perLesson.set(r.lessonId, (perLesson.get(r.lessonId) ?? 0) + 1);
    for (const [lessonId, count] of perLesson)
      await audit(tx, ctx, {
        entity: 'Attendance',
        entityId: `${lessonId}:auto`,
        op: 'UPSERT',
        before: null,
        after: { autoAbsent: count },
      });
  });
  return rows.length;
}
