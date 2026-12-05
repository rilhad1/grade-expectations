export interface PromotedGroupName {
  name: string;
  course: number;
}

/** Випускний курс коледжу: групи цього курсу на наступний рік не переводяться (рішення 2026-12-05). */
export const LAST_COURSE = 4;

/**
 * Назва групи наступного курсу: «ПДт-11» → «ПДт-21» (перша цифра — курс, далі номер групи).
 * Повертає null, якщо назва не відповідає шаблону або група вже на випускному курсі (`LAST_COURSE`).
 */
export function promoteGroupName(name: string): PromotedGroupName | null {
  const match = /^(.*?)(\d)(\d+)$/.exec(name.trim());
  if (!match) return null;
  const [, prefix = '', courseDigit = '', number = ''] = match;
  const course = Number(courseDigit) + 1;
  if (course > LAST_COURSE) return null;
  return { name: `${prefix}${course}${number}`, course };
}
