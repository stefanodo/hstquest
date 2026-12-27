import PhotosUI
import SwiftUI
import UIKit

/// Mapa: héroe con foto, widget Actividad (anillos + gráfico
/// Semana · Ciclo · Peso) y sendero de sesiones con jefes RM,
/// a la altura de la web y con Liquid Glass del sistema.
struct MapaView: View {
    @Environment(AppState.self) private var app
    @State private var chart = "semana"
    @State private var chartAnimated = false
    @State private var selectedSession: HSTLogic.Session?
    @State private var detailPhotoItem: PhotosPickerItem?
    @State private var confirmEarlyCycle = false

    var body: some View {
        NavigationStack {
            ZStack {
                AmbientBackground()
                ScrollView {
                    VStack(alignment: .leading, spacing: 16) {
                        header
                        if let quest = app.quest {
                            activityCard(quest: quest)
                            if quest.phase == "regen" {
                                regenCard(quest: quest)
                            }
                            ForEach(HSTLogic.blocks(profile: quest.profile).indices, id: \.self) { block in
                                blockSection(block: block, quest: quest)
                            }
                        } else {
                            GlassCard {
                                Text("Configura tu aventura en la web para ver aquí tu mapa del ciclo.")
                                    .foregroundStyle(.white.opacity(0.8))
                            }
                        }
                    }
                    .padding(20)
                    .padding(.bottom, 24)
                }
            }
            .sheet(item: $selectedSession) { session in
                sessionDetail(session: session)
            }
            .navigationTitle("Mapa")
            .toolbarColorScheme(.dark, for: .navigationBar)
        }
    }

    private var header: some View {
        HStack(alignment: .center, spacing: 14) {
            AvatarView(user: app.user, url: app.avatarURL, size: 60)
            VStack(alignment: .leading, spacing: 3) {
                Eyebrow(text: "Ciclo \(app.quest?.profile.cycle ?? 1) · HST Quest")
                Text(app.quest?.profile.name ?? app.user?.name ?? "Héroe")
                    .font(.largeTitle.weight(.black)).foregroundStyle(.white)
                    .lineLimit(1).minimumScaleFactor(0.7)
                Text("Racha de \(app.streak) semana\(app.streak == 1 ? "" : "s") · \(app.quest?.xp ?? 0) XP")
                    .font(.subheadline).foregroundStyle(.white.opacity(0.75))
            }
            Spacer()
            VStack(spacing: 0) {
                Text("\(app.levelInfo.level)").font(.title.weight(.black)).foregroundStyle(.orange)
                Text("NIVEL").font(.caption2.weight(.heavy)).tracking(1)
                    .foregroundStyle(.white.opacity(0.6))
            }
            .padding(.horizontal, 16).padding(.vertical, 10)
            .glassEffect(.regular, in: .rect(cornerRadius: 20))
        }
    }

    private func activityCard(quest: QuestState) -> some View {
        let total = max(app.sessions.count, 1)
        let done = quest.progress.completed.count
        let thisWeek = HSTLogic.sessionsThisWeek(completed: quest.progress.completed)
        let levelFraction = Double(app.levelInfo.into) / Double(max(app.levelInfo.need, 1))
        return GlassCard {
            VStack(alignment: .leading, spacing: 16) {
                Eyebrow(text: "Actividad")
                HStack(spacing: 20) {
                    ZStack {
                        ActivityRing(fraction: Double(done) / Double(total), color: .orange, diameter: 132)
                        ActivityRing(fraction: Double(thisWeek) / 3, color: .pink, diameter: 96)
                        ActivityRing(
                            fraction: levelFraction,
                            color: Color(red: 0.18, green: 0.90, blue: 0.78),
                            diameter: 60
                        )
                    }
                    VStack(alignment: .leading, spacing: 12) {
                        legend(color: .orange, value: "\(done)/\(total)", label: "sesiones del ciclo")
                        legend(color: .pink, value: "\(thisWeek)/3", label: "esta semana")
                        legend(
                            color: Color(red: 0.18, green: 0.90, blue: 0.78),
                            value: "Nv \(app.levelInfo.level)",
                            label: "\(app.levelInfo.into)/\(app.levelInfo.need) XP"
                        )
                    }
                    Spacer()
                }
                Picker("Gráfico", selection: $chart) {
                    Text("Semana").tag("semana")
                    Text("Ciclo").tag("ciclo")
                    Text("Peso").tag("peso")
                }
                .pickerStyle(.segmented)
                chartView(quest: quest)
            }
        }
    }

    private func legend(color: Color, value: String, label: String) -> some View {
        HStack(spacing: 8) {
            Circle().fill(color).frame(width: 10, height: 10)
            VStack(alignment: .leading, spacing: 0) {
                Text(value).font(.headline.weight(.black)).foregroundStyle(.white)
                Text(label).font(.caption).foregroundStyle(.white.opacity(0.65))
            }
        }
    }

