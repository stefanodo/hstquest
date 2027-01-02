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
    /* Origen que sirve la API. Ya no se usa para la medalla (va
       incrustada en el correo); se conserva en la firma para no
       romper a quien llama. */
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
/* La medalla viaja incrustada en el propio correo (adjunto inline
   CID de Resend), no como URL: una URL al Preview de develop cae
   tras el SSO de Vercel y Mail la muestra rota, y una URL a
   producción depende de que /api/medal ya esté publicado. */
export const MEDAL_CONTENT_ID = "medalla-participacion";
export const LOGO_CONTENT_ID = "logo-hst-quest";

/* Remitente con nombre: en la bandeja se lee «HST Quest Support»
   y no solo support@hstquest.com. Si EMAIL_FROM ya trae nombre
   («Nombre <correo>»), se respeta tal cual. */
export function senderFrom(emailFrom: string): string {
  return emailFrom.includes("<") ? emailFrom : `HST Quest Support <${emailFrom}>`;
}

/* Responder a: siempre el buzón de soporte, explícito en el envío.
   Sin reply_to, el cliente de correo puede mostrar un «Responder a»
   raro heredado del hilo; con él, responder va a support@hstquest.com.
   Se extrae la dirección pelada de EMAIL_FROM, traiga nombre o no. */
export function replyToAddress(emailFrom: string): string {
  const match = emailFrom.match(/<([^>]+)>/);
  return (match ? match[1] : emailFrom).trim();
}

/* Logo de la app (columnas griegas crema con chevrones ámbar
   juntos de resources/icon.svg, con esquinas redondeadas) como SVG de formas,
   sin texto; se rasteriza a PNG porque el correo no admite SVG. */
function logoSvg(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="192" height="192" viewBox="0 0 1024 1024">
  <rect width="1024" height="1024" rx="224" fill="#0b0e1a"/>
  <g fill="#fff4e0">
    <path d="M216 192 h192 v36 H216 Z"/>
    <path d="M240 228 h144 l-16 44 H256 Z"/>
    <path d="M256 272 h112 v480 H256 Z"/>
    <path d="M256 752 h112 l16 44 H240 Z"/>
    <path d="M216 796 h192 v36 H216 Z"/>
    <path d="M616 192 h192 v36 H616 Z"/>
    <path d="M640 228 h144 l-16 44 H656 Z"/>
    <path d="M656 272 h112 v480 H656 Z"/>
    <path d="M656 752 h112 l16 44 H640 Z"/>
    <path d="M616 796 h192 v36 H616 Z"/>
  </g>
  <g stroke="#0b0e1a" stroke-opacity="0.14" stroke-width="10" stroke-linecap="round">
    <line x1="284" y1="300" x2="284" y2="724"/>
    <line x1="312" y1="300" x2="312" y2="724"/>
    <line x1="340" y1="300" x2="340" y2="724"/>
    <line x1="684" y1="300" x2="684" y2="724"/>
    <line x1="712" y1="300" x2="712" y2="724"/>
    <line x1="740" y1="300" x2="740" y2="724"/>
  </g>
  <polygon points="312,512 512,312 712,512 712,576 512,376 312,576" fill="#ffd23e"/>
  <polygon points="312,576 512,376 712,576 712,640 512,440 312,640" fill="#ff8a00"/>
</svg>`;
}

let embeddedPngs: Promise<{ medal: Buffer; logo: Buffer }> | undefined;
function embeddedPngsOnce(): Promise<{ medal: Buffer; logo: Buffer }> {
  embeddedPngs ??= (async () => {
    const { default: sharp } = await import("sharp");
    const { participationMedalSvg } = await import("./medal-card.js");
    const [medal, logo] = await Promise.all([
      sharp(Buffer.from(participationMedalSvg())).png().toBuffer(),
      sharp(Buffer.from(logoSvg())).png().toBuffer(),
    ]);
    return { medal, logo };
  })();
  return embeddedPngs;
}

function deletionHtml(language: "es" | "en", name: string, date: string, medalSrc: string, logoSrc?: string): string {
  const { text, medalAlt, medalCaption } = copy[language];
  const paragraphs = text(name, date)
    .split("\n\n")
    .map((p) => `<p style="margin:0 0 16px;line-height:1.6">${escapeHtml(p).replace(/\n/g, "<br>")}</p>`)
    .join("");
  return (
    `<div style="font-family:-apple-system,Segoe UI,Roboto,sans-serif;max-width:560px;margin:0 auto;padding:32px 24px;color:#161a2e">` +
    `<div style="text-align:center;margin:0 0 28px">` +
    (logoSrc
      ? `<img src="${logoSrc}" alt="HST Quest" width="56" height="56" style="width:56px;height:56px;border-radius:14px">`
      : "") +
    `<p style="margin:10px 0 0;font-size:15px;font-weight:800;letter-spacing:.22em;color:#161a2e">HST QUEST</p></div>` +
    `<div style="text-align:center;margin:0 0 24px">` +
    `<img src="${medalSrc}" alt="${medalAlt}" width="220" style="width:220px;max-width:70%;height:auto">` +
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
      void origin;
      /* Si la medalla no se pudiera generar, el correo sale igual
         con la URL pública de producción como respaldo. */
      let attachments: unknown[] | undefined;
      let medalSrc = "https://hstquest.com/api/medal";
      let logoSrc: string | undefined;
      try {
        const { medal, logo } = await embeddedPngsOnce();
        medalSrc = `cid:${MEDAL_CONTENT_ID}`;
        logoSrc = `cid:${LOGO_CONTENT_ID}`;
        attachments = [
          {
            filename: "medalla-participacion.png",
            content: medal.toString("base64"),
            content_type: "image/png",
            content_id: MEDAL_CONTENT_ID,
          },
          {
            filename: "logo-hst-quest.png",
            content: logo.toString("base64"),
            content_type: "image/png",
            content_id: LOGO_CONTENT_ID,
          },
        ];
      } catch (error) {
        console.error(
          `emailConfirmation: no se pudo incrustar la medalla (${error instanceof Error ? error.message : "desconocido"})`
        );
      }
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
            from: senderFrom(env.EMAIL_FROM!),
            /* Solo el usuario: sin cc ni bcc. Y responder, a soporte. */
            to: [to],
            reply_to: replyToAddress(env.EMAIL_FROM!),
            subject,
            text: text(name, date),
            html: deletionHtml(language, name, date, medalSrc, logoSrc),
            ...(attachments ? { attachments } : {}),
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
