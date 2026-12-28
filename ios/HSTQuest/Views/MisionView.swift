import SwiftUI

/// Misión del día: sesión, escalera, kilos exactos y series marcables,
/// con la misma jerarquía que la web. Completar exige todas las series.
///
/// Descompuesta en subvistas pequeñas con tipos explícitos: el cuerpo
/// único anterior (misión + regeneración + celebración con ternarios
/// anidados en el mismo ViewBuilder) tumbaba el type-checker de
/// SwiftUI en el Mac de Stefano —«Command SwiftCompile failed» sin
/// diagnóstico, porque al caer el frontend no se escribe el .dia—,
/// igual que Héroe ya había avisado con «unable to type-check this
/// expression in reasonable time». Cada pieza se comprueba por
/// separado y los textos se calculan fuera del ViewBuilder.
struct MisionView: View {
    @Environment(AppState.self) private var app
    @State private var celebration: MissionCelebration?

    var body: some View {
        NavigationStack {
            ZStack {
                AmbientBackground()
                ScrollView {
                    LazyVStack(alignment: .leading, spacing: 16) {
                        content
                    }
                    .padding(20)
                    .padding(.bottom, 24)
                }
            }
            .sheet(item: $celebration) { item in
                CelebrationSheetView(celebration: item) {
                    celebration = nil
                }
            }
            .navigationTitle("Misión")
        }
    }

    @ViewBuilder
    private var content: some View {
        if let quest = app.quest, quest.phase == "regen" {
            RegenMissionView(quest: quest)
        } else if let quest = app.quest, let session = app.currentSession {
            MissionContentView(quest: quest, session: session) { result in
                celebration = result
            }
        } else if app.quest != nil {
            GlassCard {
                VStack(alignment: .leading, spacing: 8) {
                    Eyebrow(text: "Misión")
                    Text("Ciclo completado").font(.title.weight(.black))
                        .foregroundStyle(Color.hstPrimary)
                }
            }
        } else {
            GlassCard {
                Text("Sin misión todavía: configura tu aventura en la web.")
                    .foregroundStyle(Color.hstPrimary(0.8))
            }
        }
    }
}

/// Resultado de completar la sesión, para la hoja de celebración.
struct MissionCelebration: Identifiable {
    var xp: Int
    var isBoss: Bool
    var isLast: Bool
    var session: HSTLogic.Session
    var health: HealthKitManager.WriteResult
    var id: Int { session.idx }
}

/// Sesión del día: escalera, progreso de series y ejercicios.
struct MissionContentView: View {
    @Environment(AppState.self) private var app
    var quest: QuestState
    var session: HSTLogic.Session
    var onComplete: (MissionCelebration) -> Void

    private var checks: [String: [Bool]] {
        quest.progress.checks[String(session.idx)] ?? [:]
    }

    private var totalSets: Int {
        quest.exercises.reduce(0) { $0 + $1.sets }
    }

    private var doneSets: Int {
        var total = 0
        for exercise in quest.exercises {
            let marks: [Bool] = checks[exercise.id] ?? []
            total += marks.filter { $0 }.count
        }
        return total
    }

    private var title: String {
        session.isBoss ? session.boss : "Sesión \(session.step + 1)"
    }

    private var subtitle: String {
        var text = "\(session.reps) repeticiones por serie · escalera al "
            + "\(session.pct)% de tu \(session.reps)RM"
        if session.negatives {
            text += " · solo fase excéntrica, baja lento"
        }
        return text
    }

    private var completeTitle: String {
        let action: String = session.isBoss ? "Derrotar al jefe" : "Completar misión"
        return "\(action) · +\(HSTLogic.xp(for: session)) XP"
    }

    private var progressFraction: Double {
        totalSets > 0 ? Double(doneSets) / Double(totalSets) : 0
    }

