import { memo } from 'react';

/** Сравнение свойств без учёта функций: обработчики ярмарки пересоздаются на каждом рендере,
 *  но работают только через setState и ref, поэтому старые копии ведут себя так же. */
const sameData = (a, b) => {
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  for (const k of keys) {
    if (typeof a[k] === 'function' && typeof b[k] === 'function') continue;
    if (a[k] !== b[k]) return false;
  }
  return true;
};

/** memo, который не перерисовывает компонент из-за новых функций-обработчиков. */
export const memoData = (Component) => memo(Component, sameData);