    @ViewBuilder
    private func chartView(quest: QuestState) -> some View {
        if chart == "peso" {
            if quest.weightLogs.count < 2 {
                Text("Registra tu peso en Héroe y aquí verás la curva.")
                    .font(.subheadline).foregroundStyle(.white.opacity(0.7))
                    .frame(maxWidth: .infinity).padding(.vertical, 26)
            } else {
                bars(
                    values: quest.weightLogs.suffix(14).map { $0.kg },
                    labels: quest.weightLogs.suffix(14).map { _ in "" },
                    normalizeFromMin: true
                )
                Text("\(HSTLogic.fmt(quest.weightLogs.last?.kg ?? 0)) kg")
                    .font(.caption.weight(.bold)).foregroundStyle(.white.opacity(0.7))
                    .frame(maxWidth: .infinity, alignment: .trailing)
            }
        } else if chart == "ciclo" {
            bars(
                values: app.sessions.map { quest.progress.completed[String($0.idx)] != nil ? 1 : 0 },
                labels: app.sessions.map { $0.isBoss ? "RM" : "\($0.step + 1)" },
                normalizeFromMin: false
            )
        } else {
            let days = (0..<7).reversed().map {
                Calendar.current.date(byAdding: .day, value: -$0, to: Date()) ?? Date()
            }
            let counts = days.map { day in
                quest.progress.completed.values.filter { entry in
                    guard let date = HSTLogic.parseDate(entry.date) else { return false }
                    return Calendar.current.isDate(date, inSameDayAs: day)
                }.count
            }
            let letters = ["D", "L", "M", "X", "J", "V", "S"]
            bars(
                values: counts.map(Double.init),
                labels: days.map { letters[Calendar.current.component(.weekday, from: $0) - 1] },
                normalizeFromMin: false
            )
        }
    }

    private func bars(values: [Double], labels: [String], normalizeFromMin: Bool) -> some View {
        let maxValue = max(values.max() ?? 1, 0.001)
        let minValue = normalizeFromMin ? (values.min() ?? 0) : 0
        let span = max(maxValue - minValue, 0.001)
        return HStack(alignment: .bottom, spacing: 6) {
            ForEach(values.indices, id: \.self) { index in
                VStack(spacing: 6) {
                    RoundedRectangle(cornerRadius: 6)
                        .fill(values[index] > minValue
                            ? AnyShapeStyle(LinearGradient(
                                colors: [.orange, .pink],
                                startPoint: .bottom, endPoint: .top
                            ))
                            : AnyShapeStyle(Color.white.opacity(0.16)))
                        .frame(height: chartAnimated ? max(6, CGFloat((values[index] - minValue) / span) * 92) : 6)
                    Text(labels[index])
                        .font(.caption2.weight(.bold))
                        .foregroundStyle(.white.opacity(0.6))
                        .frame(height: 14)
                }
                .frame(maxWidth: .infinity)
            }
        }
        .frame(height: 118, alignment: .bottom)
        .onAppear {
            withAnimation(.spring(response: 0.9, dampingFraction: 0.85)) { chartAnimated = true }
        }
        .animation(.spring(response: 0.7, dampingFraction: 0.85), value: chart)
    }

    private func regenCard(quest: QuestState) -> some View {
        let status = HSTLogic.regenStatus(regenStart: quest.regenStart, decond: quest.profile.decond)
        return GlassCard {
            VStack(alignment: .leading, spacing: 10) {
                Eyebrow(text: "Regeneración")
                Text(status?.done == true
                    ? "Descanso completado. El siguiente ciclo te espera, más arriba."
                    : "Quedan \(status?.left ?? quest.profile.decond) días de descanso total.")
                    .font(.headline).foregroundStyle(.white)
                GradientBar(fraction: status?.pct ?? 0)
                Text("Al volver: +2,5 kg tren superior, +5 kg tren inferior sobre tus máximos.")
                    .font(.subheadline).foregroundStyle(.white.opacity(0.7))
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
            }
        }
    }

    private func blockSection(block: Int, quest: QuestState) -> some View {
        let sessions = app.sessions.filter { $0.block == block }
        let doneInBlock = sessions.filter { quest.progress.completed[String($0.idx)] != nil }.count
        return VStack(alignment: .leading, spacing: 10) {
            SectionHead(
                title: "Bloque \(block + 1)",
                tag: "\(sessions.first?.label ?? "") · \(doneInBlock)/6"
            )
            GlassEffectContainer(spacing: 10) {
                VStack(spacing: 10) {
                    ForEach(sessions) { session in
                        Button { selectedSession = session } label: {
                            sessionRow(session: session, quest: quest)
                        }
                        .buttonStyle(.plain)
                    }
                }
            }
        }
    }

