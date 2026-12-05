import { randomUUID } from 'node:crypto';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';

import { proposalText } from '@ge/domain';
import {
  type AttestationSheetDto,
  type DocumentDto,
  type GradebookDto,
  type LoadAttestationsDto,
  type LoadDto,
} from '@ge/shared';
import type { FastifyInstance } from 'fastify';
import PizZip from 'pizzip';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { buildApp } from '../../app.js';
import {
  buildTestApp,
  client,
  createOrganization,
  deleteOrganization,
  login,
  testEnv,
  testPrisma,
} from '../../test/helpers.js';

const prisma = testPrisma();
let app: FastifyInstance;
let pdfApp: FastifyInstance;
let gotenberg: Server;
let gotenbergFails = false;
let orgs: string[] = [];
let orgId = '';
let mod: ReturnType<typeof client>;
let teacher: ReturnType<typeof client>;
let teacher2: ReturnType<typeof client>;
let teacherCookie = '';
let teacherPdf: ReturnType<typeof client>;

const ids = {
  teacher: '',
  semesterId: '',
  examLoad: '',
  creditLoad: '',
  otherLoad: '',
  enrollments: [] as string[],
};

const lessonOn = async (date: string, loadId = ids.examLoad) => {
  const l = await prisma.lesson.findFirst({ where: { loadId, date: new Date(date) } });
  if (!l) throw new Error(`Немає заняття ${date}`);
  return l.id;
};
const grade = async (date: string, enrollmentId: string, value: number) =>
  teacher('POST', `/lessons/${await lessonOn(date)}/grades`, {
    enrollmentId,
    kind: 'PRACTICE',
    value,
  });
const sheet = async (kind: string, loadId = ids.examLoad) =>
  (await teacher<AttestationSheetDto>('GET', `/loads/${loadId}/attestations/${kind}`)).body;
const save = (kind: string, results: object[], loadId = ids.examLoad, who = teacher) =>
  who<AttestationSheetDto>('PUT', `/loads/${loadId}/attestations/${kind}/results`, { results });

const unzip = (buffer: Buffer) => new PizZip(buffer);

