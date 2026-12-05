import { uuidv7, type GradingRules, type LoadDto } from '@ge/shared';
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
let orgs: string[] = [];
let mod: ReturnType<typeof client>;
let teacher: ReturnType<typeof client>;
let otherMod: ReturnType<typeof client>;
let otherTeacher: ReturnType<typeof client>;

const ids = {
  teacher: '',
  teacher2: '',
  practice: '', // основне навантаження викладача
  lecture: '', // споріднене того самого викладача
  lab: '', // споріднене іншого викладача
  otherGroupLecture: '', // інша група: не споріднене
  otherOrgLoad: '',
  enrollment: '',
};

const rulesOf = async (id: string): Promise<GradingRules> => {
  const row = await prisma.teachingLoad.findUniqueOrThrow({ where: { id } });
  return row.gradingRules as GradingRules;
};

/** Мінімальний коледж: рік, активний семестр, група, дисципліна. */
async function setupCollege(m: ReturnType<typeof client>, groupNames: string[]) {
  const year = await m<{ id: string }>('POST', '/academic-years', {
    title: '2026/2027',
    startDate: '2026-09-01',
    endDate: '2027-06-30',
  });
  const semesterId = (
    await m<{ id: string }>('POST', '/semesters', {
      academicYearId: year.body.id,
      number: 1,
      startDate: '2026-09-01',
      endDate: '2026-12-28',
      firstWeekParity: 'TOP',
    })
  ).body.id;
  await m('POST', `/semesters/${semesterId}/activate`);
  const cohort = await m<{ id: string }>('POST', '/cohorts', { specialty: 'ПЗ', entryYear: 2026 });
  const groups: string[] = [];
  for (const name of groupNames)
    groups.push(
      (
        await m<{ id: string }>('POST', '/groups', {
          cohortId: cohort.body.id,
          academicYearId: year.body.id,
          name,
          course: 1,
        })
      ).body.id,
    );
  const disciplineId = (
    await m<{ id: string }>('POST', '/disciplines', {
      title: 'Інформатика',
      shortTitle: 'Інф',
      color: '#3B6EA5',
    })
  ).body.id;
  const mk = async (groupId: string, teacherId: string, kind: string) => {
    const res = await m<LoadDto>('POST', '/loads', {
      semesterId,
      disciplineId,
      groupId,
      teacherId,
      kind,
      plannedHours: 32,
      controlForm: 'CREDIT',
    });
    expect(res.status).toBe(201);
    return res.body.id;
  };
  return { semesterId, groups, mk };
}

beforeAll(async () => {
  app = await buildTestApp();
  app.clock.today = () => '2026-08-25';

  const org = await createOrganization(prisma, 'rules', {
    mod: ['MODERATOR'],
    teacher: ['TEACHER'],
    teacher2: ['TEACHER'],
  });
  const other = await createOrganization(prisma, 'rules-other', {
    mod: ['MODERATOR'],
    teacher: ['TEACHER'],
  });
  orgs = [org.organizationId, other.organizationId];
  mod = client(app, await login(app, org.users['mod']?.email ?? ''));
  teacher = client(app, await login(app, org.users['teacher']?.email ?? ''));
  otherMod = client(app, await login(app, other.users['mod']?.email ?? ''));
  otherTeacher = client(app, await login(app, other.users['teacher']?.email ?? ''));
  ids.teacher = org.users['teacher']?.id ?? '';
  ids.teacher2 = org.users['teacher2']?.id ?? '';

  const college = await setupCollege(mod, ['ПДт-12', 'ПДт-13']);
  const [groupId = '', otherGroupId = ''] = college.groups;
  ids.practice = await college.mk(groupId, ids.teacher, 'PRACTICE');
  ids.lecture = await college.mk(groupId, ids.teacher, 'LECTURE');
  ids.lab = await college.mk(groupId, ids.teacher2, 'LAB');
  ids.otherGroupLecture = await college.mk(otherGroupId, ids.teacher, 'LECTURE');

  const student = await mod<{ id: string; enrollments: { id: string }[] }>('POST', '/students', {
    lastName: 'Бондар',
    firstName: 'Максим',
    groupId,
    fromDate: '2026-09-01',
  });
  ids.enrollment = student.body.enrollments[0]?.id ?? '';

  const otherCollege = await setupCollege(otherMod, ['ПДт-12']);
  ids.otherOrgLoad = await otherCollege.mk(
    otherCollege.groups[0] ?? '',
    other.users['teacher']?.id ?? '',
    'PRACTICE',
  );
});

afterAll(async () => {
  for (const id of orgs) {
    await prisma.changeLog.deleteMany({ where: { organizationId: id } });
    await deleteOrganization(prisma, id);
  }
  await prisma.$disconnect();
  await app.close();
});

