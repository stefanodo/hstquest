// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { useDebouncedCallback } from "../src/hooks/useDebouncedCallback.js";
import { useLocalStorage } from "../src/hooks/useLocalStorage.js";
import { useIsMobile, useMediaQuery } from "../src/hooks/useMediaQuery.js";
import { useOnlineStatus } from "../src/hooks/useOnlineStatus.js";

/*
 * Tests de los hooks propios (regla del proyecto: todo cambio crea
 * sus tests), con renderHook de Testing Library.
 */

beforeEach(() => {
  window.localStorage.clear();
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("useLocalStorage", () => {
  test("valor inicial, persistencia y lectura al remontar", () => {
    const first = renderHook(() => useLocalStorage<string>("clave", "inicial"));
    expect(first.result.current[0]).toBe("inicial");
    act(() => first.result.current[1]("guardado"));
    expect(first.result.current[0]).toBe("guardado");
    expect(JSON.parse(window.localStorage.getItem("clave")!)).toBe("guardado");
    first.unmount();

    const second = renderHook(() => useLocalStorage<string>("clave", "inicial"));
    expect(second.result.current[0]).toBe("guardado");
  });

  test("acepta función actualizadora y remove vuelve al inicial", () => {
    const { result } = renderHook(() => useLocalStorage<number>("contador", 1));
    act(() => result.current[1]((prev) => prev + 1));
    expect(result.current[0]).toBe(2);
    act(() => result.current[2]());
    expect(result.current[0]).toBe(1);
    expect(window.localStorage.getItem("contador")).toBeNull();
  });

  test("sincroniza entre pestañas con el evento storage", () => {
    const { result } = renderHook(() => useLocalStorage<string>("tema", "auto"));
    act(() => {
      window.localStorage.setItem("tema", JSON.stringify("dark"));
      window.dispatchEvent(new StorageEvent("storage", { key: "tema", newValue: '"dark"' }));
    });
    expect(result.current[0]).toBe("dark");
    act(() => {
      window.dispatchEvent(new StorageEvent("storage", { key: "otra", newValue: '"x"' }));
    });
    expect(result.current[0]).toBe("dark");
    act(() => {
      window.dispatchEvent(new StorageEvent("storage", { key: "tema", newValue: null }));
    });
    expect(result.current[0]).toBe("auto");
  });

  test("valor corrupto en localStorage vuelve al inicial", () => {
    window.localStorage.setItem("roto", "{no-json");
    const { result } = renderHook(() => useLocalStorage<string>("roto", "seguro"));
    expect(result.current[0]).toBe("seguro");
  });
});

describe("useMediaQuery / useIsMobile", () => {
  function mockMatchMedia(matches: boolean) {
    const listeners = new Set<(e: MediaQueryListEvent) => void>();
    const mql = {
      matches,
      media: "",
      addEventListener: (_: string, fn: (e: MediaQueryListEvent) => void) => listeners.add(fn),
      removeEventListener: (_: string, fn: (e: MediaQueryListEvent) => void) => listeners.delete(fn),
    };
    vi.stubGlobal("matchMedia", vi.fn(() => mql));
    return {
      emit(next: boolean) {
        mql.matches = next;
        listeners.forEach((fn) => fn({ matches: next } as MediaQueryListEvent));
      },
    };
  }

  test("refleja la coincidencia inicial y los cambios", () => {
    const media = mockMatchMedia(true);
    const { result } = renderHook(() => useMediaQuery("(max-width: 640px)"));
    expect(result.current).toBe(true);
    act(() => media.emit(false));
    expect(result.current).toBe(false);
  });

  test("useIsMobile usa el breakpoint de 640px por defecto", () => {
    mockMatchMedia(false);
    const { result } = renderHook(() => useIsMobile());
    expect(result.current).toBe(false);
    expect(window.matchMedia).toHaveBeenCalledWith("(max-width: 640px)");
  });
});

describe("useOnlineStatus", () => {
  test("sigue los eventos online/offline del navegador", () => {
    const { result } = renderHook(() => useOnlineStatus());
    expect(result.current).toBe(true);
    act(() => window.dispatchEvent(new Event("offline")));
    expect(result.current).toBe(false);
    act(() => window.dispatchEvent(new Event("online")));
    expect(result.current).toBe(true);
  });
});

describe("useDebouncedCallback", () => {
  test("agrupa llamadas seguidas en una sola con los últimos argumentos", () => {
    vi.useFakeTimers();
    const fn = vi.fn();
    const { result } = renderHook(() => useDebouncedCallback(fn, 300));
    act(() => {
      result.current.run("a");
      result.current.run("b");
      result.current.run("c");
    });
    expect(fn).not.toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(300));
    expect(fn).toHaveBeenCalledTimes(1);
    expect(fn).toHaveBeenCalledWith("c");
  });

  test("cancel descarta la llamada pendiente", () => {
    vi.useFakeTimers();
    const fn = vi.fn();
    const { result } = renderHook(() => useDebouncedCallback(fn, 300));
    act(() => {
      result.current.run();
      result.current.cancel();
      vi.advanceTimersByTime(1000);
    });
    expect(fn).not.toHaveBeenCalled();
  });
});