beforeAll(async () => {
  app = await buildTestApp();
  app.clock.today = () => '2026-09-01';

  const org = await createOrganization(prisma, 'att', {
    mod: ['MODERATOR'],
    teacher: ['TEACHER'],
    teacher2: ['TEACHER'],
  });
  orgs = [org.organizationId];
  orgId = org.organizationId;
  mod = client(app, await login(app, org.users['mod']?.email ?? ''));
  teacherCookie = await login(app, org.users['teacher']?.email ?? '');
  teacher = client(app, teacherCookie);
  teacher2 = client(app, await login(app, org.users['teacher2']?.email ?? ''));
  ids.teacher = org.users['teacher']?.id ?? '';

  await mod(
    'PUT',
    '/bells',
    [1, 2].map((n) => ({
      pairNumber: n,
      startsAt: `${String(7 + n).padStart(2, '0')}:30`,
      endsAt: `${String(8 + n).padStart(2, '0')}:50`,
    })),
  );
  const room = await mod<{ id: string }>('POST', '/rooms', { name: '214' });
  const year = await mod<{ id: string }>('POST', '/academic-years', {
    title: '2026/2027',
    startDate: '2026-09-01',
    endDate: '2027-06-30',
  });
  ids.semesterId = (
    await mod<{ id: string }>('POST', '/semesters', {
      academicYearId: year.body.id,
      number: 1,
      startDate: '2026-09-01',
      endDate: '2026-12-28',
      firstWeekParity: 'TOP',
      periods: [
        { kind: 'INTERIM_ATTESTATION', startDate: '2026-10-12', endDate: '2026-10-16' },
        { kind: 'EXAM_SESSION', startDate: '2026-12-15', endDate: '2026-12-28' },
      ],
    })
  ).body.id;
  await mod('POST', `/semesters/${ids.semesterId}/activate`);
  const cohort = await mod<{ id: string }>('POST', '/cohorts', {
    specialty: 'ПЗ',
    entryYear: 2026,
  });
  const groupId = (
    await mod<{ id: string }>('POST', '/groups', {
      cohortId: cohort.body.id,
      academicYearId: year.body.id,
      name: 'ПДт-12',
      course: 1,
    })
  ).body.id;
  for (const [lastName, firstName] of [
    ['Бондар', 'Максим'],
    ['Коваленко', 'Анна'],
    ['Мельник', 'Остап'],
  ]) {
    const s = await mod<{ enrollments: { id: string }[] }>('POST', '/students', {
      lastName,
      firstName,
      groupId,
      fromDate: '2026-09-01',
    });
    ids.enrollments.push(s.body.enrollments[0]?.id ?? '');
  }
  const disciplineId = (
    await mod<{ id: string }>('POST', '/disciplines', {
      title: 'Інформатика',
      shortTitle: 'Інф',
      color: '#3B6EA5',
    })
  ).body.id;
  const mk = async (teacherId: string, kind: string, controlForm: string) =>
    (
      await mod<LoadDto>('POST', '/loads', {
        semesterId: ids.semesterId,
        disciplineId,
        groupId,
        teacherId,
        kind,
        plannedHours: 40,
        controlForm,
      })
    ).body.id;
  ids.examLoad = await mk(ids.teacher, 'LECTURE', 'EXAM');
  ids.creditLoad = await mk(ids.teacher, 'PRACTICE', 'CREDIT');
  ids.otherLoad = await mk(org.users['teacher2']?.id ?? '', 'PRACTICE', 'CREDIT');

  const draft = await mod<{ id: string }>('POST', '/schedules', { semesterId: ids.semesterId });
  await mod('POST', `/schedules/${draft.body.id}/slots`, {
    loadId: ids.examLoad,
    weekday: 1,
    pairNumber: 1,
    roomId: room.body.id,
  });
  expect((await mod('POST', `/schedules/${draft.body.id}/publish`, {})).status).toBe(200);
  app.clock.today = () => '2026-11-09';

  // Усі минулі пари відмічені явно: невідмічені стали б авто-«н» і зіпсували б пропозиції (ADR-032)
  const past = await prisma.lesson.findMany({
    where: { load: { semesterId: ids.semesterId }, date: { lt: new Date('2026-11-09') } },
    select: { id: true, load: { select: { groupId: true } } },
  });
  const enrolled = await prisma.enrollment.findMany({
    where: { groupId: { in: [...new Set(past.map((l) => l.load.groupId))] }, deletedAt: null },
    select: { id: true, groupId: true },
  });
  await prisma.attendance.createMany({
    data: past.flatMap((l) =>
      enrolled
        .filter((e) => e.groupId === l.load.groupId)
        .map((e) => ({ lessonId: l.id, enrollmentId: e.id, status: 'PRESENT' as const })),
    ),
    skipDuplicates: true,
  });

  // Друга інстанція з Gotenberg (локальний фейк) для PDF
  gotenberg = createServer((req, res) => {
    req.resume();
    req.on('end', () => {
      if (gotenbergFails) {
        res.writeHead(500).end('boom');
      } else {
        res.writeHead(200, { 'content-type': 'application/pdf' }).end('%PDF-1.7 fake');
      }
    });
  });
  await new Promise<void>((resolve) => gotenberg.listen(0, '127.0.0.1', resolve));
  const port = (gotenberg.address() as AddressInfo).port;
  pdfApp = await buildApp({ ...testEnv(), GOTENBERG_URL: `http://127.0.0.1:${String(port)}` });
  pdfApp.clock.today = () => '2026-11-09';
  teacherPdf = client(pdfApp, await login(pdfApp, org.users['teacher']?.email ?? ''));
});

afterAll(async () => {
  await prisma.changeLog.deleteMany({ where: { organizationId: orgId } });
  for (const id of orgs) await deleteOrganization(prisma, id);
  await prisma.$disconnect();
  await app.close();
  await pdfApp.close();
  await new Promise((resolve) => gotenberg.close(resolve));
});

describe('модулі атестації', () => {
  it('набір модулів залежить від форми контролю; періоди беруться із семестру', async () => {
    const exam = await teacher<LoadAttestationsDto>('GET', `/loads/${ids.examLoad}/attestations`);
    expect(exam.status).toBe(200);
    expect(exam.body.modules.map((m) => m.kind)).toEqual([
      'INTERIM',
      'DIRECTOR_TEST',
      'AVERAGE',
      'EXAM',
    ]);
    expect(exam.body.modules[0]).toMatchObject({
      dateFrom: '2026-10-12',
      dateTo: '2026-10-16',
      total: 3,
      confirmed: 0,
    });
    // Директорська без свого періоду і середній — увесь семестр
    expect(exam.body.modules[2]).toMatchObject({ dateFrom: '2026-09-01', dateTo: '2026-12-28' });
    expect(exam.body.modules[3]).toMatchObject({ dateFrom: '2026-12-15', dateTo: '2026-12-28' });

    const credit = await teacher<LoadAttestationsDto>(
      'GET',
      `/loads/${ids.creditLoad}/attestations`,
    );
    expect(credit.body.modules.map((m) => m.kind)).toEqual(['INTERIM', 'DIRECTOR_TEST', 'AVERAGE']);
    expect((await sheetStatus('EXAM', ids.creditLoad)).status).toBe(422);
  });

  it('повторні запити не дублюють модулі семестру', async () => {
    await teacher('GET', `/loads/${ids.examLoad}/attestations`);
    expect(await prisma.attestation.count({ where: { semesterId: ids.semesterId } })).toBe(4);
  });
});

