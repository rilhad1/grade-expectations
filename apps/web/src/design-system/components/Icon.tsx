import type { IconProps } from '@tabler/icons-react';
import type { ComponentType } from 'react';

import { cx } from '../cx';

const PX = { sm: 16, md: 20, lg: 24 } as const;

export type IconSize = keyof typeof PX;

interface Props {
  /** Іконка з `../icons`. */
  as: ComponentType<IconProps>;
  size?: IconSize;
  className?: string | undefined;
}

/** Декоративна іконка: 16/20/24 px, лінія 1.75, колір від тексту. Для іконки-кнопки додайте aria-label кнопці. */
export function Icon({ as: Glyph, size = 'md', className }: Props) {
  return <Glyph size={PX[size]} stroke={1.75} aria-hidden className={cx('shrink-0', className)} />;
}
