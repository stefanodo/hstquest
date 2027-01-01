import Charts
import SwiftUI

/// Mapa: héroe con foto, widget Actividad (anillos + gráfico
/// Semana · Ciclo · Peso) y sendero de sesiones con jefes RM,
/// a la altura de la web y con Liquid Glass del sistema.
struct MapaView: View {
    @Environment(AppState.self) private var app
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var chart = "semana"
    @State private var selectedSession: HSTLogic.Session?
    @State private var sessionDetent: PresentationDetent = .large
    @State private var confirmEarlyCycle = false
    @State private var currentPulse = false

    var body: some View {
        NavigationStack {
            ZStack {
                AmbientBackground()
                ScrollView {
                    LazyVStack(alignment: .leading, spacing: 16) {
                        header
                        if let quest = app.quest {
                            activityCard(quest: quest)
                            if quest.phase == "regen" {
                                regenCard(quest: quest)
                            }
                            ForEach(HSTLogic.blocks(profile: quest.profile, locale: app.locale).indices, id: \.self) { block in
                                blockSection(block: block, quest: quest)
                            }
                        } else {
                            GlassCard {
                                Text("Configura tu aventura en la web para ver aquí tu mapa del ciclo.")
                                    .foregroundStyle(Color.hstPrimary(0.8))
                            }
                        }
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .pageMargin()
                    .pageEntrance()
                    .padding(.top, 20)
                    .padding(.bottom, 44)
                }
            }
            .sheet(item: $selectedSession) { session in
                sessionDetail(session: session)
            }
            .navigationTitle("Mapa")
        }
    }

    private var header: some View {
        HStack(alignment: .center, spacing: 14) {
            AvatarView(user: app.user, url: app.avatarURL, size: 60)
            VStack(alignment: .leading, spacing: 3) {
                Eyebrow(text: String(localized: "Ciclo \(app.quest?.profile.cycle ?? 1) · HST Quest", bundle: app.localizedBundle, locale: app.locale))
                Text(app.quest?.profile.name ?? app.user?.name ?? String(localized: "Héroe", bundle: app.localizedBundle, locale: app.locale))
                    .font(.largeTitle.weight(.black)).foregroundStyle(Color.hstPrimary)
                    .lineLimit(1).minimumScaleFactor(0.7)
                Text("Racha de \(app.streak) semana\(app.streak == 1 ? "" : "s") · \(app.quest?.xp ?? 0) XP · \(HSTLogic.modeLabel(boostPercent: app.quest?.profile.boostPercent))")
                    .font(.subheadline).foregroundStyle(Color.hstPrimary(0.75))
            }
            Spacer()
            VStack(spacing: 0) {
                Text("\(app.levelInfo.level)").font(.title.weight(.black)).foregroundStyle(Color.hstAccent)
                Text("NIVEL").font(.caption2.weight(.heavy)).tracking(1)
                    .foregroundStyle(Color.hstPrimary(0.6))
            }
            .padding(.horizontal, 16).padding(.vertical, 10)
            .glassEffect(.regular, in: .rect(cornerRadius: 20))
        }
    }

    private func activityCard(quest: QuestState) -> some View {
        GlassCard {
            VStack(alignment: .leading, spacing: 16) {
                Eyebrow(text: String(localized: "Actividad", bundle: app.localizedBundle, locale: app.locale))
                ActivityRingsView(quest: quest)
                Picker("Gráfico", selection: $chart) {
                    Text("Semana").tag("semana")
                    Text("Ciclo").tag("ciclo")
                    Text("Peso").tag("peso")
                }
                .pickerStyle(.segmented)
                chartView(quest: quest)
                    .id(chart)
                    .transition(.opacity.combined(with: .scale(scale: reduceMotion ? 1 : 0.98)))
                    .animation(AppMotion.entrance(reduceMotion: reduceMotion), value: chart)
            }
        }
    }

    @ViewBuilder
    private func chartView(quest: QuestState) -> some View {
        if chart == "peso" {
            WeightChartView(
                logs: quest.weightLogs,
                unit: app.weightUnit,
                emptyText: "Registra tu peso en Héroe y aquí verás la curva.",
                height: 118,
                emptyVerticalPadding: 26
            )
            if quest.weightLogs.count >= 2 {
                Text("\(app.weightUnit.format(kg: quest.weightLogs.last?.kg ?? 0, locale: app.locale)) \(app.weightUnit.symbol)")
                    .font(.caption.weight(.bold)).foregroundStyle(Color.hstPrimary(0.7))
                    .frame(maxWidth: .infinity, alignment: .trailing)
            }
        } else if chart == "ciclo" {
            BarsChartView(
                values: cycleValues(quest: quest),
                labels: app.sessions.map { session in session.isBoss ? "RM" : "\(session.step + 1)" }
            )
        } else {
            let activity = HSTLogic.activityProgress(quest: quest)
            let week = HSTLogic.weekChartValues(
                completed: quest.progress.completed,
                currentFraction: activity.currentFraction
            )
            // Iniciales de día en el idioma elegido (domingo primero),
            // calculadas fuera del ViewBuilder: una asignación suelta
            // dentro se interpreta como vista «()» y Xcode falla con
            // «Type '()' cannot conform to 'View'».
            let letters = weekdayLetters()
            BarsChartView(
                values: week.map { $0.barValue },
                labels: week.map { letters[$0.weekday - 1] },
                kinds: week.map { $0.kind }
            )
            HStack(spacing: 6) {
                Spacer()
                legendDot(color: .orange, text: "Sesión")
                legendDot(color: .teal, text: "Descanso")
                legendDot(color: .purple, text: "Fin de semana")
                Spacer()
            }
            .font(.caption2.weight(.semibold))
            .foregroundStyle(Color.hstPrimary(0.6))
        }
    }

    /// Iniciales de día (domingo primero) en el idioma elegido.
    private func weekdayLetters() -> [String] {
        let formatter = DateFormatter()
        formatter.locale = .app
        return formatter.veryShortWeekdaySymbols
            ?? ["D", "L", "M", "X", "J", "V", "S"]
    }

    /// Barras del ciclo: completada entera y la sesión en curso por
    /// su fracción de series, para que se mueva con cada «Hecha».
    private func cycleValues(quest: QuestState) -> [Double] {
        let activity = HSTLogic.activityProgress(quest: quest)
        let sessions = app.sessions
        return sessions.map { session in
            if quest.progress.completed[String(session.idx)] != nil { return 1 }
            return session.idx == activity.currentIdx ? activity.currentFraction : 0
        }
    }

    /// Gráfico de barras con Swift Charts, el componente del sistema:
    /// animación, ejes y accesibilidad de Apple en vez de rectángulos
    /// dibujados a mano. Solo para Semana y Ciclo; Peso usa la curva
    /// compartida con Héroe.
    private func legendDot(color: Color, text: LocalizedStringKey) -> some View {
        HStack(spacing: 4) {
            Circle().fill(color).frame(width: 8, height: 8)
            Text(text)
        }
        .padding(.leading, 10)
    }
}

/// Barras Semana/Ciclo con estado de animación propio: como el
/// padre recrea la vista con .id(chart) al cambiar de pestaña,
/// cada gráfico nace sin animar y crece de nuevo, igual que Peso.
/// Antes el flag vivía en MapaView y solo animaba al cargar.
private struct BarsChartView: View {
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var chartAnimated = false
    let values: [Double]
    let labels: [String]
    var kinds: [String] = []