const sheetStatus = (kind: string, loadId: string) =>
  teacher('GET', `/loads/${loadId}/attestations/${kind}`);

describe('пропозиції', () => {
  it('рахуються за оцінками до кінця періоду; «н/а» з поясненням', async () => {
    const [a, b] = ids.enrollments;
    for (const [date, value] of [
      ['2026-09-07', 10],
      ['2026-09-14', 11],
      ['2026-09-21', 12],
    ] as const) {
      expect((await grade(date, a ?? '', value)).status).toBe(201);
    }
    expect((await grade('2026-09-07', b ?? '', 8)).status).toBe(201);
    // Після періоду проміжної атестації: на INTERIM не впливає, у AVERAGE враховується
    expect((await grade('2026-11-02', a ?? '', 5)).status).toBe(201);

    const interim = await sheet('INTERIM');
    expect(interim.range).toEqual({ from: '2026-09-01', to: '2026-10-16' });
    const first = interim.students.find((s) => s.enrollmentId === a);
    expect(first?.proposal).toMatchObject({ text: '11', isNa: false });
    expect(first?.proposal.explanation).toContain('середнє 11');
    const second = interim.students.find((s) => s.enrollmentId === b);
    expect(second?.proposal).toMatchObject({ text: 'н/а', isNa: true });
    expect(second?.proposal.explanation).toContain('замало оцінок');
    expect(first?.result).toBeNull();

    const average = await sheet('AVERAGE');
    expect(average.students.find((s) => s.enrollmentId === a)?.proposal.text).toBe('10');
  });
});

describe('підтвердження результатів', () => {
  it('перевіряє значення за шкалою й обов’язковість оцінки', async () => {
    const [a] = ids.enrollments;
    const bad = await save('INTERIM', [{ enrollmentId: a, final: '15', confirmed: true }]);
    expect(bad.status).toBe(422);
    expect(bad.body).toMatchObject({ code: 'INVALID_FINAL' });
    const empty = await save('INTERIM', [{ enrollmentId: a, final: null, confirmed: true }]);
    expect(empty.body).toMatchObject({ code: 'FINAL_REQUIRED' });
    const alien = await save('INTERIM', [
      { enrollmentId: '0190a000-0000-7000-8000-000000000000', final: '9', confirmed: true },
    ]);
    expect(alien.body).toMatchObject({ code: 'NOT_IN_ROSTER' });
    expect((await sheet('INTERIM')).students.every((s) => s.result === null)).toBe(true);
  });

  it('зберігає, підтверджує, фіксує в аудиті; чужі й деканат не пишуть', async () => {
    const [a, b] = ids.enrollments;
    const res = await save('INTERIM', [
      { enrollmentId: a, final: '11', confirmed: true },
      { enrollmentId: b, final: 'на', comment: 'не з’являвся', confirmed: false },
    ]);
    expect(res.status).toBe(200);
    expect(res.body.students.find((s) => s.enrollmentId === a)?.result).toMatchObject({
      final: '11',
      confirmed: true,
    });
    expect(res.body.students.find((s) => s.enrollmentId === b)?.result).toMatchObject({
      final: 'н/а',
      comment: 'не з’являвся',
      confirmed: false,
    });
    const logs = await prisma.changeLog.findMany({
      where: { organizationId: orgId, entity: 'AttestationResult' },
    });
    expect(logs).toHaveLength(2);

    // повтор без змін аудит не збільшує
    await save('INTERIM', [{ enrollmentId: a, final: '11', confirmed: true }]);
    expect(
      await prisma.changeLog.count({
        where: { organizationId: orgId, entity: 'AttestationResult' },
      }),
    ).toBe(2);

    const progress = await teacher<LoadAttestationsDto>(
      'GET',
      `/loads/${ids.examLoad}/attestations`,
    );
    expect(progress.body.modules[0]).toMatchObject({ confirmed: 1, total: 3 });

    expect(
      (
        await save(
          'INTERIM',
          [{ enrollmentId: a, final: '5', confirmed: true }],
          ids.examLoad,
          teacher2,
        )
      ).status,
    ).toBe(403);
    expect(
      (await save('INTERIM', [{ enrollmentId: a, final: '5', confirmed: true }], ids.examLoad, mod))
        .status,
    ).toBe(403);
    expect((await mod('GET', `/loads/${ids.examLoad}/attestations/INTERIM`)).status).toBe(200);
    expect((await teacher2('GET', `/loads/${ids.examLoad}/attestations/INTERIM`)).status).toBe(403);
  });

  it('закритий семестр доступний лише для читання', async () => {
    await prisma.semester.update({ where: { id: ids.semesterId }, data: { status: 'CLOSED' } });
    const res = await save('INTERIM', [
      { enrollmentId: ids.enrollments[0], final: '12', confirmed: true },
    ]);
    expect(res.body).toMatchObject({ code: 'SEMESTER_CLOSED' });
    await prisma.semester.update({ where: { id: ids.semesterId }, data: { status: 'ACTIVE' } });
  });
});

