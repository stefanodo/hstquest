import SwiftUI
import UIKit
import UniformTypeIdentifiers

/// HST Quest Plus en simulación (sin cobro real), espejo de la web.
/// El método HST completo es gratis para siempre; Plus guarda la
/// historia: archivo multiciclo, planificador, Foto Lab y
/// estadísticas históricas. La simulación vive en este iPhone,
/// apagada por defecto: apagada, la app es la de siempre.

private let plusFeatures: [(name: String, desc: String)] = [
    ("Archivo multiciclo",
     "Tu historia ciclo a ciclo, con comparativa de kilos y sesiones entre ciclos."),
    ("Planificador de sesiones",
     "Las próximas sesiones del ciclo en tu calendario, con sus kilos ya calculados."),
    ("Foto Lab",
     "Fotos de progreso lado a lado, primera contra última, para ver el cambio."),
    ("Estadísticas históricas",
     "Tonelaje, peso y medallas de toda tu trayectoria, no solo del ciclo en curso."),
    ("Temas y marcos de medalla",
     "Temas cosméticos exclusivos y marcos dorado o neón para tus medallas. Solo estética: el método no cambia."),
    ("Informe de ciclo en PDF",
     "Tu ciclo en un PDF para compartir: sesiones, kilos, medallas, peso y máximos reales."),
    ("Widget de iPhone",
     "Tu próxima sesión y los anillos de actividad en la pantalla de inicio, sin abrir la app."),
    ("Modo entrenador",
     "Al cerrar el ciclo propone los kilos del siguiente según cómo lo cerraste, editable antes de aplicar."),
    ("Recordatorios inteligentes",
     "Aviso de la sesión pendiente a tu hora y del fin de la regeneración, configurables en Ajustes."),
]

private let freeForeverText =
    "El método HST completo es gratis para siempre: ciclo 15/10/5, negativas, " +
    "regeneración, kilos calculados, misiones, XP, niveles, las doce medallas, " +
    "Apple Health y las fotos del ciclo en curso. Nadie paga por entrenar."

/// Tarjeta de Ajustes: encender la simulación, simular Plus, apagarla.
struct PlusSettingsCard: View {
    @Environment(AppState.self) private var app

    var body: some View {
        GlassCard {
            VStack(alignment: .leading, spacing: 12) {
                Eyebrow(text: "HST Quest Plus · Simulación")
                Text("Probar el límite freemium")
                    .font(.headline.weight(.bold)).foregroundStyle(Color.hstPrimary)
                Text("Sin cobro real: es una simulación local para probar dónde corta el freemium. Apagada, la app se comporta como siempre. Encendida, ves la experiencia gratuita y el paywall en Héroe, «Tu historia».")
                    .font(.subheadline).foregroundStyle(Color.hstPrimary(0.72))
                Text(freeForeverText)
                    .font(.subheadline).foregroundStyle(Color.hstPrimary(0.72))
                if app.freemiumMode == "off" {
                    Button {
                        app.freemiumMode = "free"
                    } label: {
                        Text("Encender la simulación freemium")
                            .font(.headline.weight(.bold))
                            .frame(maxWidth: .infinity).padding(.vertical, 4)
                    }
                    .buttonStyle(.glassProminent)
                    .tint(.orange)
                    .controlSize(.large)
                } else {
                    Text(app.freemiumMode == "plus"
                        ? "Plus simulado activo: tu historia está desbloqueada, sin pagar nada."
                        : "Estás probando como usuario gratuito: tu historia se corta tras el primer ciclo.")
                        .font(.subheadline).foregroundStyle(Color.hstPrimary(0.72))
                    if app.freemiumMode == "free" {
                        Button {
                            app.freemiumMode = "plus"
                        } label: {
                            Text("Simular Plus (sin cobro)")
                                .font(.headline.weight(.bold))
                                .frame(maxWidth: .infinity).padding(.vertical, 4)
                        }
                        .buttonStyle(.glassProminent)
                        .tint(.orange)
                        .controlSize(.large)
                    }
                    Button {
                        app.freemiumMode = "off"
                    } label: {
                        Text("Apagar la simulación")
                            .font(.headline.weight(.bold))
                            .frame(maxWidth: .infinity).padding(.vertical, 4)
                    }
                    .buttonStyle(.glass)
                    .controlSize(.large)
                    if app.freemiumMode == "plus" {
                        PlusExtrasSettings()
                    } else {
                        Text("Con Plus se desbloquean además temas y marcos de medalla exclusivos, el informe de ciclo en PDF, los recordatorios inteligentes, el widget de iPhone y el modo entrenador.")
                            .font(.footnote).foregroundStyle(Color.hstPrimary(0.58))
                    }
                }
            }
        }
    }
}

