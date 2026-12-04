import { useState } from 'react';
import type { ReactNode } from 'react';

import {
  AttendanceChip,
  Badge,
  Button,
  Card,
  Checkbox,
  ConfirmDialog,
  EmptyState,
  Field,
  FilterToggle,
  GradeChip,
  GroupSwitcher,
  Icon,
  Input,
  JournalCell,
  Kbd,
  Menu,
  MenuContent,
  MenuItem,
  MenuSeparator,
  MenuTrigger,
  Progress,
  SegmentedControl,
  Select,
  Skeleton,
  Switch,
  SyncStatus,
  Table,
  TableWrap,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  Td,
  Textarea,
  Th,
  Toast,
  ToastProvider,
  ToastViewport,
  Tooltip,
  TooltipProvider,
  icons,
} from '../../design-system';
import type { AttendanceState } from '../../design-system';
import tokens from '../../design-system/tokens.json';

const ATTENDANCE: AttendanceState[] = ['present', 'absent', 'excused', 'late', 'unmarked', 'auto'];
const ICON_LIST = Object.entries(icons);

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section aria-label={title} className="flex flex-col gap-12">
      <h2 className="m-0 text-title">{title}</h2>
      {children}
    </section>
  );
}

const Row = ({ children }: { children: ReactNode }) => (
  <div className="flex flex-wrap items-center gap-12">{children}</div>
);