    private func sessionRow(session: HSTLogic.Session, quest: QuestState) -> some View {
        let done = quest.progress.completed[String(session.idx)] != nil
        let current = quest.phase == "training" && quest.progress.current == session.idx
        return HStack(spacing: 14) {
            ZStack {
                if done || current {
                    Circle().fill(LinearGradient(
                        colors: [.orange, .pink],
                        startPoint: .topLeading, endPoint: .bottomTrailing
                    ))
                }
                Group {
                    if done {
                        Image(systemName: "checkmark").font(.headline.weight(.black))
                    } else {
                        Text(session.isBoss ? "RM" : "\(session.step + 1)")
                            .font(.headline.weight(.black))
                    }
                }
                .foregroundStyle(done || current ? .white : .white.opacity(0.85))
            }
            .frame(width: 52, height: 52)
            .glassEffect(
                done || current ? .regular.tint(.orange).interactive() : .regular.interactive(),
                in: .circle
            )
            VStack(alignment: .leading, spacing: 2) {
                Text(session.isBoss ? session.boss : "Sesión \(session.step + 1) de 6")
                    .font(.headline.weight(.bold)).foregroundStyle(.white)
                Text("\(session.reps) repeticiones · escalera al \(session.pct)%\(current ? " · hoy" : "")")
                    .font(.subheadline).foregroundStyle(.white.opacity(0.68))
            }
            Spacer()
            Text("\(session.pct)%")
                .font(.headline.weight(.black))
                .foregroundStyle(current ? .orange : .white.opacity(0.55))
        }
        .padding(.horizontal, 16).padding(.vertical, 12)
        .glassEffect(
            current ? .regular.tint(.orange.opacity(0.35)) : .regular,
            in: .rect(cornerRadius: 24)
        )
        .accessibilityLabel(
            "Sesión \(session.step + 1) de 6, \(session.pct)%\(done ? ", completada" : "")\(current ? ", sesión de hoy" : "")"
        )
    }

    private func sessionDetail(session: HSTLogic.Session) -> some View {
        let quest = app.quest
        let completed = quest?.progress.completed[String(session.idx)]
        let existingPhoto = app.photos.first {
            $0.cycle == quest?.profile.cycle && $0.session == session.idx
        }
        return ZStack {
            AmbientBackground()
            ScrollView {
                VStack(alignment: .leading, spacing: 16) {
                    Eyebrow(text: "Bloque \(session.block + 1) · \(session.label)")
                    Text(session.isBoss ? session.boss : "Sesión \(session.step + 1) de 6")
                        .font(.largeTitle.weight(.black)).foregroundStyle(.white)
                    Text("\(session.reps) repeticiones por serie · escalera al \(session.pct)% de tu \(session.reps)RM")
                        .foregroundStyle(.white.opacity(0.78))
                    if let completed {
                        TagPill(text: "Completada · +\(completed.xp) XP")
                    }
                    if let quest {
                        ForEach(quest.exercises) { exercise in
                            GlassCard {
                                HStack {
                                    VStack(alignment: .leading, spacing: 2) {
                                        Text(exercise.name)
                                            .font(.headline.weight(.bold)).foregroundStyle(.white)
                                        Text("\(exercise.sets) serie\(exercise.sets > 1 ? "s" : "") × \(session.reps)")
                                            .font(.caption).foregroundStyle(.white.opacity(0.62))
                                    }
                                    Spacer()
                                    Text("\(HSTLogic.fmt(HSTLogic.kg(for: exercise, session: session))) kg")
                                        .font(.title3.weight(.black)).foregroundStyle(.orange)
                                }
                            }
                        }
                    }
                    if completed != nil {
                        GlassCard {
                            VStack(alignment: .leading, spacing: 12) {
                                Eyebrow(text: "Foto de progreso")
                                if let existingPhoto {
                                    AsyncImage(url: app.assetURL(existingPhoto.url)) { phase in
                                        switch phase {
                                        case .success(let image):
                                            image.resizable().scaledToFill()
                                        default:
                                            Color.white.opacity(0.08)
                                        }
                                    }
                                    .frame(height: 220)
                                    .clipShape(.rect(cornerRadius: 18))
                                }
                                PhotosPicker(selection: $detailPhotoItem, matching: .images) {
                                    Label(
                                        existingPhoto == nil
                                            ? "Añadir foto de esta sesión"
                                            : "Sustituir foto de esta sesión",
                                        systemImage: "camera.fill"
                                    )
                                    .font(.subheadline.weight(.bold))
                                    .frame(maxWidth: .infinity).padding(.vertical, 4)
                                }
                                .buttonStyle(.glassProminent)
                                .tint(.orange)
                                .controlSize(.large)
                            }
                        }
                    }
                }
                .padding(20)
            }
        }
        .presentationDetents([.large])
        .onChange(of: detailPhotoItem) { _, item in
            guard let item else { return }
            Task {
                if let data = try? await item.loadTransferable(type: Data.self),
                   let image = UIImage(data: data),
                   let jpeg = image.jpegData(compressionQuality: 0.9) {
                    await app.uploadProgressPhoto(imageData: jpeg, session: session)
                } else {
                    app.errorMessage = "No se pudo leer esa imagen. Prueba con otra."
                }
                detailPhotoItem = nil
            }
        }
    }
}
