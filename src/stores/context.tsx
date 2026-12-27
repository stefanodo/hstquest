import { createContext, useContext, useRef, type ReactNode } from "react";
import { RootStore } from "./RootStore";

/*
 * Contexto React para la RootStore + hook `useStores` tipado.
 * La instancia se crea una vez por app (o por test, inyectable).
 */
const StoresContext = createContext<RootStore | null>(null);

export function StoresProvider({
  store,
  children,
}: {
  store?: RootStore;
  children: ReactNode;
}) {
  const own = useRef<RootStore | null>(null);
  if (!store && !own.current) own.current = new RootStore();
  const root = store ?? own.current!;
  return <StoresContext.Provider value={root}>{children}</StoresContext.Provider>;
}

export function useStores(): RootStore {
  const root = useContext(StoresContext);
  if (!root) throw new Error("useStores debe usarse dentro de <StoresProvider>");
  return root;
}