describe('спільні правила оцінювання споріднених навантажень', () => {
  it('викладач: правила пишуться в усі власні споріднені, чуже й інша група не змінюються', async () => {
    const before = await rulesOf(ids.lab);
    const otherGroupBefore = await rulesOf(ids.otherGroupLecture);
    const current = await rulesOf(ids.lecture);
    const rules = { ...current, weights: { TEST: 3, ORAL: 1 }, minGrades: 2 };

    const res = await teacher<LoadDto>('PUT', `/loads/${ids.lecture}/grading-rules`, { rules });
    expect(res.status).toBe(200);
    expect(res.body.gradingRules).toMatchObject({ weights: { TEST: 3, ORAL: 1 }, minGrades: 2 });

    expect(await rulesOf(ids.practice)).toMatchObject({ weights: { TEST: 3, ORAL: 1 } });
    expect(await rulesOf(ids.lab)).toEqual(before);
    expect(await rulesOf(ids.otherGroupLecture)).toEqual(otherGroupBefore);

    // журнал (правила основного, PRACTICE) бачить зміну, зроблену на сторінці лекцій
    const book = await teacher<{ load: { gradingRules: GradingRules } }>(
      'GET',
      `/loads/${ids.lecture}/gradebook`,
    );
    expect(book.body.load.gradingRules).toMatchObject({ minGrades: 2 });
  });

  it('деканат: PATCH правил навантаження пише в усі споріднені, зокрема інших викладачів', async () => {
    const lab = (await mod<LoadDto>('GET', `/loads/${ids.lab}`)).body;
    const rules = { ...lab.gradingRules, minGrades: 5, maxUnexcusedAbsencePercent: 30 };
    const res = await mod<LoadDto>('PATCH', `/loads/${ids.lab}`, {
      gradingRules: rules,
      version: lab.version,
    });
    expect(res.status).toBe(200);
    for (const id of [ids.practice, ids.lecture, ids.lab])
      expect(await rulesOf(id)).toMatchObject({ minGrades: 5, maxUnexcusedAbsencePercent: 30 });
    expect((await rulesOf(ids.otherGroupLecture)).minGrades).not.toBe(5);
  });

  it('шкала блокується оцінками будь-якого спорідненого навантаження', async () => {
    const lessonId = uuidv7();
    await prisma.lesson.create({
      data: {
        id: lessonId,
        loadId: ids.practice,
        teacherId: ids.teacher,
        date: new Date('2026-09-07'),
        pairNumber: 1,
        hours: 2,
        status: 'HELD',
      },
    });
    await prisma.grade.create({
      data: { id: uuidv7(), enrollmentId: ids.enrollment, lessonId, kind: 'PRACTICE', value: 9 },
    });
    const rules = await rulesOf(ids.lecture);
    const newScale = rules.scale === 'HUNDRED' ? 'TWELVE' : 'HUNDRED';

    // оцінка стоїть на практичних, а шкалу міняють зі сторінки лекцій
    const locked = await teacher<{ code: string }>('PUT', `/loads/${ids.lecture}/grading-rules`, {
      rules: { ...rules, scale: newScale },
    });
    expect(locked.status).toBe(409);
    expect(locked.body.code).toBe('SCALE_LOCKED');

    const lab = (await mod<LoadDto>('GET', `/loads/${ids.lab}`)).body;
    const lockedPatch = await mod<{ code: string }>('PATCH', `/loads/${ids.lab}`, {
      gradingRules: { ...lab.gradingRules, scale: newScale },
      version: lab.version,
    });
    expect(lockedPatch.status).toBe(409);
    expect(lockedPatch.body.code).toBe('SCALE_LOCKED');

    // нічого не записано частково
    for (const id of [ids.practice, ids.lecture, ids.lab])
      expect((await rulesOf(id)).scale).toBe(rules.scale);

    // інша група без оцінок: шкалу змінити можна
    const free = await teacher<LoadDto>('PUT', `/loads/${ids.otherGroupLecture}/grading-rules`, {
      rules: { ...(await rulesOf(ids.otherGroupLecture)), scale: newScale },
    });
    expect(free.status).toBe(200);
    expect(free.body.gradingRules.scale).toBe(newScale);
  });

  it('ізоляція за коледжем: чужий коледж не пише й не зачіпає правила', async () => {
    const before = await rulesOf(ids.otherOrgLoad);
    const rules = { ...(await rulesOf(ids.practice)), minGrades: 7 };

    // навантаження чужого коледжу для них не існує
    expect(
      (await teacher('PUT', `/loads/${ids.otherOrgLoad}/grading-rules`, { rules })).status,
    ).toBe(404);
    expect(
      (await otherTeacher('PUT', `/loads/${ids.practice}/grading-rules`, { rules })).status,
    ).toBe(404);
    const practice = (await mod<LoadDto>('GET', `/loads/${ids.practice}`)).body;
    expect(
      (
        await otherMod('PATCH', `/loads/${ids.practice}`, {
          gradingRules: rules,
          version: practice.version,
        })
      ).status,
    ).toBe(404);

    expect(await rulesOf(ids.otherOrgLoad)).toEqual(before);
    expect((await rulesOf(ids.practice)).minGrades).not.toBe(7);
    expect((await rulesOf(ids.lab)).minGrades).not.toBe(7);
  });
});