    private func barStyle(index: Int, minValue: Double) -> AnyShapeStyle {
        let kind = kinds.indices.contains(index) ? kinds[index] : "session"
        switch kind {
        case "rest":
            return AnyShapeStyle(LinearGradient(colors: [.teal, .green], startPoint: .bottom, endPoint: .top))
        case "weekend":
            return AnyShapeStyle(LinearGradient(colors: [.purple, .indigo], startPoint: .bottom, endPoint: .top))
        default:
            return values[index] > minValue
                ? AnyShapeStyle(LinearGradient(colors: [.orange, .pink], startPoint: .bottom, endPoint: .top))
                : AnyShapeStyle(Color.hstPrimary(0.16))
        }
    }


    var body: some View {
        let minValue = 0.0
        let maxValue = max(values.max() ?? 1, minValue + 0.001)
        return Chart {
            ForEach(values.indices, id: \.self) { index in
                // Eje X categórico (una banda por columna, como la
                // web): con x numérico continuo, width .ratio no
                // tiene banda de referencia y las barras quedan
                // invisibles aunque haya datos. La categoría es el
                // índice como texto, único aunque la etiqueta se
                // repita; el eje pinta labels[index].
                BarMark(
                    x: .value("Posición", String(index)),
                    yStart: .value("Base", minValue),
                    yEnd: .value("Valor", chartAnimated ? max(values[index], minValue) : minValue),
                    width: .ratio(0.62)
                )
                .foregroundStyle(barStyle(index: index, minValue: minValue))
                .cornerRadius(6)
            }
        }
        .chartYScale(domain: minValue...maxValue)
        .chartYAxis(.hidden)
        .chartXAxis {
            AxisMarks(values: values.indices.map { String($0) }) { value in
                AxisValueLabel {
                    if let key = value.as(String.self), let index = Int(key),
                       labels.indices.contains(index) {
                        Text(labels[index])
                            .font(.caption2.weight(.bold))
                            .foregroundStyle(Color.hstPrimary(0.6))
                    }
                }
            }
        }
        .frame(height: 118)
        // Las marcas crecen con spring acotado al Chart; el layout
        // de la tarjeta de cristal no se anima.
        .animation(AppMotion.chart(reduceMotion: reduceMotion), value: chartAnimated)
        .onAppear {
            withAnimation(AppMotion.chart(reduceMotion: reduceMotion)) {
                chartAnimated = true
            }
        }
        .accessibilityLabel("Gráfico de actividad")
    }
}

extension MapaView {
    private func regenCard(quest: QuestState) -> some View {
        let status = HSTLogic.regenStatus(regenStart: quest.regenStart, decond: quest.profile.decond)
        return GlassCard {
            VStack(alignment: .leading, spacing: 10) {
                Eyebrow(text: String(localized: "Regeneración", bundle: app.localizedBundle, locale: app.locale))
                Text(status?.done == true
                    ? "Descanso completado. El siguiente ciclo te espera, más arriba."
                    : "Quedan \(status?.left ?? quest.profile.decond) días de descanso total.")
                    .font(.headline).foregroundStyle(Color.hstPrimary)
                GradientBar(fraction: status?.pct ?? 0)
                Text("Al volver: +\(app.weightUnit.format(kg: 2.5, locale: app.locale)) \(app.weightUnit.symbol) tren superior, +\(app.weightUnit.format(kg: 5, locale: app.locale)) \(app.weightUnit.symbol) tren inferior sobre tus máximos.")
                    .font(.subheadline).foregroundStyle(Color.hstPrimary(0.7))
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
                        "¿Terminar la regeneración antes de tiempo y empezar el ciclo \(quest.profile.cycle + 1) con +\(app.weightUnit.format(kg: 2.5, locale: app.locale))/\(app.weightUnit.format(kg: 5, locale: app.locale)) \(app.weightUnit.symbol)?",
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
                title: String(localized: "Bloque \(block + 1)", bundle: app.localizedBundle, locale: app.locale),
                tag: "\(sessions.first?.label ?? "") · \(doneInBlock)/6"
            )
            // Sin GlassEffectContainer en la lista larga: el
            // contenedor fusiona/morfea cristales cercanos y en
            // una lista con scroll recalculaba cada fila por
            // frame. Cada fila conserva su glassEffect propio.
            VStack(spacing: 10) {
                    ForEach(HSTLogic.mapPath(profile: quest.profile, startDate: HSTLogic.cycleStartDate(quest: quest), completed: quest.progress.completed, locale: app.locale).filter { $0.block == block }) { item in
                        switch item {
                        case .session(let session, let date):
                            Button {
                                sessionDetent = .large
                                selectedSession = session
                            } label: {
                                sessionRow(session: session, date: date, quest: quest)
                            }
                            .buttonStyle(.plain)
                        case .rest(_, _, let weekend, let date, let endDate):
                            restRow(weekend: weekend, date: date, endDate: endDate)
                        }
                    }
            }
        }
    }