describe('відомості', () => {
  const poll = async (cli: ReturnType<typeof client>, id: string) => {
    for (let i = 0; i < 50; i++) {
      const res = await cli<DocumentDto>('GET', `/documents/${id}`);
      if (res.body.status !== 'PENDING') return res.body;
      await new Promise((r) => setTimeout(r, 100));
    }
    throw new Error('Документ не сформувався');
  };

  it('без підтверджених оцінок відомість не створюється', async () => {
    const res = await teacher('POST', '/documents', {
      kind: 'STATEMENT',
      format: 'DOCX',
      loadId: ids.examLoad,
      attestationKind: 'INTERIM',
    });
    expect(res.status).toBe(409);
    expect(res.body).toMatchObject({ code: 'ATTESTATION_NOT_CONFIRMED' });
  });

  it('формує DOCX з даними студентів; файл доступний лише автору', async () => {
    await save(
      'INTERIM',
      ids.enrollments.map((enrollmentId, i) => ({
        enrollmentId,
        final: ['11', 'н/а', '7'][i] ?? '7',
        confirmed: true,
      })),
    );
    const created = await teacher<DocumentDto>('POST', '/documents', {
      kind: 'STATEMENT',
      format: 'DOCX',
      loadId: ids.examLoad,
      attestationKind: 'INTERIM',
    });
    expect(created.status).toBe(202);
    expect(created.body).toMatchObject({ status: 'PENDING', format: 'DOCX' });
    await app.jobs.idle();
    const doc = await poll(teacher, created.body.id);
    expect(doc).toMatchObject({ status: 'READY', error: null });
    expect(doc.fileName).toMatch(/\.docx$/);

    const file = await app.inject({
      method: 'GET',
      url: `/api/v1/documents/${created.body.id}/file`,
      headers: { cookie: teacherCookie },
    });
    expect(file.statusCode).toBe(200);
    expect(file.headers['content-type']).toContain('wordprocessingml');
    expect(String(file.headers['content-disposition'])).toContain("filename*=UTF-8''");
    const xml = unzip(file.rawPayload).file('word/document.xml')?.asText() ?? '';
    for (const text of [
      'Бондар Максим',
      'Коваленко Анна',
      'Мельник Остап',
      'Проміжна атестація',
      'ПДт-12',
      'Інформатика',
      '2026/2027, 1 семестр',
    ]) {
      expect(xml).toContain(text);
    }
    expect(xml).toContain('Оцінено: 2. Не атестовано (н/а): 1');

    expect((await teacher2('GET', `/documents/${created.body.id}`)).status).toBe(404);
    expect(
      (
        await teacher2('POST', '/documents', {
          kind: 'STATEMENT',
          format: 'DOCX',
          loadId: ids.examLoad,
          attestationKind: 'INTERIM',
        })
      ).status,
    ).toBe(404);
    const list = await teacher<{ items: DocumentDto[] }>('GET', '/documents');
    expect(list.body.items.map((d) => d.id)).toContain(created.body.id);

    // той самий id: повторний запит повертає наявний документ
    const again = await teacher<DocumentDto>('POST', '/documents', {
      id: created.body.id,
      kind: 'STATEMENT',
      format: 'DOCX',
      loadId: ids.examLoad,
      attestationKind: 'INTERIM',
    });
    expect(again.body.id).toBe(created.body.id);
  });

  it('PDF: без Gotenberg — 422; з Gotenberg — конвертація; збій сервера → FAILED', async () => {
    const body = {
      kind: 'STATEMENT',
      format: 'PDF',
      loadId: ids.examLoad,
      attestationKind: 'INTERIM',
    };
    const off = await teacher('POST', '/documents', body);
    expect(off.status).toBe(422);
    expect(off.body).toMatchObject({ code: 'PDF_NOT_CONFIGURED' });

    expect((await teacherPdf<{ features: { pdf: boolean } }>('GET', '/me')).body.features.pdf).toBe(
      true,
    );
    const ok = await teacherPdf<DocumentDto>('POST', '/documents', body);
    await pdfApp.jobs.idle();
    const ready = await poll(teacherPdf, ok.body.id);
    expect(ready).toMatchObject({ status: 'READY', format: 'PDF' });
    expect(ready.fileName).toMatch(/\.pdf$/);

    gotenbergFails = true;
    const bad = await teacherPdf<DocumentDto>('POST', '/documents', body);
    await pdfApp.jobs.idle();
    const failed = await poll(teacherPdf, bad.body.id);
    gotenbergFails = false;
    expect(failed).toMatchObject({ status: 'FAILED', error: 'Помилка формування' });
    const file = await teacherPdf('GET', `/documents/${bad.body.id}/file`);
    expect(file.status).toBe(409);
  });
});

