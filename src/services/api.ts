import { apiUrl, isNativeApp, resolveApiBase, resolveAssetUrl } from "../lib/api-base";
import type { AuthConfig, QuestState, User } from "../lib/types";
import type { components, paths } from "./api-types";

/*
 * Cliente API tipado con los DTOs generados desde OpenAPI
 * (src/services/api-types.ts, regenerable con `npm run generate:api`).
 * Las rutas y cuerpos salen de `paths`; los DTOs, de `components`.
 */

type JsonResponse<P extends keyof paths, M extends keyof paths[P]> = paths[P][M] extends {
  responses: { 200: { content: { "application/json": infer R } } };
}
  ? R
  : never;

type JsonBody<P extends keyof paths, M extends keyof paths[P]> =
  NonNullable<paths[P][M]> extends { requestBody?: { content: { "application/json": infer B } } }
    ? B
    : never;

/** Error de API con el formato uniforme del backend { error: { code, message } }. */
export class ApiClientError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string
  ) {
    super(message);
  }
}

/*
 * En la web la base es "" (mismo origen, como siempre). En la app iOS
 * Capacitor el origen es capacitor://localhost y la API es la de
 * producción en Vercel: petición cross-origin con credenciales, que el
 * backend acepta solo desde los orígenes nativos conocidos (CORS en
 * server/app.ts). El paquete de la app es local; nunca carga la web.
 */
export const API_BASE = resolveApiBase(
  typeof window !== "undefined" ? window.location : { protocol: "https:", hostname: "" },
  import.meta.env.VITE_API_BASE_URL as string | undefined
);
export const IS_NATIVE_APP =
  typeof window !== "undefined" && isNativeApp(window.location);

/** URL lista para <img src> de un asset servido por la API. */
export const apiAssetUrl = (url: string | null): string | null =>
  resolveAssetUrl(url, API_BASE);

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    const isForm = typeof FormData !== "undefined" && init?.body instanceof FormData;
    res = await fetch(apiUrl(path, API_BASE), {
      credentials: API_BASE ? "include" : "same-origin",
      // Con FormData el navegador pone el Content-Type multipart con su
      // boundary; forzarlo a JSON rompería la subida.
      headers: isForm ? undefined : { "Content-Type": "application/json" },
      ...init,
    });
  } catch {
    throw new ApiClientError(0, "NETWORK_ERROR", "Sin conexión con el servidor. Revisa tu red e inténtalo otra vez.");
  }
  const data = (await res.json().catch(() => null)) as
    | (T & Partial<components["schemas"]["Error"]>)
    | null;
  if (!res.ok) {
    throw new ApiClientError(
      res.status,
      data?.error?.code ?? "HTTP_ERROR",
      data?.error?.message ?? `Error ${res.status} del servidor`
    );
  }
  return data as T;
}

const post = <P extends keyof paths>(path: P, body: JsonBody<P, "post">) =>
  request<JsonResponse<P, "post">>(path, { method: "POST", body: JSON.stringify(body) });

export const api = {
  authConfig: (): Promise<AuthConfig> => request("/api/auth/config"),
  me: () => request<JsonResponse<"/api/auth/me", "get">>("/api/auth/me"),
  loginGoogle: (credential: string): Promise<{ user: User }> => post("/api/auth/google", { credential }),
  loginDemo: (name: string): Promise<{ user: User }> => post("/api/auth/demo", { name }),
  logout: () => request<JsonResponse<"/api/auth/logout", "post">>("/api/auth/logout", { method: "POST" }),
  getState: () => request<JsonResponse<"/api/state", "get">>("/api/state"),
  saveState: (state: QuestState) =>
    request<JsonResponse<"/api/state", "put">>("/api/state", {
      method: "PUT",
      body: JSON.stringify(state satisfies JsonBody<"/api/state", "put">),
    }),
  deleteState: () => request<JsonResponse<"/api/state", "delete">>("/api/state", { method: "DELETE" }),
  /** Sube la foto del héroe ya recortada/comprimida en el navegador. */
  uploadAvatar: (blob: Blob) => {
    const form = new FormData();
    form.append("avatar", blob, "avatar.webp");
    return request<JsonResponse<"/api/avatar", "post">>("/api/avatar", { method: "POST", body: form });
  },
  deleteAvatar: () =>
    request<JsonResponse<"/api/avatar", "delete">>("/api/avatar", { method: "DELETE" }),
  /** Fotos de progreso de la cuenta, en orden cronológico. */
  listProgressPhotos: () =>
    request<JsonResponse<"/api/progress-photos", "get">>("/api/progress-photos"),
  /** Sube la foto de progreso de una sesión ya comprimida en el navegador. */
  uploadProgressPhoto: (
    blob: Blob,
    slot: { cycle: number; block: number; session: number }
  ) => {
    const form = new FormData();
    form.append("photo", blob, "progreso.webp");
    form.append("cycle", String(slot.cycle));
    form.append("block", String(slot.block));
    form.append("session", String(slot.session));
    return request<JsonResponse<"/api/progress-photos", "post">>("/api/progress-photos", {
      method: "POST",
      body: form,
    });
  },
  deleteProgressPhoto: (id: string) =>
    request<JsonResponse<"/api/progress-photos/{id}", "delete">>(
      `/api/progress-photos/${encodeURIComponent(id)}`,
      { method: "DELETE" }
    ),
};
