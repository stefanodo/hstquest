/*
 * Tests del paywall freemium simulado (HST Quest Plus): el método
 * gratis para siempre, el corte tras el primer ciclo, la simulación
 * apagada por defecto y su espejo iOS.
 */
import { test } from "vitest";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  FREE_FOREVER,
  PLUS_FEATURES,
  PLUS_MEDAL_FRAMES,
  PLUS_MONTHLY_EUR,
  PLUS_THEMES,
  PLUS_TRIAL_DAYS,
  PLUS_YEARLY_EUR,
  buildCycleReportPdf,
  coachEditedExercises,
  coachProposal,
  cycleReportLines,
  effectiveMedalFrame,
  effectivePlusTheme,
  googleCalendarRegenUrl,
  googleCalendarSessionUrl,
  hasPlusHistory,
  isPlusMember,
  normalizeReminderTime,
  normalizeReminders,
  plusAccess,
} from "../src/lib/freemium";

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

test("Plus guarda la historia, nunca el método: nueve funciones y precio propuesto", () => {
  assert.deepEqual(
    PLUS_FEATURES.map((f) => f.id),
    ["archive", "planner", "photo-lab", "stats", "themes", "report", "widget", "coach", "reminders"]
  );
  assert.equal(PLUS_MONTHLY_EUR, 5.99);
  assert.equal(PLUS_YEARLY_EUR, 39.99);
  assert.equal(PLUS_TRIAL_DAYS, 14);
  assert.match(FREE_FOREVER, /gratis para siempre/);
  assert.match(FREE_FOREVER, /Apple Health/);
  assert.match(FREE_FOREVER, /doce medallas/);
});

test("la historia llega al terminar el primer ciclo, no antes", () => {
  // Ciclo 1 en curso: aún no hay corte.
  assert.equal(
    hasPlusHistory({ cycle: 1, completed: 17, totalSessions: 18, phase: "training" }),
    false
  );
  // Ciclo 1 completo en regeneración: el corte duele aquí.
  assert.equal(
    hasPlusHistory({ cycle: 1, completed: 18, totalSessions: 18, phase: "regen" }),
    true
  );
  // Ciclo 2 empezado: historia seguro, aunque no haya sesiones aún.
  assert.equal(
    hasPlusHistory({ cycle: 2, completed: 0, totalSessions: 18, phase: "training" }),
    true
  );
});

test("simulación apagada es la app de hoy; encendida corta y Plus desbloquea", () => {
  assert.equal(plusAccess("off", true), "hidden");
  assert.equal(plusAccess("off", false), "hidden");
  assert.equal(plusAccess("free", true), "locked");
  assert.equal(plusAccess("free", false), "unlocked");
  assert.equal(plusAccess("plus", true), "unlocked");
  assert.equal(plusAccess("plus", false), "unlocked");
  // Distintivo Plus junto a la foto: solo quien es Plus lo lleva.
  assert.equal(isPlusMember("plus"), true);
  assert.equal(isPlusMember("free"), false);
  assert.equal(isPlusMember("off"), false);
});

