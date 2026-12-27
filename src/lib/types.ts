/*
 * Tipos del frontend generados desde OpenAPI (npm run generate:api).
 * No se escriben DTOs a mano: la fuente de verdad son los DTOs Zod del
 * backend → especificación OpenAPI → src/services/api-types.ts.
 */
import type { components } from "../services/api-types";

export type User = components["schemas"]["User"];
export type Avatar = components["schemas"]["Avatar"];
export type ProgressPhoto = components["schemas"]["ProgressPhoto"];
export type AuthConfig = components["schemas"]["AuthConfig"];
export type QuestState = components["schemas"]["QuestState"];
export type ApiErrorBody = components["schemas"]["Error"];
