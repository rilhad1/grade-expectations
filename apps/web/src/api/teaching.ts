import {
  assessmentDtoSchema,
  gradebookDtoSchema,
  lessonDetailDtoSchema,
  lessonItemDtoSchema,
  loadDtoSchema,
  topicPlanDtoSchema,
  todayDtoSchema,
  type GradingRules,
  type LessonDetailDto,
} from '@ge/shared';
import { z } from 'zod';

import { del, get, patch, post, put } from './http';

export const fetchToday = () => get('/today', todayDtoSchema);
export const fetchLesson = (id: string): Promise<LessonDetailDto> =>
  get(`/lessons/${id}`, lessonDetailDtoSchema);
export const fetchLessons = (from: string, to: string) =>
  get(`/lessons?from=${from}&to=${to}`, z.array(lessonItemDtoSchema));

// Відмітки й оцінки занять пишуться лише операціями через outbox і `POST /sync/push`
// (екран «Пара» й сітка журналу, ADR-019/020); REST-маршрути на сервері лишаються для інших клієнтів.

export const finishLesson = (id: string) =>
  post(`/lessons/${id}/finish`, {}, lessonDetailDtoSchema);
export const reopenLesson = (id: string) =>
  post(`/lessons/${id}/reopen`, {}, lessonDetailDtoSchema);

export const patchLesson = (
  id: string,
  version: number,
  body: { topicText?: string | null; homework?: string | null; note?: string | null },
) => patch(`/lessons/${id}`, { ...body, version }, lessonDetailDtoSchema);

export const fetchGradebook = (loadId: string, range: { from?: string; to?: string } = {}) => {
  const query = [range.from && `from=${range.from}`, range.to && `to=${range.to}`]
    .filter(Boolean)
    .join('&');
  return get(`/loads/${loadId}/gradebook${query ? `?${query}` : ''}`, gradebookDtoSchema);
};

/** Колонки оцінювання журналу (практичні, модулі): окремо від занять. */
export const postAssessment = (
  loadId: string,
  body: { id: string; title: string; kind: string; attestationKind: string | null },
) => post(`/loads/${loadId}/assessments`, body, assessmentDtoSchema);
export const patchAssessment = (
  id: string,
  version: number,
  body: { title?: string; kind?: string; attestationKind?: string | null },
) => patch(`/assessments/${id}`, { ...body, version }, assessmentDtoSchema);
export const removeAssessment = (id: string) => del(`/assessments/${id}`);

export const fetchTopics = (loadId: string) => get(`/loads/${loadId}/topics`, topicPlanDtoSchema);
export const saveTopics = (
  loadId: string,
  topics: { id?: string; title: string; hours: number }[],
) => put(`/loads/${loadId}/topics`, { topics }, topicPlanDtoSchema);
export const saveRules = (loadId: string, rules: GradingRules) =>
  put(`/loads/${loadId}/grading-rules`, { rules }, loadDtoSchema);