describe('експорт даних', () => {
  it('архів містить навантаження, журнали й сирі дані', async () => {
    const created = await teacher<DocumentDto>('POST', '/documents', { kind: 'DATA_EXPORT' });
    expect(created.status).toBe(202);
    expect(created.body.format).toBe('ZIP');
    await app.jobs.idle();
    const file = await app.inject({
      method: 'GET',
      url: `/api/v1/documents/${created.body.id}/file`,
      headers: { cookie: teacherCookie },
    });
    expect(file.statusCode).toBe(200);
    const zip = unzip(file.rawPayload);
    const names = Object.keys(zip.files);
    expect(names).toContain('README.txt');
    expect(names).toContain('loads.json');
    const journal = names.find((n) => n.startsWith('journal-01'));
    expect(journal).toBeDefined();
    const csv = zip.file(journal ?? '')?.asText() ?? '';
    expect(csv).toContain('Бондар Максим');
    expect(csv).toContain('2026-09-07 п1');
    const loads = JSON.parse(zip.file('loads.json')?.asText() ?? '[]') as unknown[];
    expect(loads).toHaveLength(2); // лише навантаження цього викладача
    expect(names.some((n) => n.startsWith('raw-'))).toBe(true);
  });
});

describe('ICS-підписка', () => {
  it('токен у URL без сесії; ротація скасовує старе посилання', async () => {
    const feed = await teacher<{ path: string }>('GET', '/me/calendar');
    expect(feed.status).toBe(200);
    expect(feed.body.path).toMatch(/^\/api\/v1\/calendar\/[\w-]+\.ics$/);
    expect((await teacher<{ path: string }>('GET', '/me/calendar')).body.path).toBe(feed.body.path);

    const ics = await app.inject({ method: 'GET', url: feed.body.path });
    expect(ics.statusCode).toBe(200);
    expect(ics.headers['content-type']).toContain('text/calendar');
    expect(ics.body).toContain('BEGIN:VCALENDAR');
    expect(ics.body).toContain('SUMMARY:Інф · ПДт-12');
    expect(ics.body).toContain('LOCATION:214');
    expect(ics.body).toContain('DTSTART:20261109T083000');

    const otherFeed = await teacher2<{ path: string }>('GET', '/me/calendar');
    const otherIcs = await app.inject({ method: 'GET', url: otherFeed.body.path });
    expect(otherIcs.body).not.toContain('SUMMARY:Інф');

    const rotated = await teacher<{ path: string }>('POST', '/me/calendar/rotate');
    expect(rotated.body.path).not.toBe(feed.body.path);
    expect((await app.inject({ method: 'GET', url: feed.body.path })).statusCode).toBe(404);
    expect((await app.inject({ method: 'GET', url: rotated.body.path })).statusCode).toBe(200);
    expect((await app.inject({ method: 'GET', url: '/api/v1/calendar/abc.ics' })).statusCode).toBe(
      404,
    );
    expect(
      (await app.inject({ method: 'GET', url: '/api/v1/calendar/zzzzzzzzzzzzzzzzzzzz.ics' }))
        .statusCode,
    ).toBe(404);
  });

  it('вимагає входу для керування посиланням', async () => {
    expect((await app.inject({ method: 'GET', url: '/api/v1/me/calendar' })).statusCode).toBe(401);
  });
});