    /// Día libre del método en el sendero: descanso o fin de
    /// semana, solo visual. No es sesión, no da XP y no se toca.
    /// Fecha corta local (lun 5 ene) desde la clave YYYY-MM-DD.
    private func fmtDate(_ key: String) -> String {
        HSTLogic.formatCalendarDate(key)
    }

    private func fmtRange(_ start: String, _ end: String) -> String {
        start == end ? fmtDate(start) : "\(fmtDate(start)) – \(fmtDate(end))"
    }

    private func restRow(weekend: Bool, date: String, endDate: String) -> some View {
        let detail = weekend
            ? String(localized: "Cardio, estiramientos, ejercicio suave o descanso", bundle: app.localizedBundle, locale: app.locale)
            : String(localized: "Día libre · Cardio, estiramientos, ejercicio suave o descanso", bundle: app.localizedBundle, locale: app.locale)
        return HStack(spacing: 14) {
            Image(systemName: weekend ? "sun.max" : "moon.zzz")
                .font(.headline.weight(.bold))
                .foregroundStyle(weekend ? Color.hstAccent : Color.teal)
                .frame(width: 44, height: 44)
                .glassEffect(.regular, in: .circle)
            VStack(alignment: .leading, spacing: 2) {
                Text(weekend
                    ? String(localized: "Fin de semana", bundle: app.localizedBundle, locale: app.locale)
                    : String(localized: "Descanso", bundle: app.localizedBundle, locale: app.locale))
                    .font(.headline.weight(.bold)).foregroundStyle(Color.hstPrimary)
                Text("\(fmtRange(date, endDate)) · \(detail)")
                    .font(.subheadline).foregroundStyle(Color.hstPrimary(0.68))
            }
            Spacer()
            Text(String(localized: "Libre", bundle: app.localizedBundle, locale: app.locale))
                .font(.caption.weight(.heavy)).tracking(1)
                .foregroundStyle(Color.hstPrimary(0.55))
        }
        .padding(.horizontal, 16).padding(.vertical, 10)
        .glassEffect(.regular, in: .rect(cornerRadius: 24))
        .accessibilityLabel(weekend
            ? String(localized: "Fin de semana. Cardio, estiramientos, ejercicio suave o descanso.", bundle: app.localizedBundle, locale: app.locale)
            : String(localized: "Descanso. Día libre: Cardio, estiramientos, ejercicio suave o descanso, sin cargar peso.", bundle: app.localizedBundle, locale: app.locale))
    }

