import type { LessonDetailDto } from '@ge/shared';
import { useState } from 'react';

import {
  AttendanceChip,
  Badge,
  Button,
  EmptyState,
  Field,
  Input,
  Skeleton,
  Textarea,
} from '../../design-system';
import {
  IconAlertTriangle,
  IconCheck,
  IconChecks,
  IconCircleCheck,
  IconX,
} from '../../design-system/icons';
import { PlanTopicPicker } from '../lesson/PlanTopicPicker';
import { useLesson } from '../lesson/useLesson';

import { KIND_LABEL, shortDate } from './view';

/** Вміст панелі: тема, домашнє, швидкі дії відміток, підсумок пари. Зміни одразу йдуть у чергу синхронізації. */
function PanelBody({
  detail,
  lessonId,
  onChanged,
  onClose,
}: {
  detail: LessonDetailDto;
  lessonId: string;
  onChanged: () => void;
  onClose?: (() => void) | undefined;
}) {
  const lesson = useLesson(lessonId);
  const [topic, setTopic] = useState(detail.topic ?? '');
  const [homework, setHomework] = useState(detail.homework ?? '');
  const readOnly = detail.status === 'SUBSTITUTED';

  const save = (patch: { topicText?: string | null; homework?: string | null }) => {
    lesson.saveInfo.mutate({ version: detail.version, ...patch }, { onSuccess: onChanged });
  };

  // «Усі присутні» ставить «Б» лише невідміченим і авто-«н»; ручні «н»/«нп»/«з» не чіпає (рішення 2026-12-05)
  const toMarkPresent = detail.roster.filter((r) => !r.marked || r.auto);
  const markAllPresent = async () => {
    for (const r of toMarkPresent) {
      await lesson.attendance.mutateAsync({ enrollmentId: r.enrollmentId, status: 'PRESENT' });
    }
    onChanged();
  };

  const present = detail.roster.filter(
    (r) => r.marked && (r.attendance === 'PRESENT' || r.attendance === 'LATE'),
  ).length;
  const absent = detail.roster.filter(
    (r) => r.attendance === 'ABSENT' || r.attendance === 'EXCUSED',
  ).length;
  const unmarked = detail.roster.filter((r) => !r.marked).length;
  const grades = detail.roster.reduce((n, r) => n + r.grades.length, 0);

  return (
    <div className="flex flex-col">
      <header className="flex items-start justify-between gap-8 border-b border-border p-16">
        <div>
          <h2 className="m-0 text-heading">
            Пара {shortDate(detail.date)}, {KIND_LABEL[detail.kind]}
          </h2>
          <p className="m-0 text-caption text-ink-muted">
            {detail.group.name} · {detail.pairNumber} пара
            {detail.room ? ` · ауд. ${detail.room.name}` : ''}
          </p>
        </div>
        {onClose ? (
          <Button
            variant="ghost"
            size="dense"
            iconOnly
            icon={IconX}
            aria-label="Закрити панель"
            onClick={onClose}
          />
        ) : null}
      </header>

      <section className="flex flex-col gap-12 border-b border-border p-16">
        <Field label="Тема пари">
          {(c) => (
            <Input
              {...c}
              value={topic}
              maxLength={500}
              disabled={readOnly}
              onChange={(e) => {
                setTopic(e.target.value);
              }}
              onBlur={() => {
                if (topic !== (detail.topic ?? ''))
                  save({ topicText: topic.trim() === '' ? null : topic.trim() });
              }}
            />
          )}
        </Field>
        <PlanTopicPicker
          loadId={detail.loadId}
          disabled={readOnly}
          onPick={(title) => {
            setTopic(title);
            if (title !== (detail.topic ?? '')) save({ topicText: title });
          }}
        />
        <Badge
          tone={topic.trim() === '' ? 'warning' : 'success'}
          icon={topic.trim() === '' ? IconAlertTriangle : IconCircleCheck}
        >
          {topic.trim() === '' ? 'Тему не заповнено' : 'Тема заповнена'}
        </Badge>
      </section>

      <section className="border-b border-border p-16">
        <Field label="Домашнє завдання">
          {(c) => (
            <Textarea
              {...c}
              value={homework}
              maxLength={1000}
              disabled={readOnly}
              onChange={(e) => {
                setHomework(e.target.value);
              }}
              onBlur={() => {
                if (homework !== (detail.homework ?? ''))
                  save({ homework: homework.trim() === '' ? null : homework.trim() });
              }}
            />
          )}
        </Field>
      </section>

      <section className="flex flex-col gap-12 border-b border-border p-16">
        <span className="text-label">Швидкі дії відміток</span>
        <div className="flex flex-wrap gap-8">
          <Button
            size="dense"
            icon={IconChecks}
            disabled={readOnly || toMarkPresent.length === 0}
            onClick={() => void markAllPresent()}
          >
            Усі присутні
          </Button>
        </div>
        <div className="flex flex-wrap gap-12 text-caption text-ink-muted">
          <span className="inline-flex items-center gap-4">
            <AttendanceChip state="present" /> Б
          </span>
          <span className="inline-flex items-center gap-4">
            <AttendanceChip state="absent" /> н
          </span>
          <span className="inline-flex items-center gap-4">
            <AttendanceChip state="excused" /> п
          </span>
          <span className="inline-flex items-center gap-4">
            <AttendanceChip state="late" /> з
          </span>
        </div>
      </section>

      <section className="flex flex-col gap-12 p-16">
        <span className="text-label">Підсумок пари</span>
        <div className="grid grid-cols-3 gap-8 rounded-md bg-surface-sunken p-12">
          <div>
            <b className="block text-heading">{present}</b>
            <span className="text-caption text-ink-muted">присутніх</span>
          </div>
          <div>
            <b className="block text-heading">{absent}</b>
            <span className="text-caption text-ink-muted">відсутніх</span>
          </div>
          <div>
            <b className="block text-heading">{grades}</b>
            <span className="text-caption text-ink-muted">оцінок</span>
          </div>
        </div>
        <div className="flex flex-wrap gap-8">
          {unmarked > 0 ? (
            <Badge tone="warning" icon={IconAlertTriangle}>
              Не відмічено: {unmarked}
            </Badge>
          ) : (
            <Badge tone="success" icon={IconCheck}>
              Усіх відмічено
            </Badge>
          )}
        </div>
      </section>
    </div>
  );
}

/** Бічна панель обраного заняття (ноутбук) або вміст діалогу (телефон). */
export function PairPanel({
  lessonId,
  onChanged,
  onClose,
}: {
  lessonId: string;
  onChanged: () => void;
  onClose?: () => void;
}) {
  const { query } = useLesson(lessonId);
  if (query.isPending)
    return (
      <div role="status" aria-label="Завантаження" className="flex flex-col gap-12 p-16">
        <Skeleton className="h-24 w-[60%]" />
        <Skeleton className="h-[120px]" />
      </div>
    );
  if (!query.data) return <EmptyState tone="error" title="Заняття не завантажилось" />;
  return (
    <PanelBody
      key={`${query.data.id}:${String(query.data.version)}`}
      detail={query.data}
      lessonId={lessonId}
      onChanged={onChanged}
      onClose={onClose}
    />
  );
}
