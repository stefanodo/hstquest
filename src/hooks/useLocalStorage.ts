import { useCallback, useEffect, useRef, useState } from "react";

/*
 * useLocalStorage tipado: estado React persistido en localStorage.
 *
 * - Serializa con JSON y tolera valores corruptos (vuelve al inicial).
 * - Sincroniza entre pestañas con el evento `storage` del navegador.
 * - `setValue` acepta valor o función, como useState.
 *
 * Se usa para preferencias locales del dispositivo (tema antes de tener
 * cuenta, última pestaña, gráfico del widget); el progreso de la quest
 * vive en el servidor, nunca aquí.
 */
export function useLocalStorage<T>(
  key: string,
  initialValue: T
): [T, (value: T | ((prev: T) => T)) => void, () => void] {
  const initialRef = useRef(initialValue);

  const read = useCallback((): T => {
    try {
      const raw = window.localStorage.getItem(key);
      return raw === null ? initialRef.current : (JSON.parse(raw) as T);
    } catch {
      return initialRef.current;
    }
  }, [key]);

  const [value, setValueState] = useState<T>(read);

  const setValue = useCallback(
    (next: T | ((prev: T) => T)) => {
      setValueState((prev) => {
        const resolved = typeof next === "function" ? (next as (p: T) => T)(prev) : next;
        try {
          window.localStorage.setItem(key, JSON.stringify(resolved));
        } catch {
          /* almacenamiento lleno o bloqueado: el estado en memoria sigue */
        }
        return resolved;
      });
    },
    [key]
  );

  const remove = useCallback(() => {
    try {
      window.localStorage.removeItem(key);
    } catch {
      /* sin almacenamiento disponible */
    }
    setValueState(initialRef.current);
  }, [key]);

  /* Sincronización entre pestañas del mismo origen. */
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key !== key) return;
      if (e.newValue === null) {
        setValueState(initialRef.current);
        return;
      }
      try {
        setValueState(JSON.parse(e.newValue) as T);
      } catch {
        /* valor corrupto de otra pestaña: se ignora */
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [key]);

  return [value, setValue, remove];
}
