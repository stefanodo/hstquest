import { makeAutoObservable } from "mobx";

export type ToastKind = "ok" | "err" | "info";

export interface ToastItem {
  id: number;
  kind: ToastKind;
  message: string;
}

/*
 * ToastStore — notificaciones flotantes.
 *
 * Antes los toasts vivían en useState dentro del ToastProvider y se
 * empujaban por contexto. Ahora son una store MobX: cualquier capa
 * (stores incluidas, vía callbacks) puede notificar con `toast.push`
 * y el componente Toasts solo observa y pinta con Radix Toast.
 */
export class ToastStore {
  items: ToastItem[] = [];
  private nextId = 1;

  constructor() {
    makeAutoObservable(this);
  }

  push(kind: ToastKind, message: string): number {
    const id = this.nextId++;
    this.items = [...this.items.slice(-3), { id, kind, message }];
    return id;
  }

  dismiss(id: number): void {
    this.items = this.items.filter((t) => t.id !== id);
  }

  clear(): void {
    this.items = [];
  }
}
