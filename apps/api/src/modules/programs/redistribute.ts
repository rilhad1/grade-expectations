import { assignTopicsByTrack } from '@ge/domain';

import { isoOf } from '../../lib/db.js';
import type { TenantClient } from '../../plugins/tenant.js';
import { semesterScope } from '../semesters/repo.js';

type Db = Pick<TenantClient, 'teachingLoad' | 'disciplineProgram' | 'lesson'>;

/** Інтерактивна транзакція з перерозподілом тем: на Neon/Render 5 с за замовчуванням замало. */
export const TOPICS_TX_OPTIONS = { timeout: 30_000, maxWait: 10_000 } as const;

/**
 * Заново розкладає теми тематичного плану по заняттях. Тематичний план спільний для дисципліни й виду
 * занять, тому розкладка охоплює **всі** навантаження тієї ж дисципліни й виду в семестрі кожного
 * з `loadIds` (усі групи й підгрупи, групи потоку), а не лише передані.
 *
 * Не чіпає: скасовані й перенесені заняття (не враховуються в черзі тем), змінені вручну
 * (`manuallyEdited`, ADR-004), з темою, введеною вручну (`topicText`), і проведені з уже
 * виставленою темою (історію не перезаписуємо; проведені без теми лише доповнюються).
 * Групи потоку (спільний `streamId`) отримують однакову тему для тієї самої пари.
 *
 * Один прохід: 3 читання + по одному `updateMany` на кожну призначувану тему; викликати в транзакції.
 */
export async function redistributeTopics(
  db: Db,
  organizationId: string,
  loadIds: readonly string[],
): Promise<void> {
  if (loadIds.length === 0) return;
  const loadScope = { deletedAt: null, semester: semesterScope(organizationId) };
  const seeds = await db.teachingLoad.findMany({
    where: { ...loadScope, id: { in: [...loadIds] } },
    select: { semesterId: true, disciplineId: true, kind: true },
  });
  if (seeds.length === 0) return;
  const scopes = [
    ...new Map(seeds.map((s) => [`${s.semesterId}|${s.disciplineId}|${s.kind}`, s])).values(),
  ];

  const loads = await db.teachingLoad.findMany({
    where: { ...loadScope, OR: scopes },
    select: { id: true, disciplineId: true, kind: true, streamId: true },
  });
  const disciplineIds = [...new Set(loads.map((l) => l.disciplineId))];
  const programs = await db.disciplineProgram.findMany({
    where: { disciplineId: { in: disciplineIds }, deletedAt: null },
    orderBy: { edition: 'desc' },
    include: { topics: { where: { deletedAt: null }, orderBy: { order: 'asc' } } },
  });
  // Остання редакція програми кожної дисципліни (як у getTopicPlan)
  const latest = new Map<string, (typeof programs)[number]>();
  for (const p of programs) if (!latest.has(p.disciplineId)) latest.set(p.disciplineId, p);

  const lessons = await db.lesson.findMany({
    where: {
      loadId: { in: loads.map((l) => l.id) },
      deletedAt: null,
      status: { notIn: ['CANCELLED', 'MOVED'] },
    },
    select: {
      id: true,
      loadId: true,
      date: true,
      pairNumber: true,
      hours: true,
      status: true,
      topicId: true,
      topicText: true,
      manuallyEdited: true,
    },
  });
  const lessonsByLoad = new Map<string, typeof lessons>();
  for (const lesson of lessons) {
    const list = lessonsByLoad.get(lesson.loadId) ?? [];
    list.push(lesson);
    lessonsByLoad.set(lesson.loadId, list);
  }

  const updates = new Map<string, string[]>(); // topicId ('' = без теми) → заняття
  for (const scope of scopes) {
    const topics = (latest.get(scope.disciplineId)?.topics ?? []).filter(
      (t) => t.kind === scope.kind,
    );
    // Порожній план нічого не перерозподіляє (як і раніше)
    if (topics.length === 0) continue;
    const scoped = loads
      .filter((l) => l.disciplineId === scope.disciplineId && l.kind === scope.kind)
      .flatMap((l) =>
        (lessonsByLoad.get(l.id) ?? []).map((lesson) => ({ lesson, track: l.streamId ?? l.id })),
      );
    const assigned = assignTopicsByTrack(
      scoped.map(({ lesson, track }) => ({
        id: lesson.id,
        hours: lesson.hours,
        track,
        date: isoOf(lesson.date),
        pairNumber: lesson.pairNumber,
      })),
      topics.map((t) => ({ id: t.id, hours: t.hours })),
    );
    for (const [index, { lesson }] of scoped.entries()) {
      const topicId = assigned[index]?.topicId ?? null;
      const assignable =
        lesson.status === 'PLANNED' || (lesson.status === 'HELD' && lesson.topicId === null);
      if (
        assignable &&
        !lesson.manuallyEdited &&
        lesson.topicText === null &&
        lesson.topicId !== topicId
      ) {
        const key = topicId ?? '';
        const list = updates.get(key) ?? [];
        list.push(lesson.id);
        updates.set(key, list);
      }
    }
  }

  for (const [topicId, ids] of updates) {
    await db.lesson.updateMany({
      where: { id: { in: ids } },
      data: { topicId: topicId === '' ? null : topicId, version: { increment: 1 } },
    });
  }
}
