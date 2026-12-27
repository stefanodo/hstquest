import PhotosUI
import SwiftUI

/// Misión del día: sesión, escalera, kilos exactos y series marcables,
/// con la misma jerarquía que la web. Completar exige todas las series.
struct MisionView: View {
    @Environment(AppState.self) private var app
    @State private var celebration: Celebration?
    @State private var celebrationPhotoItem: PhotosPickerItem?
    @State private var confirmEarlyCycle = false

    struct Celebration: Identifiable {
        var xp: Int
        var isBoss: Bool
        var isLast: Bool
        var session: HSTLogic.Session
        var health: HealthKitManager.WriteResult
        var id: Int { session.idx }
    }

    var body: some View {
        NavigationStack {
            ZStack {
                AmbientBackground()
                ScrollView {
                    LazyVStack(alignment: .leading, spacing: 16) {
                        if let quest = app.quest, quest.phase == "regen" {
                            regenMission(quest: quest)
                        } else if let quest = app.quest, let session = app.currentSession {
                            mission(quest: quest, session: session)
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
                    .padding(20)
                    .padding(.bottom, 24)
                }
            }
            .sheet(item: $celebration) { celebration in
                celebrationSheet(celebration: celebration)
            }
            .navigationTitle("Misión")
        }
    }

    @ViewBuilder
    private func mission(quest: QuestState, session: HSTLogic.Session) -> some View {
        let checks = quest.progress.checks[String(session.idx)] ?? [:]
        let totalSets = quest.exercises.reduce(0) { $0 + $1.sets }
        let doneSets = quest.exercises.reduce(0) { sum, exercise in
            sum + (checks[exercise.id] ?? []).filter { $0 }.count
        }
        Eyebrow(text: "Misión del día · Bloque \(session.block + 1)")
        Text(session.isBoss ? session.boss : "Sesión \(session.step + 1)")
            .font(.system(size: 44, weight: .black)).foregroundStyle(Color.hstPrimary)
        Text(
            "\(session.reps) repeticiones por serie · escalera al \(session.pct)% de tu \(session.reps)RM"
                + (session.negatives ? " · solo fase excéntrica, baja lento" : "")
        )
        .font(.body).foregroundStyle(Color.hstPrimary(0.78))
        VStack(alignment: .leading, spacing: 8) {
            GradientBar(fraction: totalSets > 0 ? Double(doneSets) / Double(totalSets) : 0)
            Text("\(doneSets) de \(totalSets) series hechas")
                .font(.caption.weight(.bold)).foregroundStyle(Color.hstPrimary(0.65))
        }
        ForEach(quest.exercises) { exercise in
            exerciseCard(exercise: exercise, session: session, quest: quest)
        }
        Button {
            Task {
                if let result = await app.completeCurrentSession() {
                    celebration = Celebration(
                        xp: result.xp, isBoss: result.isBoss,
                        isLast: result.isLast, session: result.session,
                        health: result.health
                    )
                }
            }
        } label: {
            Label(
                "\(session.isBoss ? "Derrotar al jefe" : "Completar misión") · +\(HSTLogic.xp(for: session)) XP",
                systemImage: "bolt.fill"
            )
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

    private func regenMission(quest: QuestState) -> some View {
        let status = HSTLogic.regenStatus(regenStart: quest.regenStart, decond: quest.profile.decond)
        return VStack(alignment: .leading, spacing: 16) {
            GlassCard {
                VStack(alignment: .leading, spacing: 10) {
                    Eyebrow(text: "Regeneración")
                    Text(status?.done == true
                        ? "Descanso completado"
                        : "Quedan \(status?.left ?? quest.profile.decond) días")
                        .font(.largeTitle.weight(.black)).foregroundStyle(Color.hstPrimary)
                    GradientBar(fraction: status?.pct ?? 0)
                    Text(
                        "Desacondicionamiento estratégico de \(quest.profile.decond) días. "
                            + "El siguiente ciclo empieza más arriba: +2,5 kg tren superior, "
                            + "+5 kg tren inferior."
                    )
                    .foregroundStyle(Color.hstPrimary(0.78))
                }
            }
            Button {
                Task { await app.startNextCycle() }
            } label: {
                Text(status?.done == true
                    ? "Empezar el ciclo \(quest.profile.cycle + 1)"
                    : "Aún regenerando…")
                    .font(.headline.weight(.bold))
                    .frame(maxWidth: .infinity).padding(.vertical, 4)
            }
            .buttonStyle(.glassProminent)
            .tint(.orange)
            .controlSize(.large)
            .disabled(status?.done != true)
            if status?.done != true {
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
            Text("La misión vuelve cuando acabe la regeneración.")
                .font(.subheadline).foregroundStyle(Color.hstPrimary(0.65))
                .frame(maxWidth: .infinity)
                .multilineTextAlignment(.center)
        }
    }

    private func exerciseCard(exercise: Exercise, session: HSTLogic.Session, quest: QuestState) -> some View {
        let checks = quest.progress.checks[String(session.idx)]?[exercise.id]
            ?? Array(repeating: false, count: exercise.sets)
        return GlassCard {
            VStack(alignment: .leading, spacing: 14) {
                HStack(alignment: .top, spacing: 12) {
                    VStack(alignment: .leading, spacing: 3) {
                        Text(exercise.name).font(.title3.weight(.bold)).foregroundStyle(Color.hstPrimary)
                        Text(
                            "\(exercise.group == "upper" ? "Tren superior" : "Tren inferior") · "
                                + "\(exercise.sets) serie\(exercise.sets > 1 ? "s" : "") × \(session.reps)"
                        )
                        .font(.subheadline).foregroundStyle(Color.hstPrimary(0.68))
                        Text("\(session.reps)RM \(HSTLogic.fmt(HSTLogic.rm(of: exercise, reps: session.reps))) kg")
                            .font(.caption.weight(.bold)).foregroundStyle(Color.hstPrimary(0.5))
                    }
                    Spacer()
                    HStack(alignment: .firstTextBaseline, spacing: 3) {
                        Text(HSTLogic.fmt(HSTLogic.kg(for: exercise, session: session)))
                            .font(.system(size: 34, weight: .black)).foregroundStyle(.orange)
                        Text("kg").font(.headline.weight(.bold)).foregroundStyle(.orange.opacity(0.8))
                    }
                }
                GlassEffectContainer(spacing: 10) {
                    HStack(spacing: 10) {
                        ForEach(0..<exercise.sets, id: \.self) { index in
                            let done = index < checks.count && checks[index]
                            Button {
                                Task {
                                    await app.toggleSet(
                                        session: session.idx, exerciseId: exercise.id,
                                        setIndex: index, sets: exercise.sets
                                    )
                                }
                            } label: {
                                Label(
                                    done ? "Hecha" : "Serie \(index + 1)",
                                    systemImage: done ? "checkmark.circle.fill" : "circle"
                                )
                                .font(.subheadline.weight(.bold))
                                .frame(maxWidth: .infinity)
                                .padding(.vertical, 4)
                            }
                            .buttonStyle(.glass)
                            .tint(done ? .orange : nil)
                        }
                    }
                }
            }
        }
    }

    private func celebrationSheet(celebration: Celebration) -> some View {
        ZStack {
            AmbientBackground()
            VStack(spacing: 16) {
                Eyebrow(text: "HST Quest")
                Image(systemName: celebration.isBoss ? "crown.fill" : "bolt.fill")
                    .font(.system(size: 54)).foregroundStyle(.orange)
                Text(celebration.isBoss ? "Jefe derrotado" : "Misión completada")
                    .font(.largeTitle.weight(.black)).foregroundStyle(Color.hstPrimary)
                    .multilineTextAlignment(.center)
                Text("+\(celebration.xp) XP")
                    .font(.title.weight(.black)).foregroundStyle(.orange)
                Text(celebration.isLast
                    ? "Ciclo terminado. Empieza la regeneración: \(app.quest?.profile.decond ?? 12) días de descanso total."
                    : celebration.isBoss
                        ? "Has llegado a tu \(celebration.session.reps)RM. El siguiente bloque sube la apuesta."
                        : "La escalera sube: la próxima sesión carga un escalón más.")
                    .foregroundStyle(Color.hstPrimary(0.78))
                    .multilineTextAlignment(.center)
                if celebration.health.isSuccess {
                    Label(
                        celebration.health == .saved
                            ? "Entrenamiento guardado en Apple Health"
                            : "Entrenamiento ya estaba en Apple Health, sin duplicar",
                        systemImage: "heart.fill"
                    )
                    .font(.subheadline.weight(.bold))
                    .foregroundStyle(.pink)
                } else if case .failed = celebration.health {
                    Label(
                        "La sesión se guardó, pero no se pudo escribir en Apple Health",
                        systemImage: "heart.slash"
                    )
                    .font(.subheadline.weight(.bold))
                    .foregroundStyle(Color.hstPrimary(0.75))
                }
                PhotosPicker(selection: $celebrationPhotoItem, matching: .images) {
                    Label("Tomar foto de progreso", systemImage: "camera.fill")
                        .font(.headline.weight(.bold))
                        .frame(maxWidth: .infinity).padding(.vertical, 6)
                }
                .buttonStyle(.glassProminent)
                .tint(.orange)
                .controlSize(.large)
                Button {
                    self.celebration = nil
                } label: {
                    Text("Cerrar").font(.headline.weight(.bold))
                        .frame(maxWidth: .infinity).padding(.vertical, 6)
                }
                .buttonStyle(.glass)
                .controlSize(.large)
            }
            .padding(24)
        }
        .presentationDetents([.medium, .large])
        .onChange(of: celebrationPhotoItem) { _, item in
            guard let item else { return }
            Task {
                if let data = try? await item.loadTransferable(type: Data.self),
                   let jpeg = ImagePipeline.jpegData(from: data, maxPixelSize: 1600) {
                    await app.uploadProgressPhoto(
                        imageData: jpeg, session: celebration.session
                    )
                    self.celebration = nil
                } else {
                    app.errorMessage = "No se pudo leer esa imagen. Prueba con otra."
                }
                celebrationPhotoItem = nil
            }
        }
    }
}
