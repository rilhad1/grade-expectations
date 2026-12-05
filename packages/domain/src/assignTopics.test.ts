import { describe, expect, it } from 'vitest';

import { assignTopics, assignTopicsByTrack } from './assignTopics.js';

const lessons = (n: number, hours = 2) =>
  Array.from({ length: n }, (_, i) => ({ id: `l${i + 1}`, hours }));

describe('assignTopics', () => {
  it('призначає теми по черзі', () => {
    const result = assignTopics(lessons(3), [
      { id: 't1', hours: 2 },
      { id: 't2', hours: 2 },
      { id: 't3', hours: 2 },
    ]);
    expect(result.map((r) => r.topicId)).toEqual(['t1', 't2', 't3']);
  });

  it('тема на 4 години займає два заняття', () => {
    const result = assignTopics(lessons(3), [
      { id: 't1', hours: 4 },
      { id: 't2', hours: 2 },
    ]);
    expect(result.map((r) => r.topicId)).toEqual(['t1', 't1', 't2']);
  });

  it('заняття понад план лишаються без теми', () => {
    const result = assignTopics(lessons(3), [{ id: 't1', hours: 2 }]);
    expect(result.map((r) => r.topicId)).toEqual(['t1', null, null]);
  });

  it('пропускає теми без годин', () => {
    const result = assignTopics(lessons(2), [
      { id: 't0', hours: 0 },
      { id: 't1', hours: 2 },
      { id: 't2', hours: 2 },
    ]);
    expect(result.map((r) => r.topicId)).toEqual(['t1', 't2']);
  });

  it('порожні вхідні дані', () => {
    expect(assignTopics([], [{ id: 't1', hours: 2 }])).toEqual([]);
    expect(assignTopics(lessons(1), [])).toEqual([{ lessonId: 'l1', topicId: null }]);
  });

  it('тема на 3 години при парах по 2 год: друге заняття завершує тему', () => {
    const result = assignTopics(lessons(3), [
      { id: 't1', hours: 3 },
      { id: 't2', hours: 2 },
    ]);
    expect(result.map((r) => r.topicId)).toEqual(['t1', 't1', 't2']);
  });
});

describe('assignTopicsByTrack', () => {
  const topics = [
    { id: 't1', hours: 2 },
    { id: 't2', hours: 2 },
    { id: 't3', hours: 2 },
  ];

  it('кожна доріжка (навантаження) нумерує теми окремо, за датою й парою, незалежно від порядку входу', () => {
    const result = assignTopicsByTrack(
      [
        { id: 'a2', hours: 2, track: 'A', date: '2026-09-08', pairNumber: 1 },
        { id: 'a1', hours: 2, track: 'A', date: '2026-09-01', pairNumber: 3 },
        { id: 'a0', hours: 2, track: 'A', date: '2026-09-01', pairNumber: 1 },
        { id: 'b1', hours: 2, track: 'B', date: '2026-09-02', pairNumber: 2 },
      ],
      topics,
    );
    expect(result).toEqual([
      { lessonId: 'a2', topicId: 't3' },
      { lessonId: 'a1', topicId: 't2' },
      { lessonId: 'a0', topicId: 't1' },
      { lessonId: 'b1', topicId: 't1' },
    ]);
  });

  it('групи потоку в ту саму пару отримують однакову тему; пара лише однієї групи теж займає тему', () => {
    const result = assignTopicsByTrack(
      [
        { id: 'g1-1', hours: 2, track: 'S', date: '2026-09-01', pairNumber: 1 },
        { id: 'g2-1', hours: 1, track: 'S', date: '2026-09-01', pairNumber: 1 },
        { id: 'g1-2', hours: 2, track: 'S', date: '2026-09-08', pairNumber: 1 },
        { id: 'g2-3', hours: 2, track: 'S', date: '2026-09-15', pairNumber: 1 },
        { id: 'g1-3', hours: 2, track: 'S', date: '2026-09-15', pairNumber: 1 },
      ],
      topics,
    );
    expect(result.map((a) => a.topicId)).toEqual(['t1', 't1', 't2', 't3', 't3']);
  });

  it('понад план — без теми', () => {
    expect(
      assignTopicsByTrack(
        [
          { id: 'x1', hours: 2, track: 'A', date: '2026-09-01', pairNumber: 1 },
          { id: 'x2', hours: 2, track: 'A', date: '2026-09-02', pairNumber: 1 },
        ],
        [{ id: 't1', hours: 2 }],
      ),
    ).toEqual([
      { lessonId: 'x1', topicId: 't1' },
      { lessonId: 'x2', topicId: null },
    ]);
  });
});