    var body: some View {
        Eyebrow(text: "Misión del día · Bloque \(session.block + 1)")
        Text(title)
            .font(.system(size: 44, weight: .black)).foregroundStyle(Color.hstPrimary)
        Text(subtitle)
            .font(.body).foregroundStyle(Color.hstPrimary(0.78))
        VStack(alignment: .leading, spacing: 8) {
            GradientBar(fraction: progressFraction)
            Text("\(doneSets) de \(totalSets) series hechas")
                .font(.caption.weight(.bold)).foregroundStyle(Color.hstPrimary(0.65))
        }
        // Anillos de Actividad en tiempo real: cada «Hecha» los
        // mueve al instante, sin esperar a completar la sesión.
        GlassCard {
            VStack(alignment: .leading, spacing: 12) {
                Eyebrow(text: "Actividad")
                ActivityRingsView(quest: quest, compact: true)
            }
        }
        ForEach(quest.exercises) { exercise in
            ExerciseMissionCard(
                exercise: exercise,
                session: session,
                checks: checks[exercise.id]
                    ?? Array(repeating: false, count: exercise.sets)
            )
        }
        Button {
            Task { await complete() }
        } label: {
            Label(completeTitle, systemImage: "bolt.fill")
                .font(.headline.weight(.bold))
                .frame(maxWidth: .infinity)
                .padding(.vertical, 6)
        }
        .buttonStyle(.glassProminent)
        .tint(.orange)
        .controlSize(.large)
        .disabled(doneSets < totalSets)
        .opacity(doneSets < totalSets ? 0.55 : 1)
        Text("Marca cada serie al terminarla; se guarda en tu cuenta aunque cierres la app.")
            .font(.footnote).foregroundStyle(Color.hstPrimary(0.6))
            .frame(maxWidth: .infinity)
            .multilineTextAlignment(.center)
    }

    private func complete() async {
        guard let result = await app.completeCurrentSession() else { return }
        onComplete(MissionCelebration(
            xp: result.xp, isBoss: result.isBoss,
            isLast: result.isLast, session: result.session,
            health: result.health
        ))
    }
}

/// Tarjeta de un ejercicio con sus kilos y botones de serie.
struct ExerciseMissionCard: View {
    @Environment(AppState.self) private var app
    var exercise: Exercise
    var session: HSTLogic.Session
    var checks: [Bool]

    private var groupText: String {
        let group: String = exercise.group == "upper" ? "Tren superior" : "Tren inferior"
        let series: String = exercise.sets > 1 ? "series" : "serie"
        return "\(group) · \(exercise.sets) \(series) × \(session.reps)"
    }

    private var rmText: String {
        let rm: Double = HSTLogic.rm(of: exercise, reps: session.reps)
        return "\(session.reps)RM \(HSTLogic.fmt(rm)) kg"
    }

    private var kgText: String {
        HSTLogic.fmt(HSTLogic.kg(for: exercise, session: session))
    }

    var body: some View {
        GlassCard {
            VStack(alignment: .leading, spacing: 14) {
                header
                GlassEffectContainer(spacing: 10) {
                    HStack(spacing: 10) {
                        ForEach(0..<exercise.sets, id: \.self) { index in
                            SetToggleButton(
                                done: index < checks.count && checks[index],
                                pending: app.isSetPending(
                                    session: session.idx,
                                    exerciseId: exercise.id,
                                    setIndex: index
                                ),
                                index: index
                            ) {
                                Task {
                                    await app.toggleSet(
                                        session: session.idx,
                                        exerciseId: exercise.id,
                                        setIndex: index,
                                        sets: exercise.sets
                                    )
                                }
                            }
                        }
                    }
                }
            }
        }
    }

    private var header: some View {
        HStack(alignment: .top, spacing: 12) {
            VStack(alignment: .leading, spacing: 3) {
                Text(exercise.name).font(.title3.weight(.bold))
                    .foregroundStyle(Color.hstPrimary)
                Text(groupText)
                    .font(.subheadline).foregroundStyle(Color.hstPrimary(0.68))
                Text(rmText)
                    .font(.caption.weight(.bold)).foregroundStyle(Color.hstPrimary(0.5))
            }
            Spacer()
            HStack(alignment: .firstTextBaseline, spacing: 3) {
                Text(kgText)
                    .font(.system(size: 34, weight: .black)).foregroundStyle(.orange)
                Text("kg").font(.headline.weight(.bold))
                    .foregroundStyle(.orange.opacity(0.8))
            }
        }
    }
}