/// Extras Plus configurables en Ajustes, solo con Plus activo:
/// tema cosmético, marco de medalla y recordatorios inteligentes
/// como notificaciones locales. Todo local y reversible.
struct PlusExtrasSettings: View {
    @Environment(AppState.self) private var app

    var body: some View {
        VStack(alignment: .leading, spacing: 14) {
            VStack(alignment: .leading, spacing: 8) {
                Eyebrow(text: "Tema Plus")
                choiceRow(
                    options: HSTLogic.plusThemes, selected: app.plusTheme
                ) { app.plusTheme = $0 }
                Text("Solo cosmética: cambia el ambiente. Sin Plus vuelve el Amanecer de siempre.")
                    .font(.footnote).foregroundStyle(Color.hstPrimary(0.58))
            }
            VStack(alignment: .leading, spacing: 8) {
                Eyebrow(text: "Marco de medalla Plus")
                choiceRow(
                    options: HSTLogic.plusMedalFrames, selected: app.medalFrame
                ) { app.medalFrame = $0 }
                Text("Halo dorado o neón alrededor de tus medallas en Héroe.")
                    .font(.footnote).foregroundStyle(Color.hstPrimary(0.58))
            }
            VStack(alignment: .leading, spacing: 10) {
                Eyebrow(text: "Recordatorios inteligentes")
                Toggle("Próxima sesión, lunes, miércoles y viernes", isOn: Binding(
                    get: { app.reminderSession },
                    set: { on in
                        app.reminderSession = on
                        if on { app.reschedulePlusReminders(requestPermission: true) }
                    }
                ))
                .font(.subheadline).foregroundStyle(Color.hstPrimary)
                HStack {
                    Text("Hora del aviso")
                        .font(.subheadline).foregroundStyle(Color.hstPrimary)
                    Spacer()
                    DatePicker(
                        "Hora del aviso",
                        selection: Binding(
                            get: {
                                let parts = HSTLogic.normalizeReminderTime(app.reminderTime)
                                    .split(separator: ":").compactMap { Int($0) }
                                return Calendar.current.date(
                                    bySettingHour: parts.first ?? 18,
                                    minute: parts.count > 1 ? parts[1] : 0,
                                    second: 0, of: Date()) ?? Date()
                            },
                            set: { date in
                                let c = Calendar.current.dateComponents(
                                    [.hour, .minute], from: date)
                                app.reminderTime = String(
                                    format: "%02d:%02d", c.hour ?? 18, c.minute ?? 0)
                            }
                        ),
                        displayedComponents: .hourAndMinute
                    )
                    .labelsHidden()
                }
                Toggle("Fin de la regeneración", isOn: Binding(
                    get: { app.reminderRegen },
                    set: { on in
                        app.reminderRegen = on
                        if on { app.reschedulePlusReminders(requestPermission: true) }
                    }
                ))
                .font(.subheadline).foregroundStyle(Color.hstPrimary)
                Text("Notificaciones locales de este iPhone, también con la app cerrada. Sin Plus se retiran.")
                    .font(.footnote).foregroundStyle(Color.hstPrimary(0.58))
            }
        }
    }