describe('курси та колонки оцінювання', () => {
  it('дати атестації беруться з періодів курсу групи; спільні періоди діють для всіх', async () => {
    const year = await prisma.academicYear.findFirstOrThrow({ where: { organizationId: orgId } });
    const cohort = await prisma.cohort.findFirstOrThrow({ where: { organizationId: orgId } });
    const group2 = await mod<{ id: string }>('POST', '/groups', {
      cohortId: cohort.id,
      academicYearId: year.id,
      name: 'ПДт-22',
      course: 2,
    });
    const discipline = await prisma.discipline.findFirstOrThrow({
      where: { organizationId: orgId },
    });
    const load2 = await mod<LoadDto>('POST', '/loads', {
      semesterId: ids.semesterId,
      disciplineId: discipline.id,
      groupId: group2.body.id,
      teacherId: ids.teacher,
      kind: 'PRACTICE',
      plannedHours: 20,
      controlForm: 'CREDIT',
    });
    await prisma.semesterPeriod.create({
      data: {
        id: randomUUID(),
        semesterId: ids.semesterId,
        kind: 'INTERIM_ATTESTATION',
        course: 2,
        startDate: new Date('2026-09-28'),
        endDate: new Date('2026-10-09'),
      },
    });

    const second = await teacher<LoadAttestationsDto>(
      'GET',
      `/loads/${load2.body.id}/attestations`,
    );
    expect(second.body.modules[0]).toMatchObject({
      kind: 'INTERIM',
      course: 2,
      dateFrom: '2026-09-28',
      dateTo: '2026-10-09',
    });
    // Перший курс лишається зі спільним періодом (без курсу)
    const first = await teacher<LoadAttestationsDto>('GET', `/loads/${ids.examLoad}/attestations`);
    expect(first.body.modules[0]).toMatchObject({
      course: 1,
      dateFrom: '2026-10-12',
      dateTo: '2026-10-16',
    });
    // Смуга періодів у журналі теж за курсом групи: свій період заміщає спільний того ж виду
    const book = await teacher<GradebookDto>('GET', `/loads/${load2.body.id}/gradebook`);
    expect(book.body.periods).toEqual([
      { kind: 'INTERIM_ATTESTATION', startDate: '2026-09-28', endDate: '2026-10-09' },
      { kind: 'EXAM_SESSION', startDate: '2026-12-15', endDate: '2026-12-28' },
    ]);
  });

  it('оцінки колонок (без дат занять) потрапляють у журнал, середнє й модулі своєї атестації', async () => {
    const b = ids.enrollments[1] ?? '';
    const columns = [
      { title: 'Практична 1', attestationKind: 'INTERIM' as const, value: 9, ms: 1 },
      { title: 'Модуль 1', attestationKind: 'INTERIM' as const, value: 10, ms: 2 },
      { title: 'Практична 2', attestationKind: 'EXAM' as const, value: 1, ms: 3 },
    ];
    for (const c of columns) {
      const assessmentId = randomUUID();
      await prisma.assessment.create({
        data: {
          id: assessmentId,
          loadId: ids.examLoad,
          kind: 'LAB',
          title: c.title,
          maxScore: 12,
          attestationKind: c.attestationKind,
          createdAt: new Date(Date.UTC(2026, 8, 1, 0, 0, 0, c.ms)),
        },
      });
      await prisma.grade.create({
        data: { id: randomUUID(), enrollmentId: b, assessmentId, kind: 'PRACTICE', value: c.value },
      });
    }

    const book = await teacher<GradebookDto>('GET', `/loads/${ids.examLoad}/gradebook`);
    expect(book.body.assessments.map((a) => a.title)).toEqual([
      'Практична 1',
      'Модуль 1',
      'Практична 2',
    ]);
    const row = book.body.students.find((s) => s.enrollmentId === b);
    expect(Object.values(row?.assessmentGrades ?? {}).map((g) => g.value)).toEqual(
      expect.arrayContaining([9, 10, 1]),
    );
    // Разом із оцінкою за заняття (8): (8 + 9 + 10 + 1) / 4 = 7
    expect(row?.summary.gradesCount).toBe(4);
    expect(row?.summary.average).toBe(7);

    // Проміжна атестація: колонка з EXAM-атестації ще не потрапляє (її період пізніше)
    const interim = await sheet('INTERIM');
    const inInterim = interim.students.find((s) => s.enrollmentId === b);
    expect(inInterim?.gradesCount).toBe(3);
    expect(inInterim?.proposal.text).toBe('9');
    // Середній бал за семестр бачить усі
    const average = await sheet('AVERAGE');
    expect(average.students.find((s) => s.enrollmentId === b)?.gradesCount).toBe(4);
  });
});

