/**
 * Simple debounce utility — avoids thrashing LinkedIn's feed during scroll.
 * Prefer this over continuous MutationObserver callbacks.
 */

/**
 * Returns a debounced wrapper that delays invoking `fn` until `waitMs`
 * have elapsed since the last call.
 *
 * @param fn - Function to debounce
 * @param waitMs - Delay in milliseconds
 * @returns Debounced function with the same parameters as `fn`
 */
export function debounce<TArgs extends unknown[]>(
  fn: (...args: TArgs) => void,
  waitMs: number,
): (...args: TArgs) => void {
  let timerId: ReturnType<typeof setTimeout> | undefined;

  return (...args: TArgs): void => {
    if (timerId !== undefined) {
      clearTimeout(timerId);
    }
    timerId = setTimeout(() => {
      timerId = undefined;
      fn(...args);
    }, waitMs);
  };
}
