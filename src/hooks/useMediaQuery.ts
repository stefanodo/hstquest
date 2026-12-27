import { useEffect, useState } from "react";

/*
 * useMediaQuery: true mientras la media query coincide.
 * Lo usa el widget «Actividad» para saber si la pantalla es estrecha
 * (móvil) y la barra de navegación para su variante compacta.
 */
export function useMediaQuery(query: string): boolean {
  const [matches, setMatches] = useState<boolean>(() =>
    typeof window !== "undefined" && typeof window.matchMedia === "function"
      ? window.matchMedia(query).matches
      : false
  );

  useEffect(() => {
    if (typeof window.matchMedia !== "function") return;
    const mql = window.matchMedia(query);
    setMatches(mql.matches);
    const onChange = (e: MediaQueryListEvent) => setMatches(e.matches);
    mql.addEventListener("change", onChange);
    return () => mql.removeEventListener("change", onChange);
  }, [query]);

  return matches;
}

/** Atajo semántico: pantalla estrecha tipo móvil. */
export function useIsMobile(maxWidth = 640): boolean {
  return useMediaQuery(`(max-width: ${maxWidth}px)`);
}
