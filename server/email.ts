/*
 * Confirmación por correo tras la supresión de la cuenta.
 *
 * Preparado sin proveedor contratado: si el entorno define
 * RESEND_API_KEY y EMAIL_FROM, se envía con la API de Resend;
 * si no, no se envía nada y el borrado sigue adelante igual
 * (la supresión nunca depende del correo). Activarlo es solo
 * crear la cuenta del proveedor, verificar el dominio y poner
 * las dos variables en Vercel; ningún dato del usuario se
 * guarda para esto: el correo se usa en el momento y se olvida.
 */

export type EmailConfirmationResult = "sent" | "not_configured" | "no_email" | "failed";

export interface DeletionEmailSender {
  sendDeletionConfirmation(input: {
    to: string;
    name: string;
    language: "es" | "en";
    /* Origen que sirve la API (p. ej. el Preview de develop): la
       medalla del correo se pide a ese mismo origen, porque en
       producción /api/medal puede no existir aún. Sin origen, el
       dominio oficial. */
    origin?: string;
  }): Promise<EmailConfirmationResult>;
}

type Env = Record<string, string | undefined>;

/** ¿Hay proveedor de correo configurado en el entorno? */
export function emailConfirmationConfigured(env: Env = process.env): boolean {
  return Boolean(env.RESEND_API_KEY && env.EMAIL_FROM);
}

const escapeHtml = (value: string) =>
  value.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

const copy = {
  es: {
    subject: "Justificante de baja — tu cuenta de HST Quest ha sido eliminada",
    text: (name: string, date: string) =>
      `Hola ${name}:\n\n` +
      "Este correo es tu justificante de baja de HST Quest.\n\n" +
      `A petición tuya, el ${date} eliminamos tu cuenta y todos tus ` +
      "datos de nuestra base de datos: tu usuario, tu ciclo y tu " +
      "progreso, tu foto del héroe y tus fotos de progreso. Tu sesión " +
      "quedó cerrada y ya no consta ningún dato tuyo en nuestros " +
      "sistemas en vivo; las copias de seguridad automáticas se purgan " +
      "en un plazo máximo de 14 días. No queda nada que recuperar.\n\n" +
      "Gracias por cada serie que entrenaste con nosotros. Y que conste: " +
      "la puerta queda abierta de par en par. Cuando te apetezca volver " +
      "a por un nuevo ciclo —mañana, el mes que viene o cuando el cuerpo " +
      "te lo pida— entra en https://hstquest.com y empezamos de cero, " +
      "con las mismas ganas del primer día: tus kilos calculados y la " +
      "libreta jubilada. Aquí estaremos.\n\n" +
      "Hasta pronto.\n\n" +
      "— HST Quest · support@hstquest.com",
    medalAlt: "Medalla de participación de HST Quest",
    medalCaption: "Medalla de participación · Gracias por entrenar con HST Quest",
  },
  en: {
    subject: "Proof of closure — your HST Quest account has been deleted",
    text: (name: string, date: string) =>
      `Hi ${name}:\n\n` +
      "This email is your proof of account closure with HST Quest.\n\n" +
      `At your request, on ${date} we deleted your account and all your ` +
      "data from our database: your user, your cycle and progress, your " +
      "hero photo and your progress photos. Your session was closed and " +
      "none of your data remains in our live systems; automatic backups " +
      "are purged within 14 days at most. There is nothing left to " +
      "recover.\n\n" +
      "Thank you for every set you trained with us. And for the record: " +
      "the door stays wide open. Whenever you feel like coming back for " +
      "a new cycle — tomorrow, next month, or whenever your body asks " +
      "for it — head to https://hstquest.com and we will start from " +
      "zero, with the same energy as day one: your weights calculated " +
      "and the notebook retired. We will be here.\n\n" +
      "See you soon.\n\n" +
      "— HST Quest · support@hstquest.com",
    medalAlt: "HST Quest participation medal",
    medalCaption: "Participation medal · Thank you for training with HST Quest",
  },
} as const;

/* HTML del justificante: la medalla de participación presidiendo,
   el texto del justificante y la invitación a regresar. */
function deletionHtml(language: "es" | "en", name: string, date: string, origin: string): string {
  const { text, medalAlt, medalCaption } = copy[language];
  const paragraphs = text(name, date)
    .split("\n\n")
    .map((p) => `<p style="margin:0 0 16px;line-height:1.6">${escapeHtml(p).replace(/\n/g, "<br>")}</p>`)
    .join("");
  return (
    `<div style="font-family:-apple-system,Segoe UI,Roboto,sans-serif;max-width:560px;margin:0 auto;padding:32px 24px;color:#161a2e">` +
    `<div style="text-align:center;margin:0 0 24px">` +
    `<img src="https://hstquest.com/api/medal" alt="${medalAlt}" width="220" style="width:220px;max-width:70%;height:auto">` +
    `<p style="margin:10px 0 0;font-size:13px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#9a4a00">${medalCaption}</p></div>` +
    paragraphs +
    `</div>`
  );
}

export function createDeletionEmailSender(
  env: Env = process.env,
  fetchFn: typeof fetch = fetch
): DeletionEmailSender {
  return {
    async sendDeletionConfirmation({ to, name, language, origin }) {
      if (!to) return "no_email";
      if (!emailConfirmationConfigured(env)) {
        /* Sin rastro en logs esto es indiagnosticable: un despliegue
           anterior a crear las variables en Vercel no las ve hasta
           redeployar, y el borrado vale igual sin correo. */
        console.warn(
          "emailConfirmation: not_configured (faltan RESEND_API_KEY/EMAIL_FROM en este despliegue)"
        );
        return "not_configured";
      }
      const medalOrigin =
        origin && /^https:\/\/[a-z0-9.-]+$/i.test(origin) ? origin : "https://hstquest.com";
      const { subject, text } = copy[language];
      const date = new Intl.DateTimeFormat(language === "en" ? "en-GB" : "es-ES", { dateStyle: "long" }).format(new Date());
      try {
        const res = await fetchFn("https://api.resend.com/emails", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${env.RESEND_API_KEY}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            from: env.EMAIL_FROM,
            to: [to],
            subject,
            text: text(name, date),
            html: deletionHtml(language, name, date, medalOrigin),
          }),
        });
        if (res.ok) return "sent";
        /* El motivo (dominio sin verificar, clave rechazada…) queda
           en los logs del servidor, sin datos del usuario ni clave. */
        const detail = await res.text().catch(() => "");
        console.error(
          `emailConfirmation: Resend respondió ${res.status} ${detail.slice(0, 200)}`
        );
        return "failed";
      } catch (error) {
        console.error(
          `emailConfirmation: fallo de red al enviar (${error instanceof Error ? error.message : "desconocido"})`
        );
        return "failed";
      }
    },
  };
}
