import type { LoadDto, TopicPlanDto } from '@ge/shared';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import {
  buildTestApp,
  client,
  createOrganization,
  deleteOrganization,
  login,
  testPrisma,
} from '../../test/helpers.js';

const prisma = testPrisma();
let app: FastifyInstance;
const orgIds: string[] = [];

type Api = ReturnType<typeof client>;

interface College {
  mod: Api;
  teacher: Api;
  teacher2: Api;
  loads: Record<string, string>;
}

/** Коледж: дисципліна з лекціями груп А (викладач 1), Б (викладач 2), потік В+Г і практикою групи А. */
async function setupCollege(slug: string): Promise<College> {
  const org = await createOrganization(prisma, slug, {
    mod: ['MODERATOR'],
    teacher: ['TEACHER'],
    teacher2: ['TEACHER'],
  });
  orgIds.push(org.organizationId);
  const mod = client(app, await login(app, org.users['mod']?.email ?? ''));
  const teacher = client(app, await login(app, org.users['teacher']?.email ?? ''));
  const teacher2 = client(app, await login(app, org.users['teacher2']?.email ?? ''));
  const teacherId = org.users['teacher']?.id ?? '';
  const teacher2Id = org.users['teacher2']?.id ?? '';

  await mod('PUT', '/bells', [
    { pairNumber: 1, startsAt: '08:00', endsAt: '09:20' },
    { pairNumber: 2, startsAt: '09:35', endsAt: '10:55' },
    { pairNumber: 3, startsAt: '11:10', endsAt: '12:30' },
  ]);
  const room = (await mod<{ id: string }>('POST', '/rooms', { name: '101' })).body.id;
  const room2 = (await mod<{ id: string }>('POST', '/rooms', { name: '102' })).body.id;
  const year = (
    await mod<{ id: string }>('POST', '/academic-years', {
      title: '2026/2027',
      startDate: '2026-09-01',
      endDate: '2027-06-30',
    })
  ).body.id;
  const semesterId = (
    await mod<{ id: string }>('POST', '/semesters', {
      academicYearId: year,
      number: 1,
      startDate: '2026-09-01',
      endDate: '2026-12-28',
      firstWeekParity: 'TOP',
    })
  ).body.id;
  await mod('POST', `/semesters/${semesterId}/activate`);
  const cohort = (
    await mod<{ id: string }>('POST', '/cohorts', { specialty: 'КІ', entryYear: 2025 })
  ).body.id;
  const discipline = (
    await mod<{ id: string }>('POST', '/disciplines', {
      title: 'Інформатика',
      shortTitle: 'Інф.',
      color: '#3B6D8A',
    })
  ).body.id;

  const groups: Record<string, string> = {};
  for (const name of ['А', 'Б', 'В', 'Г']) {
    groups[name] = (
      await mod<{ id: string }>('POST', '/groups', {
        cohortId: cohort,
        academicYearId: year,
        name,
        course: 1,
      })
    ).body.id;
  }
  const mkLoad = async (group: string, tId: string, kind = 'LECTURE') =>
    (
      await mod<LoadDto>('POST', '/loads', {
        semesterId,
        disciplineId: discipline,
        groupId: groups[group],
        teacherId: tId,
        kind,
        plannedHours: 34,
        controlForm: 'CREDIT',
      })
    ).body.id;
  const loads: Record<string, string> = {
    A: await mkLoad('А', teacherId),
    B: await mkLoad('Б', teacher2Id),
    V: await mkLoad('В', teacherId),
    G: await mkLoad('Г', teacherId),
    practiceA: await mkLoad('А', teacherId, 'PRACTICE'),
  };
  await mod('POST', '/loads/stream', { loadIds: [loads['V'], loads['G']] });

  const draft = (await mod<{ id: string }>('POST', '/schedules', { semesterId })).body.id;
  const slot = (loadId: string | undefined, weekday: number, pairNumber: number, roomId: string) =>
    mod('POST', `/schedules/${draft}/slots`, { loadId, weekday, pairNumber, roomId });
  await slot(loads['A'], 1, 1, room);
  await slot(loads['B'], 2, 1, room);
  await slot(loads['V'], 3, 1, room);
  await slot(loads['G'], 3, 1, room);
  await slot(loads['practiceA'], 1, 2, room2);
  const published = await mod('POST', `/schedules/${draft}/publish`, {});
  expect(published.status).toBe(200);
  return { mod, teacher, teacher2, loads };
}

const lessonsOf = (loadId: string | undefined) =>
  prisma.lesson.findMany({
    where: { loadId: loadId ?? '', deletedAt: null },
    orderBy: [{ date: 'asc' }, { pairNumber: 'asc' }],
  });

let main: College;
let other: College;

beforeAll(async () => {
  app = await buildTestApp();
  app.clock.today = () => '2026-08-25';
  main = await setupCollege('topics-main');
  other = await setupCollege('topics-other');
});

afterAll(async () => {
  for (const id of orgIds) {
    await prisma.changeLog.deleteMany({ where: { organizationId: id } });
    await deleteOrganization(prisma, id);
  }
  await prisma.$disconnect();
  await app.close();
});

