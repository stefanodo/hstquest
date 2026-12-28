import * as Toast from "@radix-ui/react-toast";
import { observer } from "mobx-react-lite";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import "../i18n";
import { useStores } from "../stores/context";
import type { ToastKind } from "../stores/ToastStore";

export type { ToastKind };

/** Atajo tipado para notificar desde componentes: `const toast = useToast()`. */
export function useToast(): (kind: ToastKind, message: string) => void {
  const { toast } = useStores();
  return (kind, message) => toast.push(kind, message);
}

/**
 * Notificaciones flotantes con primitivas accesibles de Radix Toast,
 * vestidas con el Liquid Glass de la app. El estado vive en la
 * ToastStore de MobX; este componente solo observa y pinta.
 */
export const ToastProvider = observer(function ToastProvider({ children }: { children: ReactNode }) {
  const { t: tc } = useTranslation("common");
  const { toast } = useStores();
  return (
    <Toast.Provider swipeDirection="down">
      {children}
      {toast.items.map((t) => (
        <Toast.Root
          key={t.id}
          className={`toast ${t.kind}`}
          duration={t.kind === "err" ? 6000 : 3800}
          onOpenChange={(open) => {
            if (!open) toast.dismiss(t.id);
          }}
        >
          <span className="dot" />
          <Toast.Description>{t.message}</Toast.Description>
          <Toast.Close aria-label={tc("toasts.closeNotice")}>✕</Toast.Close>
        </Toast.Root>
      ))}
      <Toast.Viewport className="toasts" />
    </Toast.Provider>
  );
});
