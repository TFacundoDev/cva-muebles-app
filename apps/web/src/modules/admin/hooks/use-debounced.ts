import { useEffect, useState } from 'react';

/**
 * Follows a value once it stops changing.
 *
 * @param value - Value that may change on every keystroke.
 * @param delay - Quiet time in milliseconds.
 * @returns Last settled value.
 */
export function useDebounced<T>(value: T, delay = 800): T {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return settled;
}
