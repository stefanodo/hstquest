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
  }): Promise<EmailConfirmationResult>;
}

type Env = Record<string, string | undefined>;

/** ¿Hay proveedor de correo configurado en el entorno? */
export function emailConfirmationConfigured(env: Env = process.env): boolean {
  return Boolean(env.RESEND_API_KEY && env.EMAIL_FROM);
}

const copy = {
  es: {
    subject: "Tu cuenta de HST Quest ha sido eliminada",
    text: (name: string) =>
      `Hola ${name}:\n\n` +
      "Como pediste, tu cuenta de HST Quest y todos tus datos han sido " +
      "eliminados del servidor: tu usuario, tu ciclo y progreso, tu foto " +
      "del héroe y tus fotos de progreso. No queda nada que recuperar.\n\n" +
      "Gracias por entrenar con HST Quest. Si algún día quieres volver, " +
      "entra en https://hstquest.com y empezarás de cero.\n\n" +
      "— HST Quest · support@hstquest.com",
  },
  en: {
    subject: "Your HST Quest account has been deleted",
    text: (name: string) =>
      `Hi ${name}:\n\n` +
      "As you requested, your HST Quest account and all your data have " +
      "been deleted from the server: your user, your cycle and progress, " +
      "your hero photo and your progress photos. There is nothing left " +
      "to recover.\n\n" +
      "Thanks for training with HST Quest. If you ever want to come back, " +
      "go to https://hstquest.com and you'll start from zero.\n\n" +
      "— HST Quest · support@hstquest.com",
  },
} as const;

export function createDeletionEmailSender(
  env: Env = process.env,
  fetchFn: typeof fetch = fetch
): DeletionEmailSender {
  return {
    async sendDeletionConfirmation({ to, name, language }) {
      if (!to) return "no_email";
      if (!emailConfirmationConfigured(env)) return "not_configured";
      const { subject, text } = copy[language];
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
            text: text(name),
          }),
        });
        return res.ok ? "sent" : "failed";
      } catch {
        return "failed";
      }
    },
  };
}
