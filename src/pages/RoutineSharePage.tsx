import { observer } from "mobx-react-lite";
import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { useTranslation } from "react-i18next";
import "../i18n";
import { useToast } from "../components/Toasts";
import { firstSessionPercent, localDateKey, parseWeightInput } from "../lib/hst";
import type { RoutineShare } from "../lib/types";
import { api, ApiClientError } from "../services/api";
import { useStores } from "../stores/context";

/**
 * Página pública del enlace de rutina (/rutina/:code): quien lo
 * recibe ve la estructura sin entrar; para cargarla inicia sesión
 * (vuelve aquí tras el login) y pone sus propios pesos.
 */
export const RoutineSharePage = observer(function RoutineSharePage() {
  const { t } = useTranslation("app");
  const { code = "" } = useParams();
  const { auth, quest, ui } = useStores();
  const toast = useToast();
  const navigate = useNavigate();
  const [share, setShare] = useState<RoutineShare | null>(null);
  const [failed, setFailed] = useState(false);
  const [weights, setWeights] = useState<{ rm15: string; rm10: string; rm5: string }[]>([]);
  const [heroName, setHeroName] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    api
      .getRoutineShare(code)
      .then(({ share: loaded }) => {
        if (cancelled) return;
        setShare(loaded);
        setWeights(loaded.exercises.map(() => ({ rm15: "", rm10: "", rm5: "" })));
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [code]);

  if (failed) {
    return (
      <div className="fade-in login-wrap">
        <p className="eyebrow">{t("rutinaCompartida.eyebrow")}</p>
        <h1>HST Quest</h1>
        <section className="glass card">
          <p>{t("rutinaCompartida.notFound")}</p>
          <Link className="btn ghost" to="/">
            HST Quest
          </Link>
        </section>
      </div>
    );
  }
  if (!share) {
    return (
      <div className="fade-in login-wrap" style={{ textAlign: "center" }}>
        <p className="eyebrow">{t("rutinaCompartida.eyebrow")}</p>
        <h1>{t("rutinaCompartida.loading")}</h1>
      </div>
    );
  }

  const exercises = [...share.exercises].sort((a, b) => a.order - b.order);
  const setWeight = (i: number, field: "rm15" | "rm10" | "rm5", value: string) =>
    setWeights((prev) =>
      prev.map((w, j) => (j === i ? { ...w, [field]: value.replace(",", ".") } : w))
    );

  const load = async () => {
    setBusy(true);
    try {
      const { state } = await api.importRoutineShare(code, {
        heroName: heroName.trim() || undefined,
        startDate: localDateKey(new Date()),
        weightUnit: ui.weightUnit,
        weights: weights.map((w) => ({
          rm15: parseWeightInput(w.rm15, ui.weightUnit) || 0,
          rm10: parseWeightInput(w.rm10, ui.weightUnit) || 0,
          rm5: parseWeightInput(w.rm5, ui.weightUnit) || 0,
        })),
      });
      quest.apply(state);
      await quest.flush();
      toast("ok", t("rutinaCompartida.loaded", { percent: firstSessionPercent(state.profile.boostPercent) }));
      navigate("/mision", { replace: true });
    } catch (e) {
      toast("err", e instanceof ApiClientError ? e.message : t("rutinaCompartida.loadError"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fade-in">
      <p className="eyebrow">{t("rutinaCompartida.eyebrow")}</p>
      <h1>{t("rutinaCompartida.title", { name: share.sharedBy })}</h1>
      <p>{t("rutinaCompartida.intro")}</p>
      <p className="small">
        {share.variant === "full"
          ? t("rutinaCompartida.variantFull")
          : t("rutinaCompartida.variantShort")}
        {share.negatives ? ` · ${t("rutinaCompartida.negatives")}` : ""} ·{" "}
        {t("rutinaCompartida.decond", { days: share.decond })}
      </p>
      <div className="stack">
        {exercises.map((e, i) => (
          <section key={`${e.order}-${e.name}`} className="glass card" style={{ margin: 0 }}>
            <h3>
              {i + 1}. {e.name}
            </h3>
            <p className="small" style={{ margin: 0 }}>
              {e.group === "upper" ? t("mision.upperBody") : t("mision.lowerBody")} ·{" "}
              {t(e.sets > 1 ? "rutinaCompartida.setsOther" : "rutinaCompartida.setsOne", {
                count: e.sets,
              })}
            </p>
            {auth.user && (
              <div className="row" style={{ marginTop: 12 }}>
                {(
                  [
                    ["rm15", `15RM ${ui.weightUnit}`],
                    ["rm10", `10RM ${ui.weightUnit}`],
                    ["rm5", `5RM ${ui.weightUnit}`],
                  ] as const
                ).map(([field, label]) => (
                  <div key={field}>
                    <label className="f">{label}</label>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={weights[i]?.[field] ?? ""}
                      placeholder="0"
                      aria-label={`${e.name} ${label}`}
                      onChange={(ev) => setWeight(i, field, ev.target.value)}
                    />
                  </div>
                ))}
              </div>
            )}
          </section>
        ))}
      </div>
      <div className="stack" style={{ marginTop: 18 }}>
        {!auth.user ? (
          <>
            <p className="small" style={{ textAlign: "center" }}>
              {t("rutinaCompartida.loginToLoad")}
            </p>
            <Link
              className="btn"
              to="/login"
              state={{ from: `/rutina/${code}`, entrar: true }}
            >
              {t("rutinaCompartida.loginButton")}
            </Link>
          </>
        ) : (
          <>
            {!quest.state && (
              <div>
                <label className="f">{t("rutinaCompartida.heroName")}</label>
                <input
                  type="text"
                  value={heroName}
                  placeholder={auth.user.name}
                  onChange={(ev) => setHeroName(ev.target.value)}
                />
              </div>
            )}
            <p className="small">{t("rutinaCompartida.weightsHelp", { unit: ui.weightUnit })}</p>
            {quest.state && <p className="small">{t("rutinaCompartida.replaceWarning")}</p>}
            <button type="button" className="btn" disabled={busy} onClick={() => void load()}>
              {busy ? t("rutinaCompartida.loadingRoutine") : t("rutinaCompartida.loadRoutine")}
            </button>
          </>
        )}
      </div>
    </div>
  );
});
export default RoutineSharePage;