    private func choiceRow(
        options: [(id: String, name: String)], selected: String,
        pick: @escaping (String) -> Void
    ) -> some View {
        HStack(spacing: 8) {
            ForEach(options, id: \.id) { option in
                Button {
                    pick(option.id)
                } label: {
                    Text(option.name)
                        .font(.subheadline.weight(.bold))
                        .padding(.horizontal, 12).padding(.vertical, 8)
                }
                .buttonStyle(.glass)
                .tint(selected == option.id ? .orange : nil)
                .accessibilityAddTraits(selected == option.id ? .isSelected : [])
            }
        }
    }
}

/// Informe de ciclo en PDF para compartir, generado en el iPhone
/// con los datos reales (UIGraphicsPDFRenderer, sin servidor).
struct CycleReportFile: Transferable {
    var lines: [String]
    var cycle: Int

    static var transferRepresentation: some TransferRepresentation {
        FileRepresentation(exportedContentType: .pdf) { report in
            let url = FileManager.default.temporaryDirectory
                .appendingPathComponent("hst-quest-ciclo-\(report.cycle).pdf")
            let bounds = CGRect(x: 0, y: 0, width: 595, height: 842)
            let renderer = UIGraphicsPDFRenderer(bounds: bounds)
            let data = renderer.pdfData { context in
                let font = UIFont.systemFont(ofSize: 13)
                let attrs: [NSAttributedString.Key: Any] = [.font: font]
                var y: CGFloat = 56
                context.beginPage()
                for line in report.lines {
                    if y > bounds.height - 56 {
                        context.beginPage()
                        y = 56
                    }
                    (line as NSString).draw(
                        at: CGPoint(x: 56, y: y), withAttributes: attrs)
                    y += 17
                }
            }
            try data.write(to: url)
            return SentTransferredFile(url)
        }
    }
}

/// Sección «Tu historia» de Héroe: el corte freemium, solo en simulación.
struct PlusHistorySection: View {
    @Environment(AppState.self) private var app

    var body: some View {
        if let quest = app.quest {
            let history = HSTLogic.hasPlusHistory(
                cycle: quest.profile.cycle,
                completed: quest.progress.completed.count,
                totalSessions: app.sessions.count,
                phase: quest.phase
            )
            let access = HSTLogic.plusAccess(mode: app.freemiumMode, history: history)
            if access != "hidden" {
                VStack(alignment: .leading, spacing: 16) {
                    SectionHead(
                        title: "Tu historia",
                        tag: access == "locked" ? "Plus"
                            : app.freemiumMode == "plus" ? "Plus simulado" : "Adelanto"
                    )
                    GlassCard {
                        if access == "locked" {
                            lockedContent
                        } else {
                            unlockedContent(quest: quest)
                        }
                    }
                }
            }
        }
    }

    private var lockedContent: some View {
        VStack(alignment: .leading, spacing: 12) {
            Eyebrow(text: "HST Quest Plus")
            Text("Tu primer ciclo ya es historia. Guárdala.")
                .font(.headline.weight(.bold)).foregroundStyle(Color.hstPrimary)
            Text("Puedes seguir entrenando gratis el ciclo siguiente, con todo el método. Plus guarda lo que ya construiste:")
                .font(.subheadline).foregroundStyle(Color.hstPrimary(0.72))
            featureList
            Text("\(HSTLogic.fmt(HSTLogic.plusMonthlyEur)) €/mes o \(HSTLogic.fmt(HSTLogic.plusYearlyEur)) €/año, con \(HSTLogic.plusTrialDays) días de prueba que cubren el primer bloque.")
                .font(.subheadline).foregroundStyle(Color.hstPrimary(0.72))
            Button {
                app.freemiumMode = "plus"
            } label: {
                Text("Simular Plus (sin cobro)")
                    .font(.headline.weight(.bold))
                    .frame(maxWidth: .infinity).padding(.vertical, 4)
            }
            .buttonStyle(.glassProminent)
            .tint(.orange)
            .controlSize(.large)
            Text("Simulación local: no se cobra nada ni se pide tarjeta. El cobro real llegará con la compra de Apple en iOS y Paddle en web.")
                .font(.footnote).foregroundStyle(Color.hstPrimary(0.58))
        }
    }

