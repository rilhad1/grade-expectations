import { useEffect, useState } from 'react';

const QUERY = '(min-width: 1280px)';

/** Чи широкий екран (≥ 1280 px): від цього залежить автоматичний стан бічного меню. */
export function useIsWide(): boolean {
  const [wide, setWide] = useState(
    () => typeof matchMedia === 'function' && matchMedia(QUERY).matches,
  );
  useEffect(() => {
    if (typeof matchMedia !== 'function') return;
    const query = matchMedia(QUERY);
    const onChange = () => {
      setWide(query.matches);
    };
    query.addEventListener('change', onChange);
    return () => {
      query.removeEventListener('change', onChange);
    };
  }, []);
  return wide;
}