/// Botón de una serie: pendiente, esperando confirmación o hecha.
/// Al tocarlo, la espera vive en el propio botón —ProgressView del
/// sistema y «Guardando…» sobre el cristal— y al confirmarse
/// el servidor se queda Hecha con su check, sin desmarcarse en el
/// camino. Todo SwiftUI y Liquid Glass del sistema, con la misma
/// animación spring del resto de la app.
struct SetToggleButton: View {
    var done: Bool
    var pending: Bool
    var index: Int
    var action: () -> Void

    private var title: String {
        if pending { return "Guardando…" }
        return done ? "Hecha" : "Serie \(index + 1)"
    }

    private var icon: String {
        done ? "checkmark.circle.fill" : "circle"
    }

    private var accessibilityText: String {
        if pending { return "Serie \(index + 1), guardando" }
        return done ? "Serie \(index + 1), hecha" : "Serie \(index + 1), pendiente"
    }

    var body: some View {
        Button(action: action) {
            HStack(spacing: 7) {
                if pending {
                    ProgressView()
                        .controlSize(.small)
                        .tint(.orange)
                        .transition(.scale.combined(with: .opacity))
                } else {
                    Image(systemName: icon)
                        .symbolEffect(.bounce, value: done)
                        .transition(.scale.combined(with: .opacity))
                }
                Text(title)
                    .contentTransition(.opacity)
            }
            .font(.subheadline.weight(.bold))
            .frame(maxWidth: .infinity)
            .padding(.vertical, 4)
            .animation(.spring(response: 0.45, dampingFraction: 0.85), value: pending)
            .animation(.spring(response: 0.45, dampingFraction: 0.85), value: done)
        }
        .buttonStyle(.glass)
        .tint(done ? Color.orange : nil)
        .accessibilityLabel(accessibilityText)
    }
}

/// Misión durante la regeneración: cuenta atrás y ciclo siguiente.
struct RegenMissionView: View {
    @Environment(AppState.self) private var app
    var quest: QuestState
    @State private var confirmEarlyCycle = false

    private var status: (total: Int, left: Int, pct: Double, done: Bool)? {
        HSTLogic.regenStatus(regenStart: quest.regenStart, decond: quest.profile.decond)
    }

    private var isDone: Bool {
        status?.done == true
    }

    private var title: String {
        if isDone { return "Descanso completado" }
        let left: Int = status?.left ?? quest.profile.decond
        return "Quedan \(left) días"
    }

    private var detail: String {
        "Desacondicionamiento estratégico de \(quest.profile.decond) días. "
            + "El siguiente ciclo empieza más arriba: +2,5 kg tren superior, "
            + "+5 kg tren inferior."
    }

    private var startTitle: String {
        isDone ? "Empezar el ciclo \(quest.profile.cycle + 1)" : "Aún regenerando…"
    }

    var body: some View {
        GlassCard {
            VStack(alignment: .leading, spacing: 10) {
                Eyebrow(text: "Regeneración")
                Text(title)
                    .font(.largeTitle.weight(.black)).foregroundStyle(Color.hstPrimary)
                GradientBar(fraction: status?.pct ?? 0)
                Text(detail)
                    .foregroundStyle(Color.hstPrimary(0.78))
            }
        }
        Button {
            Task { await app.startNextCycle() }
        } label: {
            Text(startTitle)
                .font(.headline.weight(.bold))
                .frame(maxWidth: .infinity).padding(.vertical, 4)
        }
        .buttonStyle(.glassProminent)
        .tint(.orange)
        .controlSize(.large)
        .disabled(!isDone)
        CoachModeView(quest: quest)
        if !isDone {
            earlyCycleButton
        }
        Text("La misión vuelve cuando acabe la regeneración.")
            .font(.subheadline).foregroundStyle(Color.hstPrimary(0.65))
            .frame(maxWidth: .infinity)
            .multilineTextAlignment(.center)
    }