    private func unlockedContent(quest: QuestState) -> some View {
        VStack(alignment: .leading, spacing: 12) {
            Text(app.freemiumMode == "plus"
                ? "Plus simulado activo: esto es lo que desbloquea, con tus datos reales."
                : "Adelanto de Plus: el corte llega al terminar tu primer ciclo. Esto es lo que guardará.")
                .font(.subheadline).foregroundStyle(Color.hstPrimary(0.72))
            HStack(spacing: 10) {
                statTile(value: "\(quest.profile.cycle)", label: "Ciclo actual")
                statTile(value: HSTLogic.fmt(quest.stats.tonnageKg), label: "Kg movidos")
                statTile(value: "\(app.photos.count)", label: "Fotos archivo")
            }
            featureList
            if app.freemiumMode == "plus" {
                ShareLink(
                    item: CycleReportFile(
                        lines: HSTLogic.cycleReportLines(
                            quest: quest,
                            completed: quest.progress.completed.count,
                            totalSessions: app.sessions.count,
                            level: app.levelInfo.level,
                            streakWeeks: app.streak,
                            medals: app.medals,
                            photoCount: app.photos.count
                        ),
                        cycle: quest.profile.cycle
                    ),
                    preview: SharePreview("Informe de ciclo HST Quest")
                ) {
                    Text("Informe de ciclo en PDF")
                        .font(.headline.weight(.bold))
                        .frame(maxWidth: .infinity).padding(.vertical, 4)
                }
                .buttonStyle(.glassProminent)
                .tint(.orange)
                .controlSize(.large)
            }
        }
    }

    private var featureList: some View {
        VStack(alignment: .leading, spacing: 8) {
            ForEach(plusFeatures, id: \.name) { feature in
                Text("**\(feature.name).** \(feature.desc)")
                    .font(.subheadline).foregroundStyle(Color.hstPrimary(0.72))
            }
        }
    }

    private func statTile(value: String, label: String) -> some View {
        VStack(spacing: 3) {
            Text(value)
                .font(.title3.weight(.black)).foregroundStyle(Color.hstPrimary)
            Text(label)
                .font(.caption).foregroundStyle(Color.hstPrimary(0.62))
        }
        .frame(maxWidth: .infinity)
        .padding(.vertical, 12)
        .glassEffect(.regular, in: .rect(cornerRadius: 18))
    }
}

/// Modo entrenador Plus, en regeneración: propuesta de kilos del
/// ciclo siguiente según cómo se cerró el anterior, editable antes
/// de aplicar. Sin Plus no se ve; el arranque clásico no cambia.
struct CoachModeView: View {
    @Environment(AppState.self) private var app
    var quest: QuestState
    @State private var edited: [String: [String: String]] = [:]
    @State private var error: String?

    private var proposal: HSTLogic.CoachProposal {
        let sessions = HSTLogic.sessions(profile: quest.profile)
        let bosses = sessions.filter { $0.isBoss }
        return HSTLogic.coachProposal(
            exercises: quest.exercises,
            completed: quest.progress.completed.count,
            totalSessions: sessions.count,
            bossesCompleted: bosses.filter {
                quest.progress.completed[String($0.idx)] != nil
            }.count,
            totalBosses: bosses.count)
    }

