/*
 * Arnés de sesión para tests de API: firma la cookie de sesión con el
 * mismo código del servidor (setSessionCookie), sin pasar por un login
 * real. Sustituye al antiguo login demo, retirado: los tests prueban
 * rutas securizadas, no el proveedor de identidad.
 */
import { setSessionCookie } from "../server/auth.ts";
import type { UserDto } from "../server/dtos.ts";

export function testUser(name = "Tester"): UserDto {
  const slug = name
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return {
    id: `google:test-${slug}`,
    name,
    email: `${slug}@example.com`,
    picture: null,
    avatarUrl: null,
    provider: "google",
  };
}

export function sessionCookie(user: UserDto): string {
  let header = "";
  const res = {
    setHeader: (_name: string, value: string) => {
      header = value;
    },
  };
  setSessionCookie(res as never, user);
  return header.split(";")[0];
}

export function sessionCookieFor(name = "Tester"): string {
  return sessionCookie(testUser(name));
}