    private var earlyCycleButton: some View {
        Button {
            confirmEarlyCycle = true
        } label: {
            Text("Terminar la regeneración antes")
                .font(.subheadline.weight(.bold))
                .frame(maxWidth: .infinity).padding(.vertical, 4)
        }
        .buttonStyle(.glass)
        .controlSize(.large)
        .confirmationDialog(
            "¿Terminar la regeneración antes de tiempo y empezar el ciclo \(quest.profile.cycle + 1) con +2,5/+5 kg?",
            isPresented: $confirmEarlyCycle, titleVisibility: .visible
        ) {
            Button("Empezar el ciclo \(quest.profile.cycle + 1)") {
                Task { await app.startNextCycle() }
            }
            Button("Cancelar", role: .cancel) {}
        }
    }
}

/// Celebración al completar: XP, Apple Health y foto de progreso.
struct CelebrationSheetView: View {
    @Environment(AppState.self) private var app
    var celebration: MissionCelebration
    var onClose: () -> Void

    private var title: String {
        celebration.isBoss ? "Jefe derrotado" : "Misión completada"
    }

    private var icon: String {
        celebration.isBoss ? "crown.fill" : "bolt.fill"
    }

    private var detail: String {
        if celebration.isLast {
            let decond: Int = app.quest?.profile.decond ?? 12
            return "Ciclo terminado. Empieza la regeneración: "
                + "\(decond) días de descanso total."
        }
        if celebration.isBoss {
            return "Has llegado a tu \(celebration.session.reps)RM. "
                + "El siguiente bloque sube la apuesta."
        }
        return "La escalera sube: la próxima sesión carga un escalón más."
    }

    private var healthFailed: Bool {
        if case .failed = celebration.health { return true }
        return false
    }

    private var healthSuccessText: String {
        celebration.health == .saved
            ? "Entrenamiento guardado en Apple Health"
            : "Entrenamiento ya estaba en Apple Health, sin duplicar"
    }

    private var existingPhoto: ProgressPhoto? {
        let cycle: Int? = app.quest?.profile.cycle
        return app.photos.first { photo in
            photo.cycle == cycle && photo.session == celebration.session.idx
        }
    }

    var body: some View {
        ZStack {
            AmbientBackground()
            // Desplazable: con la preview de la foto, la celebración
            // ya no cabe siempre en el detent medio.
            ScrollView {
                VStack(spacing: 16) {
                    Eyebrow(text: "HST Quest")
                    Image(systemName: icon)
                        .font(.system(size: 54)).foregroundStyle(.orange)
                    Text(title)
                        .font(.largeTitle.weight(.black))
                        .foregroundStyle(Color.hstPrimary)
                        .multilineTextAlignment(.center)
                    Text("+\(celebration.xp) XP")
                        .font(.title.weight(.black)).foregroundStyle(.orange)
                    Text(detail)
                        .foregroundStyle(Color.hstPrimary(0.78))
                        .multilineTextAlignment(.center)
                    healthLabel
                    ProgressPhotoCaptureView(
                        session: celebration.session,
                        existingPhoto: existingPhoto
                    )
                    Button(action: onClose) {
                        Text("Cerrar").font(.headline.weight(.bold))
                            .frame(maxWidth: .infinity).padding(.vertical, 6)
                    }
                    .buttonStyle(.glass)
                    .controlSize(.large)
                }
                .padding(24)
            }
        }
        .presentationDetents([.medium, .large])
        .presentationDragIndicator(.visible)
    }

    @ViewBuilder
    private var healthLabel: some View {
        if celebration.health.isSuccess {
            Label(healthSuccessText, systemImage: "heart.fill")
                .font(.subheadline.weight(.bold))
                .foregroundStyle(.pink)
        } else if healthFailed {
            Label(
                "La sesión se guardó, pero no se pudo escribir en Apple Health",
                systemImage: "heart.slash"
            )
            .font(.subheadline.weight(.bold))
            .foregroundStyle(Color.hstPrimary(0.75))
        }
    }
}