test("web: interruptor en Ajustes apagado por defecto y paywall en Héroe", () => {
  const ui = read("src/stores/UiStore.ts");
  assert.match(ui, /freemiumMode: FreemiumMode = readPref<FreemiumMode>\(FREEMIUM_KEY, FREEMIUM_MODES, "off"\)/);
  const paywall = read("src/components/PlusPaywall.tsx");
  assert.match(paywall, /Encender la simulación freemium/);
  assert.match(paywall, /Simular Plus \(sin cobro\)/);
  assert.match(paywall, /Tu historia/);
  assert.match(read("src/pages/AjustesPage.tsx"), /<PlusSettingsCard \/>/);
  assert.match(read("src/pages/HeroePage.tsx"), /<PlusHistorySection \/>/);
  // Distintivo en la foto compartida: Ajustes, Mapa y Héroe lo heredan.
  const avatar = read("src/components/HeroAvatar.tsx");
  assert.match(avatar, /isPlusMember\(ui\.freemiumMode\)/);
  assert.match(avatar, /className="plus-badge"/);
  assert.match(read("src/styles.css"), /\.plus-badge\{/);
});

test("iOS espejo: misma lógica, UserDefaults apagado por defecto y mismas pantallas", () => {
  const logic = read("ios/HSTQuest/Models/HSTLogic.swift");
  assert.match(logic, /plusMonthlyEur = 5\.99/);
  assert.match(logic, /plusYearlyEur = 39\.99/);
  assert.match(logic, /func hasPlusHistory/);
  assert.match(logic, /func plusAccess/);
  const app = read("ios/HSTQuest/AppState.swift");
  assert.match(app, /freemium-simulation/);
  assert.match(app, /\? \(storedMode \?\? "off"\) : "off"/);
  const views = read("ios/HSTQuest/Views/PlusViews.swift");
  assert.match(views, /Encender la simulación freemium/);
  assert.match(views, /Simular Plus \(sin cobro\)/);
  assert.match(read("ios/HSTQuest/Views/AjustesView.swift"), /PlusSettingsCard\(\)/);
  assert.match(read("ios/HSTQuest/Views/HeroeView.swift"), /PlusHistorySection\(\)/);
  const swiftTests = read("ios/HSTQuestTests/HSTLogicTests.swift");
  assert.match(swiftTests, /freemiumSimuladoCortaTrasElPrimerCiclo/);
  // Distintivo iOS espejo: AvatarView lo pinta y las tres pantallas
  // con foto lo activan solo en modo Plus.
  assert.match(logic, /func isPlusMember/);
  assert.match(read("ios/HSTQuest/Views/Glass.swift"), /showsPlusBadge/);
  for (const view of ["AjustesView", "MapaView", "HeroeView"]) {
    assert.match(
      read(`ios/HSTQuest/Views/${view}.swift`),
      /showsPlusBadge: HSTLogic\.isPlusMember\(mode: app\.freemiumMode\)/
    );
  }
  assert.match(swiftTests, /isPlusMember\(mode: "plus"\)/);
});

test("temas y marcos Plus: solo cosmética y solo con Plus activo", () => {
  assert.deepEqual(PLUS_THEMES.map((t) => t.id), ["amanecer", "oceano", "violeta", "dorado"]);
  assert.deepEqual(PLUS_MEDAL_FRAMES.map((f) => f.id), ["clasico", "dorado", "neon"]);
  // Con Plus se pinta lo elegido; gratuito o apagado, lo de siempre.
  assert.equal(effectivePlusTheme("plus", "oceano"), "oceano");
  assert.equal(effectivePlusTheme("free", "oceano"), "amanecer");
  assert.equal(effectivePlusTheme("off", "dorado"), "amanecer");
  assert.equal(effectiveMedalFrame("plus", "neon"), "neon");
  assert.equal(effectiveMedalFrame("free", "dorado"), "clasico");
  assert.equal(effectiveMedalFrame("off", "neon"), "clasico");
  // Cableado web: UiStore aplica el tema y lo retira sin Plus, la
  // rejilla de medallas lleva el marco y Ajustes ofrece elegir.
  const ui = read("src/stores/UiStore.ts");
  assert.match(ui, /effectivePlusTheme\(this\.freemiumMode, this\.plusTheme\)/);
  assert.match(ui, /delete document\.documentElement\.dataset\.plusTheme/);
  assert.match(read("src/styles.css"), /html\[data-plus-theme="oceano"\]/);
  assert.match(read("src/styles.css"), /\.medal-frame-neon \.medal-badge/);
  assert.match(read("src/pages/HeroePage.tsx"), /effectiveMedalFrame\(ui\.freemiumMode, ui\.medalFrame\)/);
  const paywall = read("src/components/PlusPaywall.tsx");
  assert.match(paywall, /Tema Plus/);
  assert.match(paywall, /Marco de medalla Plus/);
});

test("recordatorios inteligentes: iOS local y web en Google Calendar", () => {
  assert.equal(normalizeReminderTime("7:05"), "18:00");
  assert.equal(normalizeReminderTime("07:05"), "07:05");
  assert.equal(normalizeReminderTime("25:99"), "18:00");
  assert.deepEqual(normalizeReminders({ session: true, time: "09:30", regen: "sí" }), {
    session: true,
    time: "09:30",
    regen: false,
  });
  // Web: evento de Google Calendar lunes/miércoles/viernes a tu hora.
  // Lunes 28 dic 2026, 17:00, aviso 18:00: hoy mismo.
  const monday = new Date(2026, 11, 28, 17, 0);
  const sessionUrl = new URL(googleCalendarSessionUrl({ time: "18:00", now: monday }));
  assert.equal(sessionUrl.origin + sessionUrl.pathname, "https://calendar.google.com/calendar/render");
  assert.equal(sessionUrl.searchParams.get("action"), "TEMPLATE");
  assert.equal(sessionUrl.searchParams.get("text"), "Sesión HST Quest");
  assert.equal(sessionUrl.searchParams.get("recur"), "RRULE:FREQ=WEEKLY;BYDAY=MO,WE,FR");
  const start = sessionUrl.searchParams.get("dates")!.split("/")[0];
  assert.equal(new Date(
    `${start.slice(0, 4)}-${start.slice(4, 6)}-${start.slice(6, 8)}T${start.slice(9, 11)}:${start.slice(11, 13)}:${start.slice(13, 15)}Z`
  ).getTime(), new Date(2026, 11, 28, 18, 0).getTime());
  // Pasada la hora del lunes, la próxima es el miércoles.
  const wed = new URL(googleCalendarSessionUrl({ time: "18:00", now: new Date(2026, 11, 28, 19, 0) }));
  const wedStart = wed.searchParams.get("dates")!.split("/")[0];
  assert.equal(new Date(
    `${wedStart.slice(0, 4)}-${wedStart.slice(4, 6)}-${wedStart.slice(6, 8)}T${wedStart.slice(9, 11)}:${wedStart.slice(11, 13)}:${wedStart.slice(13, 15)}Z`
  ).getTime(), new Date(2026, 11, 30, 18, 0).getTime());
  // Fin de regeneración: evento único el día que termina.
  const regenUrl = new URL(
    googleCalendarRegenUrl({ time: "09:00", regenEnd: new Date(2027, 0, 5, 20, 0).toISOString() })!
  );
  assert.equal(regenUrl.searchParams.get("text"), "Fin de la regeneración HST Quest");
  assert.equal(regenUrl.searchParams.get("recur"), null);
  assert.equal(googleCalendarRegenUrl({ time: "09:00", regenEnd: "no-es-fecha" }), null);
  // Cableado web: configurables en Ajustes, evento en Google
  // Calendar y ningún aviso dentro de la app.
  const paywall = read("src/components/PlusPaywall.tsx");
  assert.match(paywall, /Recordatorios inteligentes/);
  assert.match(paywall, /Crear evento en Google Calendar/);
  assert.match(paywall, /googleCalendarSessionUrl/);
  assert.match(paywall, /googleCalendarRegenUrl/);
  assert.doesNotMatch(paywall, /Notification|PlusReminderWatcher/);
  assert.doesNotMatch(read("src/routes/QuestLayout.tsx"), /PlusReminderWatcher/);
});

test("informe de ciclo en PDF: datos reales y PDF válido generado en cliente", () => {
  const lines = cycleReportLines({
    heroName: "Stefano",
    cycle: 2,
    variantLabel: "Completo 15/10/5",
    negatives: true,
    completed: 18,
    totalSessions: 18,
    xp: 2400,
    level: 6,
    streakWeeks: 4,
    tonnageKg: 12345.6,
    phase: "regen",
    exercises: [
      { name: "Press banca", group: "upper", sets: 2, rm15: 60, rm10: 70, rm5: 82.5 },
    ],
    medals: [
      { name: "Primera misión", got: true, earnedAt: "2026-12-21T10:00:00.000Z" },
      { name: "Veterano", got: false, earnedAt: null },
    ],
    weightLogs: [
      { date: "2026-12-01T10:00:00.000Z", kg: 80 },
      { date: "2026-12-28T10:00:00.000Z", kg: 78.5 },
    ],
    photoCount: 6,
    generatedAt: new Date(2026, 11, 28, 12, 0),
  });
  const text = lines.join("\n");
  assert.match(text, /Stefano · Ciclo 2/);
  assert.match(text, /Sesiones completadas: 18 de 18/);
  assert.match(text, /Press banca.*60 \/ 70 \/ 82,5 kg/);
  assert.match(text, /Medallas: 1 de 2/);
  assert.match(text, /Primera misión/);
  assert.doesNotMatch(text, /Veterano/);
  assert.match(text, /de 80 kg a 78,5 kg/);
  const pdf = buildCycleReportPdf(lines);
  const head = Buffer.from(pdf.slice(0, 8)).toString("latin1");
  assert.equal(head, "%PDF-1.4");
  const body = Buffer.from(pdf).toString("latin1");
  assert.match(body, /Informe de ciclo/);
  assert.match(body, /%%EOF$/);
  // Cableado web: botón solo con Plus, compartir o descargar.
  const paywall = read("src/components/PlusPaywall.tsx");
  assert.match(paywall, /Informe de ciclo en PDF/);
  assert.match(paywall, /navigator\.canShare/);
});

test("iOS espejo de los extras Plus: temas, marcos, recordatorios e informe", () => {
  const logic = read("ios/HSTQuest/Models/HSTLogic.swift");
  assert.match(logic, /static let plusThemes/);
  assert.match(logic, /func effectivePlusTheme/);
  assert.match(logic, /func effectiveMedalFrame/);
  assert.match(logic, /func normalizeReminderTime/);
  assert.match(logic, /func cycleReportLines/);
  const app = read("ios/HSTQuest/AppState.swift");
  assert.match(app, /UNUserNotificationCenter/);
  assert.match(app, /func reschedulePlusReminders/);
  assert.match(app, /hst-quest-plus-session-/);
  assert.match(app, /hst-quest-plus-regen/);
  const views = read("ios/HSTQuest/Views/PlusViews.swift");
  assert.match(views, /PlusExtrasSettings/);
  assert.match(views, /Recordatorios inteligentes/);
  assert.match(views, /CycleReportFile: Transferable/);
  assert.match(views, /UIGraphicsPDFRenderer/);
  assert.match(views, /Informe de ciclo en PDF/);
  assert.match(read("ios/HSTQuest/Views/Glass.swift"), /app\.effectivePlusTheme/);
  assert.match(read("ios/HSTQuest/Views/MedalViews.swift"), /app\.effectiveMedalFrame/);
  const swiftTests = read("ios/HSTQuestTests/HSTLogicTests.swift");
  assert.match(swiftTests, /extrasPlusSoloConPlusActivo/);
});

test("modo entrenador: propuesta según el cierre, editable antes de aplicar", () => {
  const exercises = [
    { id: "press", name: "Press banca", group: "upper" as const, sets: 2, rm15: 60, rm10: 70, rm5: 82.5 },
    { id: "sentadilla", name: "Sentadilla", group: "lower" as const, sets: 2, rm15: 80, rm10: 95, rm5: 110 },
    { id: "dominadas", name: "Dominadas", group: "upper" as const, sets: 2, rm15: 0, rm10: 0, rm5: 0 },
  ];
  // Ciclo perfecto: subida clásica +2,5/+5; peso corporal no sube.
  const perfecto = coachProposal({
    exercises, completed: 18, totalSessions: 18, bossesCompleted: 3, totalBosses: 3,
  });
  assert.equal(perfecto.verdict, "perfecto");
  assert.deepEqual(perfecto.lines[0].proposed, { rm15: 62.5, rm10: 72.5, rm5: 85 });
  assert.deepEqual(perfecto.lines[1].proposed, { rm15: 85, rm10: 100, rm5: 115 });
  assert.deepEqual(perfecto.lines[2].proposed, { rm15: 0, rm10: 0, rm5: 0 });
  // Ciclo sólido (16/18): media subida redondeada a discos de 0,5.
  const solido = coachProposal({
    exercises, completed: 16, totalSessions: 18, bossesCompleted: 2, totalBosses: 3,
  });
  assert.equal(solido.verdict, "solido");
  assert.equal(solido.lines[0].delta, 1.5);
  assert.equal(solido.lines[1].delta, 2.5);
  // Ciclo flojo: se repiten los máximos.
  const flojo = coachProposal({
    exercises, completed: 10, totalSessions: 18, bossesCompleted: 1, totalBosses: 3,
  });
  assert.equal(flojo.verdict, "flojo");
  assert.deepEqual(flojo.lines[0].proposed, flojo.lines[0].current);
  // Editable: coma decimal vale; cero o texto en un máximo con carga, no.
  const edited = coachEditedExercises(perfecto, {
    press: { rm15: "61", rm10: "71,5", rm5: "84" },
    sentadilla: { rm15: "85", rm10: "100", rm5: "115" },
    dominadas: { rm15: "0", rm10: "0", rm5: "0" },
  });
  assert.equal(edited?.[0].rm10, 71.5);
  assert.equal(
    coachEditedExercises(perfecto, {
      press: { rm15: "0", rm10: "72.5", rm5: "85" },
      sentadilla: { rm15: "85", rm10: "100", rm5: "115" },
      dominadas: { rm15: "0", rm10: "0", rm5: "0" },
    }),
    null
  );
  // Cableado web: propuesta en regeneración solo con Plus y
  // arranque con ejercicios editados; sin Plus, el clásico.
  const coach = read("src/components/CoachMode.tsx");
  assert.match(coach, /isPlusMember\(ui\.freemiumMode\)/);
  assert.match(coach, /Aplicar propuesta y empezar el ciclo/);
  assert.match(coach, /quest\.startNextCycle\(exercises\)/);
  assert.match(read("src/components/RegenCard.tsx"), /<CoachMode \/>/);
  assert.match(
    read("src/stores/QuestStore.ts"),
    /exercises \?\? nextCycleExercises/
  );
});

test("widget de iPhone Plus: extensión, App Group y snapshot sin red", () => {
  const widget = read("ios/HSTQuestWidget/HSTQuestWidget.swift");
  assert.match(widget, /StaticConfiguration\(kind: "HSTQuestWidget"/);
  assert.match(widget, /group\.com\.stefanodo\.hstquest/);
  assert.match(widget, /snapshot\.plus/);
  assert.match(widget, /cycleFraction/);
  assert.match(widget, /weekFraction/);
  assert.match(widget, /levelFraction/);
  assert.match(widget, /nextLabel/);
  assert.doesNotMatch(widget, /URLSession|https:\/\//);
  const plist = read("ios/HSTQuestWidget/Info.plist");
  assert.match(plist, /com\.apple\.widgetkit-extension/);
  assert.match(
    read("ios/HSTQuestWidget/HSTQuestWidget.entitlements"),
    /group\.com\.stefanodo\.hstquest/
  );
  assert.match(
    read("ios/HSTQuest/HSTQuest.entitlements"),
    /group\.com\.stefanodo\.hstquest/
  );
  const app = read("ios/HSTQuest/AppState.swift");
  assert.match(app, /func refreshWidgetSnapshot\(\)/);
  assert.match(app, /WidgetCenter\.shared\.reloadAllTimelines\(\)/);
  assert.match(app, /isPlusMember\(mode: freemiumMode\)/);
  const pbx = read("ios/HSTQuest.xcodeproj/project.pbxproj");
  assert.match(pbx, /HSTQuestWidget\.appex/);
  assert.match(pbx, /Embed App Extensions/);
  assert.match(pbx, /com\.stefanodo\.hstquest\.widget/);
  // Espejo iOS del entrenador y sus tests Swift.
  const logic = read("ios/HSTQuest/Models/HSTLogic.swift");
  assert.match(logic, /func coachProposal/);
  assert.match(logic, /func coachValue/);
  assert.match(read("ios/HSTQuest/Views/PlusViews.swift"), /CoachModeView/);
  assert.match(read("ios/HSTQuest/Views/MapaView.swift"), /CoachModeView\(quest: quest\)/);
  assert.match(read("ios/HSTQuest/Views/MisionView.swift"), /CoachModeView\(quest: quest\)/);
  assert.match(
    read("ios/HSTQuestTests/HSTLogicTests.swift"),
    /modoEntrenadorProponeSegunElCierre/
  );
});