describe('зведений журнал: усі види занять дисципліни й групи', () => {
  it('лекція й практична в одному журналі; чужі навантаження не підмішуються', async () => {
    const base = await prisma.teachingLoad.findFirstOrThrow({ where: { id: ids.creditLoad } });
    const teacher2Id = (
      await prisma.membership.findMany({
        where: { organizationId: orgId, roles: { has: 'TEACHER' }, userId: { not: ids.teacher } },
      })
    )[0]?.userId;
    const foreign = await mod<LoadDto>('POST', '/loads', {
      semesterId: ids.semesterId,
      disciplineId: base.disciplineId,
      groupId: base.groupId,
      teacherId: teacher2Id,
      kind: 'LAB',
      plannedHours: 10,
      controlForm: 'CREDIT',
    });
    const mkLesson = (loadId: string, teacherId: string, date: string, pairNumber: number) =>
      prisma.lesson.create({
        data: {
          id: randomUUID(),
          loadId,
          teacherId,
          date: new Date(date),
          pairNumber,
          status: 'HELD',
        },
      });
    const practical = await mkLesson(ids.creditLoad, ids.teacher, '2026-09-09', 2);
    const alien = await mkLesson(foreign.body.id, teacher2Id ?? '', '2026-09-09', 1); // чужого викладача

    const byLecture = await teacher<GradebookDto>('GET', `/loads/${ids.examLoad}/gradebook`);
    const byPractice = await teacher<GradebookDto>('GET', `/loads/${ids.creditLoad}/gradebook`);
    const lessonIds = (b: GradebookDto) => b.lessons.map((l) => l.id);
    expect(lessonIds(byLecture.body)).toContain(practical.id);
    expect(lessonIds(byLecture.body)).toEqual(lessonIds(byPractice.body));
    expect(byLecture.body.lessons.find((l) => l.id === practical.id)?.kind).toBe('PRACTICE');
    expect(new Set(byLecture.body.lessons.map((l) => l.kind))).toEqual(
      new Set(['LECTURE', 'PRACTICE']),
    );
    // Чуже навантаження (інший викладач) у журнал не потрапляє
    expect(lessonIds(byLecture.body)).not.toContain(alien.id);
    // Правила оцінювання — основного навантаження (практична, залік)
    expect(byLecture.body.load.gradingRules.scale).toBe(byPractice.body.load.gradingRules.scale);
  });

  it('пропозиція модуля рахується з усіх видів занять і збігається з журналом', async () => {
    const a = ids.enrollments[0] ?? '';
    // Практична (основне навантаження) без власних оцінок студента: лише лекційні (10, 11, 12, 5)
    const practice = await sheet('AVERAGE', ids.creditLoad);
    const row = practice.students.find((s) => s.enrollmentId === a);
    expect(row?.gradesCount).toBe(4);
    expect(row?.proposal).toMatchObject({ text: '10', isNa: false });
    const interim = await sheet('INTERIM', ids.creditLoad);
    expect(interim.students.find((s) => s.enrollmentId === a)?.proposal.text).toBe('11');

    // Відомість лекції й практичної та журнал дають однакову пропозицію для кожного студента
    const lecture = await sheet('AVERAGE', ids.examLoad);
    const book = await teacher<GradebookDto>('GET', `/loads/${ids.creditLoad}/gradebook`);
    for (const student of book.body.students) {
      const fromBook = proposalText(practice.load.scale, student.summary.proposal);
      const bySheet = (s: AttestationSheetDto) =>
        s.students.find((x) => x.enrollmentId === student.enrollmentId);
      expect(bySheet(practice)?.proposal.text).toBe(fromBook);
      expect(bySheet(lecture)?.proposal.text).toBe(fromBook);
      expect(bySheet(practice)?.average).toBe(student.summary.average);
    }
  });
});

