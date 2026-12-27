import { useCallback, useEffect, useRef } from "react";

/*
 * useDebouncedCallback: agrupa llamadas seguidas en una sola tras una
 * pausa. La QuestStore lo usa para sincronizar el estado con el
 * servidor (PUT /api/state) sin una petición por cada serie marcada.
 * Expone `cancel` para descartar la llamada pendiente (p. ej. logout).
 */
export function useDebouncedCallback<A extends unknown[]>(
  fn: (...args: A) => void,
  delay: number
): { run: (...args: A) => void; cancel: () => void } {
  const fnRef = useRef(fn);
  fnRef.current = fn;
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const cancel = useCallback(() => {
    if (timer.current) {
      clearTimeout(timer.current);
      timer.current = null;
    }
  }, []);

  const run = useCallback(
    (...args: A) => {
      cancel();
      timer.current = setTimeout(() => {
        timer.current = null;
        fnRef.current(...args);
      }, delay);
    },
    [cancel, delay]
  );

  useEffect(() => cancel, [cancel]);

  return { run, cancel };
}