    private func sessionRow(session: HSTLogic.Session, date: String, quest: QuestState) -> some View {
        let done = quest.progress.completed[String(session.idx)] != nil
        let current = quest.phase == "training" && quest.progress.current == session.idx
        let schedule = current ? HSTLogic.sessionSchedule(quest: quest, locale: app.locale) : nil
        let scheduleText: String = schedule?.locked == true
            ? String(localized: "Bloqueada hasta el \(fmtDate(date))", bundle: app.localizedBundle, locale: app.locale)
            : schedule?.overdue == true
                ? String(localized: "Atrasada desde el \(fmtDate(date)) · disponible", bundle: app.localizedBundle, locale: app.locale)
                : current
                    ? String(localized: "Hoy · disponible", bundle: app.localizedBundle, locale: app.locale)
                    : ""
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
                .foregroundStyle(done || current ? .white : Color.hstPrimary(0.85))
            }
            .frame(width: 52, height: 52)
            .glassEffect(
                done || current ? .regular.tint(.orange).interactive() : .regular.interactive(),
                in: .circle
            )
            .overlay {
                // Pulso de la sesión actual como la web: anillo
                // visual fuera del cristal, sin cambiar su frame.
                if current, !reduceMotion {
                    Circle()
                        .stroke(Color.orange.opacity(currentPulse ? 0 : 0.45), lineWidth: 2)
                        .scaleEffect(currentPulse ? 1.28 : 1)
                        .allowsHitTesting(false)
                }
            }
            .onAppear {
                guard current, !reduceMotion, !currentPulse else { return }
                withAnimation(.easeOut(duration: 1.8).repeatForever(autoreverses: false)) {
                    currentPulse = true
                }
            }
            VStack(alignment: .leading, spacing: 2) {
                Text(session.isBoss ? session.boss : String(localized: "Sesión \(session.step + 1) de 6", bundle: app.localizedBundle, locale: app.locale))
                    .font(.headline.weight(.bold)).foregroundStyle(Color.hstPrimary)
                Text("\(fmtDate(date)) · \(session.reps) repeticiones · escalera al \(HSTLogic.fmt(session.pct, locale: app.locale))%\(scheduleText.isEmpty ? "" : " · \(scheduleText)")")
                    .font(.subheadline).foregroundStyle(Color.hstPrimary(0.68))
            }
            Spacer()
            Text("\(HSTLogic.fmt(session.pct, locale: app.locale))%")
                .font(.headline.weight(.black))
                .foregroundStyle(current ? Color.hstAccent : Color.hstPrimary(0.55))
        }
        .padding(.horizontal, 16).padding(.vertical, 12)
        .glassEffect(
            current ? .regular.tint(.orange.opacity(0.35)) : .regular,
            in: .rect(cornerRadius: 24)
        )
        .accessibilityLabel(
            "Sesión \(session.step + 1) de 6, \(HSTLogic.fmt(session.pct, locale: app.locale))%\(done ? String(localized: ", completada", bundle: app.localizedBundle, locale: app.locale) : "")\(current ? String(localized: ", sesión de hoy", bundle: app.localizedBundle, locale: app.locale) : "")"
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
                LazyVStack(alignment: .leading, spacing: 16) {
                    Eyebrow(text: String(localized: "Bloque \(session.block + 1) · \(session.label)", bundle: app.localizedBundle, locale: app.locale))
                        .padding(.top, 4)
                    Text(session.isBoss ? session.boss : String(localized: "Sesión \(session.step + 1) de 6", bundle: app.localizedBundle, locale: app.locale))
                        .font(.largeTitle.weight(.black)).foregroundStyle(Color.hstPrimary)
                        .padding(.top, 6)
                    Text("\(session.reps) repeticiones por serie · escalera al \(HSTLogic.fmt(session.pct, locale: app.locale))% de tu \(session.reps)RM")
                        .foregroundStyle(Color.hstPrimary(0.78))
                    if let completed {
                        TagPill(text: String(localized: "Completada · +\(completed.xp) XP", bundle: app.localizedBundle, locale: app.locale))
                    }
                    if let quest {
                        ForEach(orderedExercises(quest.exercises)) { exercise in
                            GlassCard {
                                HStack {
                                    VStack(alignment: .leading, spacing: 2) {
                                        Text(exercise.name)
                                            .font(.headline.weight(.bold)).foregroundStyle(Color.hstPrimary)
                                        Text("\(exercise.sets) serie\(exercise.sets > 1 ? "s" : "") × \(session.reps)")
                                            .font(.caption).foregroundStyle(Color.hstPrimary(0.62))
                                    }
                                    Spacer()
                                    Text("\(app.weightUnit.format(kg: HSTLogic.kg(for: exercise, session: session), locale: app.locale)) \(app.weightUnit.symbol)")
                                        .font(.title3.weight(.black)).foregroundStyle(Color.hstAccent)
                                }
                            }
                        }
                    }
                    if completed != nil {
                        GlassCard {
                            VStack(alignment: .leading, spacing: 12) {
                                Eyebrow(text: String(localized: "Foto de progreso", bundle: app.localizedBundle, locale: app.locale))
                                ProgressPhotoCaptureView(
                                    session: session,
                                    existingPhoto: existingPhoto
                                )
                            }
                        }
                    }
                }
                .pageMargin()
                .padding(.top, 24)
                .padding(.bottom, 24)
            }
        }
        // Asa de arrastre del sistema: la rayita arriba avisa de que
        // la hoja se cierra arrastrando hacia abajo. Abre en grande
        // y puede bajarse al detent medio antes de cerrarse.
        .presentationDetents([.medium, .large], selection: $sessionDetent)
        .presentationDragIndicator(.visible)
    }
}