    var body: some View {
        if HSTLogic.isPlusMember(mode: app.freemiumMode) {
            let proposal = proposal
            VStack(alignment: .leading, spacing: 12) {
                Eyebrow(text: "Modo entrenador · Plus")
                Text("Propuesta para el ciclo \(quest.profile.cycle + 1)")
                    .font(.headline.weight(.bold))
                    .foregroundStyle(Color.hstPrimary)
                Text(proposal.reason)
                    .font(.subheadline)
                    .foregroundStyle(Color.hstPrimary(0.72))
                Text("Edita cualquier kilo antes de aplicar: nada se aplica sin tu confirmación, y el arranque clásico sigue disponible.")
                    .font(.footnote)
                    .foregroundStyle(Color.hstPrimary(0.58))
                ForEach(proposal.lines) { line in
                    coachLine(line)
                }
                if let error {
                    Text(error)
                        .font(.footnote.weight(.bold))
                        .foregroundStyle(.red)
                }
                Button {
                    apply(proposal)
                } label: {
                    Text("Aplicar propuesta y empezar el ciclo \(quest.profile.cycle + 1)")
                        .font(.headline.weight(.bold))
                        .frame(maxWidth: .infinity).padding(.vertical, 4)
                }
                .buttonStyle(.glassProminent)
                .tint(.orange)
                .controlSize(.large)
                Button {
                    edited = [:]
                    error = nil
                } label: {
                    Text("Restablecer la propuesta")
                        .font(.subheadline.weight(.bold))
                        .frame(maxWidth: .infinity).padding(.vertical, 4)
                }
                .buttonStyle(.glass)
                .controlSize(.large)
            }
            .padding(.top, 8)
        }
    }

    private func coachLine(_ line: HSTLogic.CoachLine) -> some View {
        VStack(alignment: .leading, spacing: 8) {
            HStack {
                Text(line.exercise.name)
                    .font(.subheadline.weight(.bold))
                    .foregroundStyle(Color.hstPrimary)
                Spacer()
                Text(line.delta > 0
                    ? "+\(HSTLogic.fmt(line.delta)) kg" : "sin subida")
                    .font(.caption.weight(.bold))
                    .foregroundStyle(Color.hstPrimary(0.62))
            }
            HStack(spacing: 10) {
                coachField(line, key: "rm15", label: "15RM",
                           current: line.exercise.rm15,
                           proposed: line.proposed.rm15)
                coachField(line, key: "rm10", label: "10RM",
                           current: line.exercise.rm10,
                           proposed: line.proposed.rm10)
                coachField(line, key: "rm5", label: "5RM",
                           current: line.exercise.rm5,
                           proposed: line.proposed.rm5)
            }
        }
    }

    private func coachField(
        _ line: HSTLogic.CoachLine, key: String, label: String,
        current: Double, proposed: Double
    ) -> some View {
        VStack(alignment: .leading, spacing: 4) {
            Text("\(label) · antes \(HSTLogic.fmt(current))")
                .font(.caption2.weight(.bold))
                .foregroundStyle(Color.hstPrimary(0.58))
            TextField(label, text: Binding(
                get: { edited[line.id]?[key] ?? HSTLogic.fmt(proposed) },
                set: { value in
                    var draft = edited[line.id] ?? [:]
                    draft[key] = value
                    edited[line.id] = draft
                }
            ))
            .keyboardType(.decimalPad)
            .textFieldStyle(.roundedBorder)
            .accessibilityLabel("\(line.exercise.name) \(label)")
        }
        .frame(maxWidth: .infinity)
    }

    private func apply(_ proposal: HSTLogic.CoachProposal) {
        var exercises: [Exercise] = []
        for line in proposal.lines {
            let draft = edited[line.id] ?? [:]
            guard let rm15 = HSTLogic.coachValue(
                    draft["rm15"] ?? HSTLogic.fmt(line.proposed.rm15),
                    current: line.exercise.rm15),
                  let rm10 = HSTLogic.coachValue(
                    draft["rm10"] ?? HSTLogic.fmt(line.proposed.rm10),
                    current: line.exercise.rm10),
                  let rm5 = HSTLogic.coachValue(
                    draft["rm5"] ?? HSTLogic.fmt(line.proposed.rm5),
                    current: line.exercise.rm5) else {
                error = "Revisa los kilos: cada máximo debe ser mayor que 0."
                return
            }
            var exercise = line.exercise
            exercise.rm15 = rm15
            exercise.rm10 = rm10
            exercise.rm5 = rm5
            exercises.append(exercise)
        }
        error = nil
        Task { await app.startNextCycle(exercises: exercises) }
    }
}