describe('керування колонками оцінювання', () => {
  const column = { title: 'Практична 7', kind: 'LAB', attestationKind: 'INTERIM' };
  let assessmentId = '';
  let version = 0;

  it('створення: колонка належить журналу, максимум за шкалою; дубль назви — 409', async () => {
    const created = await teacher<{ id: string; maxScore: number; version: number }>(
      'POST',
      `/loads/${ids.examLoad}/assessments`,
      column,
    );
    expect(created.status).toBe(201);
    expect(created.body).toMatchObject({
      title: 'Практична 7',
      maxScore: 12,
      attestationKind: 'INTERIM',
    });
    assessmentId = created.body.id;
    version = created.body.version;

    const book = await teacher<GradebookDto>('GET', `/loads/${ids.creditLoad}/gradebook`);
    expect(book.body.assessments.map((a) => a.title)).toContain('Практична 7');

    // Така сама назва (без урахування регістру) у тому ж журналі — конфлікт
    const dup = await teacher('POST', `/loads/${ids.creditLoad}/assessments`, {
      ...column,
      title: 'практична 7',
    });
    expect(dup.status).toBe(409);
  });

  it('оцінка: виставлення, зміна, поза шкалою — 422, прибирання', async () => {
    const e = ids.enrollments[2] ?? '';
    const put = (value: number) =>
      teacher<{ id: string; value: number; version: number }>(
        'PUT',
        `/assessments/${assessmentId}/grades/${e}`,
        { value },
      );
    const first = await put(10);
    expect(first.status).toBe(200);
    expect(first.body.value).toBe(10);
    const second = await put(12);
    expect(second.body).toMatchObject({
      id: first.body.id,
      value: 12,
      version: first.body.version + 1,
    });
    expect((await put(13)).status).toBe(422);

    const book = await teacher<GradebookDto>('GET', `/loads/${ids.examLoad}/gradebook`);
    const row = book.body.students.find((s) => s.enrollmentId === e);
    expect(row?.assessmentGrades[assessmentId]?.value).toBe(12);

    const del = await teacher('DELETE', `/assessments/${assessmentId}/grades/${e}`);
    expect(del.status).toBe(204);
    const after = await teacher<GradebookDto>('GET', `/loads/${ids.examLoad}/gradebook`);
    expect(
      after.body.students.find((s) => s.enrollmentId === e)?.assessmentGrades[assessmentId],
    ).toBeUndefined();
  });

  it('студент не зі складу журналу — 422; чужий викладач не має доступу', async () => {
    const stranger = await teacher(
      'PUT',
      `/assessments/${assessmentId}/grades/00000000-0000-4000-8000-000000000000`,
      { value: 9 },
    );
    expect(stranger.status).toBe(422);
    const foreign = await teacher2(
      'PUT',
      `/assessments/${assessmentId}/grades/${ids.enrollments[0] ?? ''}`,
      {
        value: 9,
      },
    );
    expect([403, 404]).toContain(foreign.status);
    expect(
      (await teacher2('DELETE', `/assessments/${assessmentId}`)).status,
    ).toBeGreaterThanOrEqual(403);
  });

  it('перейменування й привʼязка до атестації; застаріла версія — 409', async () => {
    const renamed = await teacher<{ title: string; attestationKind: string; version: number }>(
      'PATCH',
      `/assessments/${assessmentId}`,
      { title: 'Модуль 7', kind: 'TEST', attestationKind: 'DIRECTOR_TEST', version },
    );
    expect(renamed.status).toBe(200);
    expect(renamed.body).toMatchObject({ title: 'Модуль 7', attestationKind: 'DIRECTOR_TEST' });
    const stale = await teacher('PATCH', `/assessments/${assessmentId}`, { title: 'X', version });
    expect(stale.status).toBe(409);
  });

  it('видалення прибирає колонку й її оцінки', async () => {
    const e = ids.enrollments[0] ?? '';
    await teacher('PUT', `/assessments/${assessmentId}/grades/${e}`, { value: 7 });
    expect((await teacher('DELETE', `/assessments/${assessmentId}`)).status).toBe(204);
    const book = await teacher<GradebookDto>('GET', `/loads/${ids.examLoad}/gradebook`);
    expect(book.body.assessments.map((a) => a.id)).not.toContain(assessmentId);
    expect(await prisma.grade.count({ where: { assessmentId, deletedAt: null } })).toBe(0);
  });
});
