import type { GradebookDto, SyncOp } from '@ge/shared';

import { fetchGradebook } from '../api/teaching';
import {
  removeLessonGrade,
  setAssessmentCell,
  setCellAttendance,
  setCellGrade,
} from '../features/gradebook/model';

import { getMeta, setMeta, db } from './db';
import { isNetworkError } from './network';

type Range = { from?: string; to?: string };
const keyOf = (loadId: string, range: Range) =>
  `gradebook:${loadId}:${range.from ?? ''}:${range.to ?? ''}`;

/** Застосовує одну операцію з черги до журналу — так само, як це зробить сервер. */
export function applyOpToGradebook(dto: GradebookDto, op: SyncOp): GradebookDto {
  switch (op.type) {
    case 'assessment.grade.set':
      return setAssessmentCell(dto, op.enrollmentId, op.assessmentId, op.value);
    case 'assessment.grade.clear':
      return setAssessmentCell(dto, op.enrollmentId, op.assessmentId, null);
    case 'attendance.set':
      return setCellAttendance(dto, op.enrollmentId, op.lessonId, op.status);
    case 'grade.set':
      return setCellGrade(dto, op.enrollmentId, op.lessonId, {
        id: op.gradeId,
        kind: op.kind,
        value: op.value,
      });
    case 'grade.delete':
      return removeLessonGrade(dto, op.lessonId, op.gradeId);
    case 'lesson.finish':
    case 'lesson.reopen':
    case 'lesson.info':
      // Статус і тема пари в сітці оновляться після синхронізації; авто-«н» рахує сервер (ADR-032)
      return dto;
  }
}

/**
 * Накладає операції з черги, що ще не дійшли до сервера, поверх журналу: оцінки колонок,
 * відмітки й оцінки занять. Операції інших журналів (чужих занять, колонок) пропускаються.
 */
export function applyOpsToGradebook(dto: GradebookDto, ops: readonly SyncOp[]): GradebookDto {
  const lessons = new Set(dto.lessons.map((l) => l.id));
  const assessments = new Set(dto.assessments.map((a) => a.id));
  return ops.reduce(
    (acc, op) =>
      ('lessonId' in op ? lessons.has(op.lessonId) : assessments.has(op.assessmentId))
        ? applyOpToGradebook(acc, op)
        : acc,
    dto,
  );
}

/** Усі операції черги в порядку створення (фільтр за журналом робить `applyOpsToGradebook`). */
async function queuedOps(): Promise<SyncOp[]> {
  const rows = await db.outbox.orderBy('seq').toArray();
  return rows.map((r) => r.op);
}

/**
 * Черга до й після запиту: операція, яку синхронізація відправила, поки йшов запит, могла не
 * потрапити у відповідь сервера, а з черги вже зникла. Накласти її ще раз безпечно (операції
 * ставлять значення, а не додають), зате клітинка не «блимає» старим значенням.
 */
function mergeOps(before: readonly SyncOp[], after: readonly SyncOp[]): SyncOp[] {
  const seen = new Set(after.map((op) => op.opId));
  return [...before.filter((op) => !seen.has(op.opId)), ...after];
}

/**
 * Журнал для екрана: з мережі (остання відповідь запам'ятовується) або, коли зв'язку немає,
 * з локальної копії; зміни з черги накладаються поверх, щоб користувач бачив власні відмітки
 * й оцінки ще до синхронізації.
 */
export async function loadGradebook(loadId: string, range: Range): Promise<GradebookDto> {
  const key = keyOf(loadId, range);
  const before = await queuedOps();
  let dto: GradebookDto;
  try {
    dto = await fetchGradebook(loadId, range);
    await setMeta(`cache:${key}`, dto).catch(() => undefined);
  } catch (error) {
    if (!isNetworkError(error)) throw error;
    const stored = await getMeta<GradebookDto>(`cache:${key}`);
    if (stored === undefined) throw error;
    dto = stored;
  }
  return applyOpsToGradebook(dto, mergeOps(before, await queuedOps()));
}
