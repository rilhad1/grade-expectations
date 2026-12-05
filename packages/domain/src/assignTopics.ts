export interface TopicSlot {
  id: string;
  hours: number;
}

export interface LessonSlot {
  id: string;
  hours: number;
}

export interface TopicAssignment {
  lessonId: string;
  topicId: string | null;
}

/**
 * Розкладає теми по заняттях по черзі з урахуванням годин:
 * тема на 4 години займає два заняття по 2 години. Заняття понад план лишаються без теми.
 * Викликач передає лише теми й заняття одного виду, упорядковані за порядком/датою.
 */
export function assignTopics(
  lessons: readonly LessonSlot[],
  topics: readonly TopicSlot[],
): TopicAssignment[] {
  const queue = topics.filter((t) => t.hours > 0);
  let index = 0;
  let remaining = queue[0]?.hours ?? 0;

  return lessons.map((lesson) => {
    const topic = queue[index];
    if (!topic) return { lessonId: lesson.id, topicId: null };

    remaining -= lesson.hours;
    if (remaining <= 0) {
      index += 1;
      remaining = queue[index]?.hours ?? 0;
    }
    return { lessonId: lesson.id, topicId: topic.id };
  });
}

export interface TrackLesson extends LessonSlot {
  /** Доріжка нумерації тем: id потоку для потокових лекцій, інакше id навантаження. */
  track: string;
  date: string;
  pairNumber: number;
}

/**
 * Розкладає теми окремо по кожній доріжці. Заняття однієї доріжки в ту саму пару (групи потоку)
 * це одна «сесія»: вони отримують однакову тему, а години сесії рахуються один раз (найбільші).
 * Результат у порядку вхідних занять.
 */
export function assignTopicsByTrack(
  lessons: readonly TrackLesson[],
  topics: readonly TopicSlot[],
): TopicAssignment[] {
  const sessions = new Map<
    string,
    { id: string; track: string; date: string; pair: number; hours: number }
  >();
  for (const lesson of lessons) {
    const key = `${lesson.track}|${lesson.date}|${String(lesson.pairNumber)}`;
    const session = sessions.get(key);
    if (session) session.hours = Math.max(session.hours, lesson.hours);
    else
      sessions.set(key, {
        id: key,
        track: lesson.track,
        date: lesson.date,
        pair: lesson.pairNumber,
        hours: lesson.hours,
      });
  }
  const byTrack = new Map<string, { id: string; date: string; pair: number; hours: number }[]>();
  for (const session of sessions.values()) {
    const list = byTrack.get(session.track) ?? [];
    list.push(session);
    byTrack.set(session.track, list);
  }
  const topicOf = new Map<string, string | null>();
  for (const list of byTrack.values()) {
    list.sort((a, b) => (a.date === b.date ? a.pair - b.pair : a.date < b.date ? -1 : 1));
    for (const a of assignTopics(list, topics)) topicOf.set(a.lessonId, a.topicId);
  }
  return lessons.map((lesson) => ({
    lessonId: lesson.id,
    topicId: topicOf.get(`${lesson.track}|${lesson.date}|${String(lesson.pairNumber)}`) ?? null,
  }));
}
