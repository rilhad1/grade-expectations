# Дизайн-система «Свіжа»

Єдина дизайн-система застосунку (ADR-031). Старий UI на MUI видалено; **усі екрани пишуться лише на ній**. Код: `apps/web/src/design-system/`. Живий огляд токенів і компонентів: `/design-system` (лише dev).

## Стек і файли

| Файл                                     | Призначення                                                                                                                      |
| ---------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| `design-system/tokens.json`              | **Єдине джерело** токенів: кольори (світла й темна теми), типографіка, відступи, радіуси, тіні, розміри контролів, z-index, рух. |
| `design-system/tokens.css`               | Генерується: `pnpm --filter @ge/web tokens`. Руками не редагувати.                                                               |
| `apps/web/tailwind.config.ts`            | Читає `tokens.json`. Tailwind 3.4, preflight увімкнено.                                                                          |
| `design-system/components/*`, `index.ts` | Компоненти на Radix + Tailwind. Імпортувати лише з `design-system` (index).                                                      |
| `design-system/icons.ts`                 | Іконки Tabler. Нову іконку додавати сюди.                                                                                        |
| `app/themeStore.ts`                      | Тема: ключ `ge-theme`, атрибут `data-color-scheme` на `<html>`.                                                                  |
| `shared/i18n/uk.ts`                      | Усі тексти інтерфейсу (українською).                                                                                             |

Нову токен-значення додавати в `tokens.json`, потім `pnpm --filter @ge/web tokens`. Не хардкодити кольори, розміри й відступи в компонентах.

## Токени

- **Відступи за пікселями:** `p-8` = 8px, `gap-12` = 12px (шкала 2, 4, 6, 8, 12, 16, 20, 24…).
- **Кольори (семантичні):** `bg`, `surface`, `surface-sunken`, `surface-zebra`, `border` (декор), `border-control` (межі керованих елементів, ≥3:1), `ink`, `ink-muted`, `ink-disabled`, `accent` (+ `-hover`, `-soft`, `-ink`), `on-accent`, `focus`, пари `success/warn/danger/info-bg|fg`. Користуватись іменами, не hex.
- **Типографіка:** шрифт Nunito Sans; стилі `display`, `title`, `heading`, `subheading`, тіло, підписи (див. `tokens.json` → `type`).
- **Радіуси:** `sm` 6 (клітинки, чипи), `md` 10 (поля, кнопки), `lg` 14 (картки, таблиці), `xl` 20 (діалоги), `pill`.
- **Висоти контролів:** `control-dense` 28 (таблиці на ноутбуці), `control-default` 36 (форми), `control-touch` 48 (телефон, ціль дотику ≥44).
- **Рух:** `dur-fast` 90 / `dur-base` 160 / `dur-slow` 240 мс; за `prefers-reduced-motion` тривалості 0.
- **z-index:** sticky 10, header 20, drawer 30, dialog 40, popover 50, toast 60.

## Компоненти

`Button` (варіанти `primary | secondary | ghost | danger`, розміри `dense | default | touch`, `iconOnly`, `loading`, `icon`; `asChild` немає, для переходів `useNavigate`), `Field` (render-prop `{(c) => <Input {...c} />}`) з `Input`/`Select`/`Textarea`, `Checkbox`, `Switch`, `SegmentedControl`, `Tabs*`, `GroupSwitcher`, `Badge`, `Card` (`p-*` у className прибирає типовий padding), `Progress`, `Skeleton`, `EmptyState`, `Kbd`, `Dialog`/`DialogContent` (`title`, `description`, `wide`)/`DialogFooter`/`DialogClose`, `ConfirmDialog`, `Menu*`, `Tooltip`, `Toast*`, `Table`/`TableWrap`/`Th`/`Td` (`stickyEnd` для закріпленої правої колонки), `SyncStatus`, `FilterToggle`; журнальні: `AttendanceChip`, `AttendanceButtons`, `GradeChip`, `JournalCell`.

## Правила

1. **Стан ніколи не передається лише кольором:** поруч слово або іконка (відвідуваність Б/н/нп/з, статуси, помилки).
2. **Доступність:** кільце фокуса `focus` видиме завжди при клавіатурі; контраст тексту ≥4.5:1, меж керованих елементів ≥3:1; ціль дотику на телефоні ≥44px.
3. **Тема:** світла й темна, лише через токени. Перевіряти екран в обох.
4. **Телефон (375px):** без горизонтального переповнення сторінки; широкі таблиці лише в `TableWrap` із прокруткою; кнопки дій у рядках таблиці на малих екранах лише іконки з `aria-label` (`<span className="max-sm:sr-only">`); поля мають `min-w-0`.
5. **Тексти** лише з `uk.ts`, помилки через `ErrorText` (`shared/ErrorText.tsx`).
6. **Порядок списків:** курс → предмет → група (`shared/sort.ts`).
7. **Селектори в e2e:** брати з `aria-label`/ролей, `exact: true`; `data-testid` конструктора розкладу (`zone-D-P-PARITY`, `load-ID`, `slot-ID`) не міняти.
8. Нові екрани не тягнуть MUI/Emotion/Golos Text (видалено).

## Відвідуваність (ADR-032)

Чипи Б (був), н (немає), нп (поважна), з (запізнився); авто-«н» (`Attendance.auto`) має окреме підсвічування. За замовчуванням ніхто не відмічений.
