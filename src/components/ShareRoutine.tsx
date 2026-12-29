import { useState } from "react";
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
