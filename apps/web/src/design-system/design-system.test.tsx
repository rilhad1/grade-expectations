import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { ATTENDANCE_META, gradeLevel } from './attendance';
import { IconEye } from './icons';

import {
  AttendanceChip,
  Button,
  Checkbox,
  ConfirmDialog,
  Field,
  FilterToggle,
  GradeChip,
  Input,
  JournalCell,
  SegmentedControl,
  SyncStatus,
  syncLabel,
} from './index';

describe('gradeLevel', () => {
  it('100-бальна шкала: <50 низька, 50–74 середня, від 75 висока', () => {
    expect(gradeLevel(49, 100)).toBe('low');
    expect(gradeLevel(50, 100)).toBe('mid');
    expect(gradeLevel(74, 100)).toBe('mid');
    expect(gradeLevel(75, 100)).toBe('high');
  });
  it('12-бальна шкала дає ті самі межі у відсотках: <6, 6–8, 9–12', () => {
    expect(gradeLevel(5, 12)).toBe('low');
    expect(gradeLevel(6, 12)).toBe('mid');
    expect(gradeLevel(8, 12)).toBe('mid');
    expect(gradeLevel(9, 12)).toBe('high');
  });
});

describe('AttendanceChip', () => {
  it('кожен стан має літеру й доступне ім’я, не лише колір', () => {
    const { rerender } = render(<AttendanceChip state="present" />);
    expect(screen.getByRole('img', { name: 'був' })).toHaveTextContent('Б');
    rerender(<AttendanceChip state="excused" />);
    expect(screen.getByRole('img', { name: ATTENDANCE_META.excused.name })).toHaveTextContent('нп');
    rerender(<AttendanceChip state="late" />);
    expect(screen.getByRole('img', { name: 'запізнився' })).toHaveTextContent('з');
  });
  it('автоматичне «н» відрізняється від ручного іменем і пунктирною межею', () => {
    const { rerender } = render(<AttendanceChip state="absent" />);
    expect(screen.getByRole('img', { name: 'не був' })).not.toHaveClass('border-dashed');
    rerender(<AttendanceChip state="auto" />);
    const auto = screen.getByRole('img', { name: /автоматично/ });
    expect(auto).toHaveClass('border-dashed');
    expect(auto).toHaveTextContent('н');
  });
  it('«не відмічено» без літери', () => {
    render(<AttendanceChip state="unmarked" />);
    expect(screen.getByRole('img', { name: 'не відмічено' })).toBeEmptyDOMElement();
  });
});

describe('GradeChip', () => {
  it('показує число й рівень від максимуму шкали', () => {
    render(<GradeChip value={8} max={12} />);
    expect(screen.getByText('8')).toHaveClass('bg-grade-mid-bg');
  });
});

describe('Button', () => {
  it('у стані loading ігнорує клік, лишається в фокусі й має aria-busy', async () => {
    const onClick = vi.fn();
    render(
      <Button loading onClick={onClick}>
        Зберегти
      </Button>,
    );
    const btn = screen.getByRole('button', { name: 'Зберегти' });
    await userEvent.click(btn);
    expect(onClick).not.toHaveBeenCalled();
    expect(btn).toHaveAttribute('aria-busy', 'true');
    expect(btn).not.toBeDisabled();
  });
  it('звичайна кнопка викликає onClick', async () => {
    const onClick = vi.fn();
    render(<Button onClick={onClick}>Додати</Button>);
    await userEvent.click(screen.getByRole('button', { name: 'Додати' }));
    expect(onClick).toHaveBeenCalledTimes(1);
  });
});

describe('Field', () => {
  it('зв’язує підпис, поле й помилку', () => {
    render(
      <Field label="Оцінка" error="Максимум за шкалою групи: 100">
        {(c) => <Input defaultValue="112" {...c} />}
      </Field>,
    );
    const input = screen.getByLabelText('Оцінка');
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toHaveAccessibleDescription('Максимум за шкалою групи: 100');
  });
});

describe('SegmentedControl', () => {
  function Demo() {
    const [v, setV] = useState('all');
    return (
      <SegmentedControl
        ariaLabel="Вид заняття"
        value={v}
        onValueChange={setV}
        options={[
          { value: 'all', label: 'Усі' },
          { value: 'lecture', label: 'Лекції' },
        ]}
      />
    );
  }
  it('змінює вибір і не дозволяє зняти його повторним кліком', async () => {
    render(<Demo />);
    await userEvent.click(screen.getByRole('radio', { name: 'Лекції' }));
    expect(screen.getByRole('radio', { name: 'Лекції' })).toBeChecked();
    await userEvent.click(screen.getByRole('radio', { name: 'Лекції' }));
    expect(screen.getByRole('radio', { name: 'Лекції' })).toBeChecked();
  });
});

describe('Checkbox і FilterToggle', () => {
  it('чекбокс перемикається', async () => {
    render(<Checkbox label="Відмічено" />);
    const box = screen.getByRole('checkbox', { name: 'Відмічено' });
    await userEvent.click(box);
    expect(box).toBeChecked();
  });
  it('фільтр показує «вкл/викл» словом і aria-pressed', async () => {
    const onChange = vi.fn();
    render(
      <FilterToggle icon={IconEye} label="Майбутні" pressed={false} onPressedChange={onChange} />,
    );
    const btn = screen.getByRole('button', { name: /Майбутні/ });
    expect(btn).toHaveAttribute('aria-pressed', 'false');
    expect(btn).toHaveTextContent('викл');
    await userEvent.click(btn);
    expect(onChange).toHaveBeenCalledWith(true);
  });
});

describe('SyncStatus', () => {
  it('підписує стани словами й числом черги', () => {
    expect(syncLabel('pending', 3)).toBe('Очікує синхронізації (3)');
    expect(syncLabel('conflict', 1)).toBe('Конфлікт (1)');
    expect(syncLabel('synced')).toBe('Синхронізовано');
    render(<SyncStatus state="offline" />);
    expect(screen.getByRole('status')).toHaveTextContent('Офлайн: збережено локально');
  });
  it('компактний режим лишає слово в aria-label', () => {
    render(<SyncStatus state="pending" count={3} compact />);
    expect(screen.getByRole('status', { name: 'Очікує синхронізації (3)' })).toHaveTextContent('3');
  });
});

describe('JournalCell', () => {
  it('позначає виділену, помилкову й заблоковану клітинки атрибутами доступності', () => {
    render(
      <>
        <JournalCell selected>1</JournalCell>
        <JournalCell error>2</JournalCell>
        <JournalCell blocked>3</JournalCell>
      </>,
    );
    const cells = screen.getAllByRole('gridcell');
    expect(cells[0]).toHaveAttribute('aria-selected', 'true');
    expect(cells[1]).toHaveAttribute('aria-invalid', 'true');
    expect(cells[2]).toHaveAttribute('aria-disabled', 'true');
  });
});

describe('ConfirmDialog', () => {
  it('підтвердження викликає onConfirm і закриває діалог; фокус на «Скасувати»', async () => {
    const onConfirm = vi.fn();
    const onOpenChange = vi.fn();
    render(
      <ConfirmDialog
        open
        onOpenChange={onOpenChange}
        title="Студента не відмічено"
        description="Відмітити присутнім і поставити оцінку?"
        confirmLabel="Відмітити й поставити"
        onConfirm={onConfirm}
      />,
    );
    expect(screen.getByRole('alertdialog', { name: 'Студента не відмічено' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Скасувати' })).toHaveFocus();
    await userEvent.click(screen.getByRole('button', { name: 'Відмітити й поставити' }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});
