// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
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