describe('перерозподіл спільного тематичного плану', () => {
  let plan: TopicPlanDto;

  it('план, збережений на одній групі, розкладається по всіх групах дисципліни й виду', async () => {
    const res = await main.teacher<TopicPlanDto>('PUT', `/loads/${main.loads['A'] ?? ''}/topics`, {
      topics: [
        { title: 'Тема 1', hours: 2 },
        { title: 'Тема 2', hours: 2 },
        { title: 'Тема 3', hours: 2 },
      ],
    });
    expect(res.status).toBe(200);
    plan = res.body;
    const [t1, t2, t3] = plan.topics.map((t) => t.id);

    for (const key of ['A', 'B', 'V', 'G']) {
      const lessons = await lessonsOf(main.loads[key]);
      expect(lessons.length).toBeGreaterThan(3);
      expect(lessons.slice(0, 4).map((l) => l.topicId)).toEqual([t1, t2, t3, null]);
    }
    // Інший вид занять (практика) має свій план: лекційні теми туди не потрапляють
    expect((await lessonsOf(main.loads['practiceA'])).every((l) => l.topicId === null)).toBe(true);
  });

  it('зміна плану не чіпає проведені, змінені вручну й заняття з власною темою', async () => {
    const [t1, t2, t3] = plan.topics.map((t) => t.id);
    const b = await lessonsOf(main.loads['B']);
    const [held, manual, own] = b;
    await prisma.lesson.update({ where: { id: held?.id ?? '' }, data: { status: 'HELD' } });
    await prisma.lesson.update({ where: { id: manual?.id ?? '' }, data: { manuallyEdited: true } });
    await prisma.lesson.update({
      where: { id: own?.id ?? '' },
      data: { topicText: 'Своя тема', topicId: null },
    });
    // У потоці група Г втратила першу пару: друга пара потоку однакова для обох груп
    const g = await lessonsOf(main.loads['G']);
    await prisma.lesson.update({
      where: { id: g[0]?.id ?? '' },
      data: { status: 'CANCELLED', manuallyEdited: true },
    });

    const res = await main.teacher<TopicPlanDto>('PUT', `/loads/${main.loads['A'] ?? ''}/topics`, {
      topics: [
        { id: t3, title: 'Тема 3', hours: 2 },
        { id: t1, title: 'Тема 1', hours: 2 },
        { id: t2, title: 'Тема 2', hours: 2 },
      ],
    });
    expect(res.status).toBe(200);

    expect((await lessonsOf(main.loads['A'])).slice(0, 4).map((l) => l.topicId)).toEqual([
      t3,
      t1,
      t2,
      null,
    ]);
    const after = await lessonsOf(main.loads['B']);
    expect(after.slice(0, 4).map((l) => [l.topicId, l.topicText])).toEqual([
      [t1, null], // проведене: тема лишилась
      [t2, null], // змінене вручну: тема лишилась
      [null, 'Своя тема'], // тема введена вручну
      [null, null], // понад план
    ]);
    const v = await lessonsOf(main.loads['V']);
    const gAfter = await lessonsOf(main.loads['G']);
    expect(v.slice(0, 4).map((l) => l.topicId)).toEqual([t3, t1, t2, null]);
    // Скасована пара не враховується, але сесія потоку відбулась у групі В: та сама тема в ту саму пару
    expect(gAfter[0]?.topicId).toBe(t1);
    expect(gAfter.slice(1, 4).map((l) => l.topicId)).toEqual([t1, t2, null]);
    for (const lesson of gAfter.slice(1, 3)) {
      const twin = v.find((x) => x.date.getTime() === lesson.date.getTime());
      expect(twin?.topicId).toBe(lesson.topicId);
    }
  });

  it('ізоляція: план іншого коледжу не змінюється, чужі навантаження недоступні', async () => {
    for (const key of ['A', 'B', 'V', 'G']) {
      expect((await lessonsOf(other.loads[key])).every((l) => l.topicId === null)).toBe(true);
    }
    const foreign = await main.teacher('PUT', `/loads/${other.loads['A'] ?? ''}/topics`, {
      topics: [{ title: 'Злам', hours: 2 }],
    });
    expect(foreign.status).toBeGreaterThanOrEqual(403);
    expect(await prisma.programTopic.count({ where: { title: 'Злам', deletedAt: null } })).toBe(0);

    // План другого коледжу перерозподіляє лише його заняття
    const own = await other.teacher<TopicPlanDto>(
      'PUT',
      `/loads/${other.loads['A'] ?? ''}/topics`,
      { topics: [{ title: 'Інша тема', hours: 2 }] },
    );
    const otherTopic = own.body.topics[0]?.id;
    expect((await lessonsOf(other.loads['B']))[0]?.topicId).toBe(otherTopic);
    const mainTopics = new Set(plan.topics.map((t) => t.id));
    for (const key of ['A', 'B', 'V', 'G']) {
      const lessons = await lessonsOf(main.loads[key]);
      expect(lessons.every((l) => l.topicId === null || mainTopics.has(l.topicId))).toBe(true);
    }
  });
});
