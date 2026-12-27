import * as Toast from "@radix-ui/react-toast";
import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from "react";

export type ToastKind = "ok" | "err" | "info";
interface ToastItem {
  id: number;
  kind: ToastKind;
  message: string;
}

const ToastContext = createContext<(kind: ToastKind, message: string) => void>(() => {});

export function useToast() {
  return useContext(ToastContext);
}

/**
 * Notificaciones flotantes con primitivas accesibles de Radix Toast,
 * vestidas con el Liquid Glass de la app.
 */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const nextId = useRef(1);

  const push = useCallback((kind: ToastKind, message: string) => {
    const id = nextId.current++;
    setToasts((t) => [...t.slice(-3), { id, kind, message }]);
  }, []);

  return (
    <ToastContext.Provider value={push}>
      <Toast.Provider swipeDirection="down">
        {children}
        {toasts.map((t) => (
          <Toast.Root
            key={t.id}
            className={`toast ${t.kind}`}
            duration={t.kind === "err" ? 6000 : 3800}
            onOpenChange={(open) => {
              if (!open) setToasts((x) => x.filter((y) => y.id !== t.id));
            }}
          >
            <span className="dot" />
            <Toast.Description>{t.message}</Toast.Description>
            <Toast.Close aria-label="Cerrar aviso">✕</Toast.Close>
          </Toast.Root>
        ))}
        <Toast.Viewport className="toasts" />
      </Toast.Provider>
    </ToastContext.Provider>
  );
}
