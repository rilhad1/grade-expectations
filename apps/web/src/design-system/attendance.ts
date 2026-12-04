/** Стани відмітки: був, н, нп, запізнився, не відмічено й автоматичне «н» (поставила система після пари). */
export type AttendanceState = 'present' | 'absent' | 'excused' | 'late' | 'unmarked' | 'auto';

export const ATTENDANCE_META: Record<AttendanceState, { letter: string; name: string }> = {
  present: { letter: 'Б', name: 'був' },
  absent: { letter: 'н', name: 'не був' },
  excused: { letter: 'нп', name: 'не був за поважною причиною' },
  late: { letter: 'з', name: 'запізнився' },
  unmarked: { letter: '', name: 'не відмічено' },
  auto: { letter: 'н', name: 'н, поставлено автоматично після пари' },
};

export type GradeLevel = 'low' | 'mid' | 'high';

/**
 * Рівень оцінки за відсотком шкали групи: нижче 50% низька, 50–74% середня, від 75% висока.
 * 12-бальна: <6, 6–8, 9–12; 100-бальна: <50, 50–74, 75–100.
 */
export function gradeLevel(value: number, max: number): GradeLevel {
  const ratio = value / max;
  if (ratio < 0.5) return 'low';
  if (ratio < 0.75) return 'mid';
  return 'high';
}