/** Огляд дизайн-системи «Свіжа» (лише dev-збірка): токени й усі компоненти в обох темах. */
export function DesignSystemPage() {
  const [dark, setDark] = useState(
    () => document.documentElement.getAttribute('data-color-scheme') === 'dark',
  );
  const [seg, setSeg] = useState('practice');
  const [group, setGroup] = useState('32');
  const [filters, setFilters] = useState({ held: true, future: false });
  const [dialog, setDialog] = useState(false);
  const [toast, setToast] = useState(false);

  const toggleTheme = (next: boolean) => {
    setDark(next);
    document.documentElement.setAttribute('data-color-scheme', next ? 'dark' : 'light');
  };

  return (
    <TooltipProvider>
      <ToastProvider>
        <main className="mx-auto flex max-w-[1180px] flex-col gap-32 bg-bg p-24 font-sans text-body text-ink">
          <header className="flex flex-wrap items-center justify-between gap-12">
            <h1 className="m-0 text-display">Дизайн-система «Свіжа»</h1>
            <Switch label="Темна тема" checked={dark} onCheckedChange={toggleTheme} />
          </header>

          <Section title="Кольори">
            <div className="grid grid-cols-[repeat(auto-fill,minmax(168px,1fr))] gap-8">
              {tokens.color.tokens.map((t) => (
                <div
                  key={t.name}
                  className="flex items-center gap-8 rounded-md border border-border bg-surface p-8"
                >
                  <span
                    className="h-32 w-32 shrink-0 rounded-sm border border-border"
                    style={{ background: `var(--${t.name})` }}
                  />
                  <span className="text-caption">{t.name}</span>
                </div>
              ))}
            </div>
          </Section>

          <Section title="Типографіка">
            {tokens.type.groups.flatMap((g) =>
              g.styles.map((s) => (
                <p
                  key={s.name}
                  className="m-0 tabular-nums"
                  style={{
                    fontSize: `var(--text-${s.name}-size)`,
                    lineHeight: `var(--text-${s.name}-leading)`,
                    fontWeight: s.fontWeight,
                  }}
                >
                  {s.name}: {s.sample}
                </p>
              )),
            )}
          </Section>

          <Section title="Кнопки">
            <Row>
              <Button variant="primary" icon={icons.IconPlus}>
                Додати заняття
              </Button>
              <Button icon={icons.IconDownload}>Експорт</Button>
              <Button variant="ghost">Скинути відмітки</Button>
              <Button variant="danger" icon={icons.IconTrash}>
                Видалити заняття
              </Button>
              <Button iconOnly icon={icons.IconArrowBackUp} aria-label="Скасувати дію" />
              <Button variant="primary" loading>
                Зберігаємо
              </Button>
              <Button variant="primary" disabled>
                Зберегти
              </Button>
            </Row>
            <Row>
              <Button size="dense">Щільна</Button>
              <Button>Звичайна</Button>
              <Button size="touch" variant="primary">
                Відмітити всіх присутніми
              </Button>
            </Row>
          </Section>

          <Section title="Поля й вибір">
            <div className="grid grid-cols-3 gap-16">
              <Field label="Тема пари">
                {(c) => <Input placeholder="Принтери: будова та принцип дії" {...c} />}
              </Field>
              <Field label="Оцінка" error="Максимум за шкалою групи: 100">
                {(c) => <Input defaultValue="112" {...c} />}
              </Field>
              <Field label="Вид заняття">
                {(c) => (
                  <Select {...c}>
                    <option>Практична</option>
                    <option>Лекція</option>
                  </Select>
                )}
              </Field>
              <Field label="Аудиторія" hint="Змінюється в розкладі">
                {(c) => <Input defaultValue="214" disabled {...c} />}
              </Field>
              <Field className="col-span-2" label="Домашнє завдання">
                {(c) => <Textarea placeholder="Що підготувати до наступної пари" {...c} />}
              </Field>
            </div>
            <Row>
              <Checkbox label="Відмічено" defaultChecked />
              <Checkbox label="Не відмічено" />
              <Checkbox label="Недоступно" disabled />
              <Switch label="Показати неактивних студентів" />
            </Row>
          </Section>

          <Section title="Сегменти, вкладки, групи, фільтри">
            <Row>
              <SegmentedControl
                ariaLabel="Вид заняття"
                value={seg}
                onValueChange={setSeg}
                options={[
                  { value: 'all', label: 'Усі' },
                  { value: 'lecture', label: 'Лекції' },
                  { value: 'practice', label: 'Практичні' },
                  { value: 'lab', label: 'Лабораторні' },
                ]}
              />
              <GroupSwitcher
                value={group}
                onValueChange={setGroup}
                groups={[
                  { id: '31', label: 'КІт-31', count: 26 },
                  { id: '32', label: 'КІт-32', count: 24 },
                  { id: '33', label: 'КІт-33', count: 22 },
                  { id: '34', label: 'КІт-34', count: 25 },
                ]}
              />
              <FilterToggle
                icon={icons.IconCircleCheck}
                label="Проведені"
                pressed={filters.held}
                onPressedChange={(held) => {
                  setFilters((f) => ({ ...f, held }));
                }}
              />
              <FilterToggle
                icon={icons.IconCalendarTime}
                label="Майбутні"
                pressed={filters.future}
                onPressedChange={(future) => {
                  setFilters((f) => ({ ...f, future }));
                }}
              />
            </Row>
            <Tabs defaultValue="journal">
              <TabsList>
                <TabsTrigger value="journal">Журнал</TabsTrigger>
                <TabsTrigger value="modules">Підсумки модулів</TabsTrigger>
                <TabsTrigger value="plan">Тематичний план</TabsTrigger>
              </TabsList>
              <TabsContent value="journal" className="pt-12 text-body-sm text-ink-muted">
                Вкладка «Журнал»
              </TabsContent>
              <TabsContent value="modules" className="pt-12 text-body-sm text-ink-muted">
                Вкладка «Підсумки модулів»
              </TabsContent>
              <TabsContent value="plan" className="pt-12 text-body-sm text-ink-muted">
                Вкладка «Тематичний план»
              </TabsContent>
            </Tabs>
          </Section>

          <Section title="Відвідуваність, оцінки, клітинка">
            <Row>
              {ATTENDANCE.map((s) => (
                <AttendanceChip key={s} state={s} />
              ))}
              <AttendanceChip state="present" large />
            </Row>
            <Row>
              <GradeChip value={40} />
              <GradeChip value={64} />
              <GradeChip value={91} />
              <GradeChip value={5} max={12} />
              <GradeChip value={8} max={12} />
              <GradeChip value={11} max={12} />
            </Row>
            <Row>
              <JournalCell />
              <JournalCell>
                <AttendanceChip state="present" />
              </JournalCell>
              <JournalCell selected>
                <AttendanceChip state="present" />
              </JournalCell>
              <JournalCell active wide>
                <GradeChip value={91} />
              </JournalCell>
              <JournalCell editing wide>
                <input
                  aria-label="Оцінка"
                  defaultValue="9"
                  className="w-full border-0 bg-transparent text-center font-bold outline-none"
                />
              </JournalCell>
              <JournalCell error wide>
                112
              </JournalCell>
              <JournalCell sync="pending" wide>
                <GradeChip value={64} />
              </JournalCell>
              <JournalCell sync="conflict" wide>
                <GradeChip value={55} />
              </JournalCell>
              <JournalCell blocked />
              <JournalCell proposal wide>
                82
              </JournalCell>
            </Row>
          </Section>

          <Section title="Синхронізація">
            <Row>
              <SyncStatus state="synced" />
              <SyncStatus state="syncing" />
              <SyncStatus state="pending" count={3} />
              <SyncStatus state="offline" />
              <SyncStatus state="conflict" count={1} />
              <SyncStatus state="pending" count={3} compact />
            </Row>
          </Section>

          <Section title="Таблиця">
            <TableWrap className="max-h-[220px] max-w-[760px]">
              <Table dense>
                <thead>
                  <tr>
                    <Th sticky groupEnd>
                      № і прізвище
                    </Th>
                    <Th>12.10</Th>
                    <Th today>14.10</Th>
                    <Th>Практична 1</Th>
                  </tr>
                </thead>
                <tbody>
                  {['Бондаренко Андрій', 'Гончар Софія', 'Коваль Максим', 'Шевченко Роман'].map(
                    (n, i) => (
                      <tr key={n}>
                        <Td sticky groupEnd>
                          {i + 1} {n}
                        </Td>
                        <Td>
                          <AttendanceChip state={i === 2 ? 'absent' : 'present'} />
                        </Td>
                        <Td today>
                          <AttendanceChip state={i === 2 ? 'auto' : 'unmarked'} />
                        </Td>
                        <Td>{i === 2 ? null : <GradeChip value={[78, 91, 0, 42][i] ?? 0} />}</Td>
                      </tr>
                    ),
                  )}
                </tbody>
              </Table>
            </TableWrap>
          </Section>

          <Section title="Картки, бейджі, прогрес, скелетон, стани">
            <Row>
              <Badge>Лекція</Badge>
              <Badge tone="success" icon={icons.IconCircleCheck}>
                Підтверджено
              </Badge>
              <Badge tone="warning" icon={icons.IconAlertTriangle}>
                Пропозиція
              </Badge>
              <Badge tone="danger" icon={icons.IconAlertCircle}>
                Є пропуски
              </Badge>
              <Badge tone="info" icon={icons.IconArrowsExchange}>
                Потік
              </Badge>
            </Row>
            <div className="grid grid-cols-2 gap-16">
              <Card>
                <b>Периферійні пристрої</b>
                <p className="mb-12 mt-0 text-caption text-ink-muted">КІт-31…34 · лекція</p>
                <Progress value={62} label="Години за планом" />
                <p className="mb-0 mt-4 text-caption text-ink-muted">Проведено 31 з 50 годин</p>
              </Card>
              <Card selected>
                <b>Периферійні пристрої</b>
                <p className="mb-12 mt-0 text-caption text-ink-muted">КІт-32 · практична</p>
                <Skeleton className="w-[60%]" />
              </Card>
            </div>
            <EmptyState
              icon={icons.IconUsers}
              title="У групі ще немає студентів"
              description="Додайте студентів у розділі «Групи», і журнал з'явиться тут."
              action={<Button variant="primary">Відкрити групи</Button>}
            />
          </Section>

          <Section title="Діалоги, меню, підказки, тости">
            <Row>
              <Button
                onClick={() => {
                  setDialog(true);
                }}
              >
                Діалог підтвердження
              </Button>
              <Menu>
                <MenuTrigger asChild>
                  <Button icon={icons.IconDotsVertical}>Дії</Button>
                </MenuTrigger>
                <MenuContent>
                  <MenuItem icon={icons.IconChecks} shortcut="Б">
                    Усі присутні
                  </MenuItem>
                  <MenuItem icon={icons.IconArrowBackUp} shortcut="Ctrl+Z">
                    Скасувати
                  </MenuItem>
                  <MenuSeparator />
                  <MenuItem icon={icons.IconTrash} danger>
                    Очистити клітинки
                  </MenuItem>
                </MenuContent>
              </Menu>
              <Tooltip content="Студента не відмічено: оцінку можна поставити лише присутньому">
                <Button iconOnly icon={icons.IconLock} aria-label="Заблоковано" />
              </Tooltip>
              <Button
                onClick={() => {
                  setToast(true);
                }}
              >
                Показати тост конфлікту
              </Button>
              <span className="text-caption text-ink-muted">
                Клавіші: <Kbd>Б</Kbd> <Kbd>н</Kbd> <Kbd>Ctrl</Kbd>+<Kbd>Z</Kbd>
              </span>
            </Row>
            <ConfirmDialog
              open={dialog}
              onOpenChange={setDialog}
              title="Студента не відмічено"
              description="Відмітити присутнім і поставити оцінку?"
              confirmLabel="Відмітити й поставити"
              onConfirm={() => undefined}
            />
            <Toast
              tone="danger"
              title="Зміну замінено новішою з іншого пристрою"
              description="Було 64 → стало 70"
              open={toast}
              onOpenChange={setToast}
            />
          </Section>

          <Section title="Іконки">
            <div className="grid grid-cols-[repeat(auto-fill,minmax(112px,1fr))] gap-8">
              {ICON_LIST.map(([name, Glyph]) => (
                <div
                  key={name}
                  className="flex flex-col items-center gap-4 rounded-md border border-border bg-surface p-8 text-center"
                >
                  <Icon as={Glyph} />
                  <code className="text-caption text-ink-muted">{name.replace(/^Icon/, '')}</code>
                </div>
              ))}
            </div>
          </Section>
        </main>
        <ToastViewport />
      </ToastProvider>
    </TooltipProvider>
  );
}
