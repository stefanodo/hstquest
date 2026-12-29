import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { useTranslation } from "react-i18next";
import "../i18n";
import { api, ApiClientError } from "../services/api";
import { useToast } from "./Toasts";

/**
 * Compartir mi rutina con otra cuenta (v1.9.0): crea el enlace
 * (estructura y orden, sin pesos), lo ofrece al menú nativo de
 * compartir del móvil o lo copia, y permite revocarlo.
 */
export function ShareRoutineCard() {
  const { t } = useTranslation("app");
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [link, setLink] = useState<string | null>(null);
  const [code, setCode] = useState<string | null>(null);
  const [qr, setQr] = useState<string | null>(null);

  // QR bonito además del enlace: se genera en el cliente, sin
  // enviar el enlace a ningún servicio externo.
  useEffect(() => {
    if (!link) { setQr(null); return; }
    QRCode.toDataURL(link, { width: 440, margin: 1, color: { dark: "#1a1005", light: "#ffffff" } })
      .then(setQr)
      .catch(() => setQr(null));
  }, [link]);

  const create = async () => {
    setBusy(true);
    try {
      const { share } = await api.createRoutineShare();
      const url = `${window.location.origin}/rutina/${share.code}`;
      setLink(url);
      setCode(share.code);
      toast("ok", t("mision.shareReady"));
      if (navigator.share) {
        await navigator
          .share({ title: t("mision.shareTitle"), text: t("mision.shareText"), url })
          .catch(() => undefined);
      }
    } catch (e) {
      toast("err", e instanceof ApiClientError ? e.message : t("mision.shareError"));
    } finally {
      setBusy(false);
    }
  };

  const copy = async () => {
    if (!link) return;
    try {
      await navigator.clipboard.writeText(link);
      toast("ok", t("mision.shareCopied"));
    } catch {
      toast("err", link);
    }
  };

  const revoke = async () => {
    if (!code) return;
    setBusy(true);
    try {
      await api.deleteRoutineShare(code);
      setLink(null);
      setCode(null);
      toast("ok", t("mision.shareRevoked"));
    } catch (e) {
      toast("err", e instanceof ApiClientError ? e.message : t("mision.shareError"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="glass card">
      <h3>{t("mision.shareRoutine")}</h3>
      <p className="small">{t("mision.shareRoutineHelp")}</p>
      {!link ? (
        <button type="button" className="btn ghost" disabled={busy} onClick={() => void create()}>
          {busy ? t("mision.shareCreating") : t("mision.shareRoutine")}
        </button>
      ) : (
        <div className="stack">
          {qr && (
            <figure style={{ margin: 0, textAlign: "center" }}>
              <div style={{
                display: "inline-block", padding: 14, borderRadius: 24,
                background: "linear-gradient(145deg,#ffb020,#ff6a00)",
                boxShadow: "0 18px 40px rgba(255,106,0,.35)",
              }}>
                <img src={qr} alt={t("mision.shareQr")} width={220} height={220}
                  style={{ display: "block", borderRadius: 14, background: "#fff" }} />
              </div>
              <figcaption className="small" style={{ marginTop: 8 }}>{t("mision.shareQr")}</figcaption>
            </figure>
          )}
          <input type="text" readOnly value={link} aria-label={t("mision.shareRoutine")} />
          <button type="button" className="btn" onClick={() => void copy()}>
            {t("mision.shareCopy")}
          </button>
          <button type="button" className="btn ghost" disabled={busy} onClick={() => void revoke()}>
            {t("mision.shareRevoke")}
          </button>
        </div>
      )}
    </section>
  );
}
