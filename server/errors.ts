import type { NextFunction, Request, Response } from "express";
import { ZodError } from "zod";

/** Error de API con código estable; el cliente lo muestra como toast. */
export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string
  ) {
    super(message);
  }
}

export const unauthorized = () => new ApiError(401, "UNAUTHORIZED", "Inicia sesión para continuar");
export const forbidden = (msg = "No tienes permiso para esto") => new ApiError(403, "FORBIDDEN", msg);
export const notFound = (msg = "Recurso no encontrado") => new ApiError(404, "NOT_FOUND", msg);

/** Formato uniforme de error: { error: { code, message } } */
export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction): void {
  if (err instanceof ZodError) {
    const first = err.issues[0];
    const path = first?.path.join(".");
    res.status(400).json({
      error: {
        code: "VALIDATION_ERROR",
        message: path ? `${path}: ${first.message}` : "Datos no válidos",
      },
    });
    return;
  }
  if (err instanceof ApiError) {
    res.status(err.status).json({ error: { code: err.code, message: err.message } });
    return;
  }
  console.error(err);
  res.status(500).json({ error: { code: "INTERNAL_ERROR", message: "Error interno del servidor" } });
}
