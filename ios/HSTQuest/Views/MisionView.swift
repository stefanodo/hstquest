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
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .pageMargin()
                    .pageEntrance()
                    .padding(.top, 20)
                    .padding(.bottom, 44)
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
                    Eyebrow(text: String(localized: "Misión", bundle: app.localizedBundle, locale: app.locale))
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
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    // Titular de sesión: escala con Dynamic Type del usuario.
    @ScaledMetric(relativeTo: .largeTitle) private var displaySize: CGFloat = 44
    var quest: QuestState
    var session: HSTLogic.Session
    var onComplete: (MissionCelebration) -> Void
    /// Descanso HST de 3 minutos al completar una serie.
    @State private var restEndsAt: Date?
    @State private var restPausedLeft: TimeInterval?
    @State private var restNow = Date()
    @State private var restExerciseId: String?
    /// Descanso elegido (3 min por defecto), ajustable al vuelo y
    /// guardado como preferencia en este iPhone.
    @AppStorage("hst-quest:rest-seconds") private var restDuration: Double = 180
    /// Arrastre para reordenar, como en web: la tarjeta agarrada
    /// se atenúa y un hueco resaltado marca entre qué dos cajas
    /// caerá al soltar (también inicio y final). El orden solo
    /// cambia al soltar, por inserción, nunca por intercambio.
    @State private var dragExerciseId: String?
    @State private var dropGap: Int?
    // Marcos de tarjeta en una caja NO observable: onGeometryChange
    // dispara al hacer scroll y escribirlos en @State invalidaba
    // toda la misión en cada frame, recalculando cada cristal
    // («glassEffect() tried to update multiple times per frame»).
    // Solo se leen al arrastrar; no deben repintar nada.
    @State private var frameStore = CardFrameStore()
    @State private var dragStartFrames: [String: CGRect] = [:]

    private var ordered: [Exercise] {
        orderedExercises(quest.exercises)
    }

    /// Hueco destino según la posición del dedo: la mitad
    /// superior de cada caja abre el hueco antes de ella y la
    /// inferior después, igual que web. Se calcula sobre los
    /// marcos capturados al empezar el arrastre para que el
    /// propio indicador no desplace el cálculo.
    private func updateDropGap(fingerY: CGFloat) {
        let frames = dragStartFrames.isEmpty ? frameStore.frames : dragStartFrames
        var gap = 0
        for exercise in ordered {
            if let frame = frames[exercise.id], fingerY > frame.midY {
                gap += 1
            }
        }
        if gap != dropGap {
            // Sin spring de layout: animar la inserción del
            // indicador desplaza todas las tarjetas de cristal
            // bajo él frame a frame. Solo fundido del indicador.
            withAnimation(AppMotion.fade(reduceMotion: reduceMotion) ?? .easeInOut(duration: 0.15)) {
                dropGap = gap
            }
        }
    }

    private func dragChanged(id: String, fingerY: CGFloat) {
        if dragExerciseId != id {
            dragExerciseId = id
            dragStartFrames = frameStore.frames
        }
        updateDropGap(fingerY: fingerY)
    }

    private func dragEnded(id: String) {
        if let gap = dropGap {
            app.insertExercise(id: id, gap: gap)
        }
        withAnimation(AppMotion.fade(reduceMotion: reduceMotion) ?? .easeInOut(duration: 0.15)) {
            dragExerciseId = nil
            dropGap = nil
        }
        dragStartFrames = [:]
    }

    /// Línea ámbar en el hueco abierto entre las dos cajas
    /// destino, espejo del `drop-before`/`drop-after` de web.
    private var insertionIndicator: some View {
        Capsule()
            .fill(Color.hstAccent)
            .frame(height: 4)
            .frame(maxWidth: .infinity)
            .padding(.vertical, 22)
            .transition(.opacity)
            .accessibilityHidden(true)
    }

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
        session.isBoss
            ? session.boss
            : String(localized: "Sesión \(session.step + 1)", bundle: app.localizedBundle, locale: app.locale)
    }

    private var subtitle: String {
        var text = String(localized: "\(session.reps) repeticiones por serie · escalera al \(HSTLogic.fmt(session.pct, locale: app.locale))% de tu \(session.reps)RM", bundle: app.localizedBundle, locale: app.locale)
        if session.negatives {
            text += String(localized: " · solo fase excéntrica, baja lento", bundle: app.localizedBundle, locale: app.locale)
        }
        return text
    }

    private var completeTitle: String {
        let action: String = session.isBoss
            ? String(localized: "Derrotar al jefe", bundle: app.localizedBundle, locale: app.locale)
            : String(localized: "Completar misión", bundle: app.localizedBundle, locale: app.locale)
        return String(localized: "\(action) · +\(HSTLogic.xp(for: session)) XP", bundle: app.localizedBundle, locale: app.locale)
    }

    private var schedule: HSTLogic.SessionSchedule? {
        HSTLogic.sessionSchedule(quest: quest, locale: app.locale)
    }

    private var sessionLocked: Bool { schedule?.locked == true }

    private var plannedText: String {
        guard let schedule else { return "" }
        return HSTLogic.formatCalendarDate(schedule.plannedDate, style: .long)
    }

    private var progressFraction: Double {
        totalSets > 0 ? Double(doneSets) / Double(totalSets) : 0
    }

    var body: some View {
        Eyebrow(text: String(localized: "Misión del día · Bloque \(session.block + 1) · \(HSTLogic.modeLabel(boostPercent: app.quest?.profile.boostPercent))", bundle: app.localizedBundle, locale: app.locale))
        Text(title)
            .font(.system(size: displaySize, weight: .black)).foregroundStyle(Color.hstPrimary)
        Text(subtitle)
            .font(.body).foregroundStyle(Color.hstPrimary(0.78))
        VStack(alignment: .leading, spacing: 8) {
            GradientBar(fraction: progressFraction)
            Text("\(doneSets) de \(totalSets) series hechas")
                .font(.caption.weight(.bold)).foregroundStyle(Color.hstPrimary(0.65))
        }
        if sessionLocked || schedule?.overdue == true {
            GlassCard {
                VStack(alignment: .leading, spacing: 8) {
                    Eyebrow(text: sessionLocked
                        ? String(localized: "Sesión bloqueada hasta el \(plannedText)", bundle: app.localizedBundle, locale: app.locale)
                        : String(localized: "Sesión atrasada desde el \(plannedText)", bundle: app.localizedBundle, locale: app.locale))
                    Text(sessionLocked
                        ? String(localized: "Hoy es día de recuperación. La sesión se desbloquea el \(plannedText); hasta entonces no se marcan series.", bundle: app.localizedBundle, locale: app.locale)
                        : String(localized: "Sigue disponible: termínala cuando puedas y el calendario se recalcula desde hoy.", bundle: app.localizedBundle, locale: app.locale))
                        .font(.subheadline).foregroundStyle(Color.hstPrimary(0.78))
                }
            }
        }
        // Anillos de Actividad en tiempo real: cada «Hecha» los
        // mueve al instante, sin esperar a completar la sesión.
        GlassCard {
            VStack(alignment: .leading, spacing: 12) {
                Eyebrow(text: String(localized: "Actividad", bundle: app.localizedBundle, locale: app.locale))
                ActivityRingsView(quest: quest, compact: true)
            }
        }
        VStack(alignment: .leading, spacing: 16) {
        ForEach(Array(ordered.enumerated()), id: \.element.id) { index, exercise in
            if dragExerciseId != nil, dropGap == index {
                insertionIndicator
            }
            // Descanso justo encima del ejercicio activo, entre el
            // anterior y este, visible sin scroll al principio.
            if restExerciseId == exercise.id, restEndsAt != nil || restPausedLeft != nil {
                // Solo fundido, como la píldora de guardado:
                // desplazar cristal con .move lo hace nacer con
                // altura cero y ensucia la consola de Xcode.
                restTimerCard
                    .transition(.opacity)
            }
            ExerciseMissionCard(
                exercise: exercise,
                session: session,
                checks: checks[exercise.id]
                    ?? Array(repeating: false, count: exercise.sets),
                // Mientras el descanso cuenta (también en pausa),
                // los Hecha restantes de este ejercicio quedan
                // bloqueados; al terminar o cancelar se habilita
                // solo la siguiente serie, secuencialmente.
                restBlocking: restExerciseId == exercise.id
                    && (restPausedLeft != nil || restLeft > 0),
                sessionLocked: sessionLocked
            , isDragging: dragExerciseId == exercise.id
            , onDragChanged: { fingerY in
                dragChanged(id: exercise.id, fingerY: fingerY)
            }
            , onDragEnded: {
                dragEnded(id: exercise.id)
            }
            , onReset: {
                // Reset al estado 0: cronómetro fuera y secuencial
                // desbloqueado desde la Serie 1.
                withAnimation(AppMotion.fade(reduceMotion: reduceMotion) ?? .easeInOut(duration: 0.2)) {
                    if restExerciseId == exercise.id {
                        restExerciseId = nil
                        restPausedLeft = nil
                        restEndsAt = nil
                    }
                }
            }, onSetUndone: {
                // Deshacer la última marcada: descanso fuera, sin
                // tocar el resto del comportamiento del cronómetro.
                withAnimation(AppMotion.fade(reduceMotion: reduceMotion) ?? .easeInOut(duration: 0.2)) {
                    if restExerciseId == exercise.id {
                        restExerciseId = nil
                        restPausedLeft = nil
                        restEndsAt = nil
                    }
                }
            }) { exerciseComplete in
                // Descanso solo entre series del ejercicio activo:
                // tras la última serie se detiene y se oculta.
                withAnimation(AppMotion.fade(reduceMotion: reduceMotion) ?? .easeInOut(duration: 0.2)) {
                    if exerciseComplete {
                        restExerciseId = nil
                        restPausedLeft = nil
                        restEndsAt = nil
                    } else {
                        restExerciseId = exercise.id
                        restPausedLeft = nil
                        restEndsAt = Date().addingTimeInterval(restDuration)
                        restNow = Date()
                    }
                }
            }
            .onGeometryChange(for: CGRect.self) { proxy in
                proxy.frame(in: .named("misionExercises"))
            } action: { frame in
                frameStore.frames[exercise.id] = frame
            }
        }
            if dragExerciseId != nil, dropGap == ordered.count {
                insertionIndicator
            }
        }
        .coordinateSpace(name: "misionExercises")
        .sensoryFeedback(.selection, trigger: dropGap)
        Text("Si una máquina está ocupada, arrastra el ejercicio desde las tres rayas y sigue con otro: no pierdes series y el orden queda para el próximo día.")
            .font(.footnote).foregroundStyle(Color.hstPrimary(0.6))
            .frame(maxWidth: .infinity)
            .multilineTextAlignment(.center)
        ShareRoutineView()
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
        .disabled(sessionLocked || doneSets < totalSets)
        .opacity(sessionLocked || doneSets < totalSets ? 0.55 : 1)
        Text("Marca cada serie al terminarla; se guarda en tu cuenta aunque cierres la app.")
            .font(.footnote).foregroundStyle(Color.hstPrimary(0.6))
            .frame(maxWidth: .infinity)
            .multilineTextAlignment(.center)
    }

    private var restLeft: TimeInterval {
        if let restPausedLeft { return restPausedLeft }
        guard let restEndsAt else { return 0 }
        return max(0, restEndsAt.timeIntervalSince(restNow))
    }

    private var restClock: String {
        let seconds = Int(restLeft.rounded(.up))
        return String(format: "%d:%02d", seconds / 60, seconds % 60)
    }

    private var restTimerCard: some View {
        GlassCard {
            VStack(alignment: .leading, spacing: 10) {
                Eyebrow(text: String(localized: "Descanso entre series", bundle: app.localizedBundle, locale: app.locale))
                Text(restLeft <= 0 ? String(localized: "A por la siguiente", bundle: app.localizedBundle, locale: app.locale) : restClock)
                    .font(.system(size: displaySize, weight: .black)).foregroundStyle(Color.hstPrimary)
                GradientBar(fraction: restDuration > 0 ? min(1, max(0, (restDuration - restLeft) / restDuration)) : 0, animated: false)
                HStack(spacing: 10) {
                    if restLeft > 0 {
                        Button(restPausedLeft == nil ? "Pausar" : "Seguir") {
                            if let paused = restPausedLeft {
                                restEndsAt = Date().addingTimeInterval(paused)
                                restPausedLeft = nil
                            } else {
                                restPausedLeft = restLeft
                                restEndsAt = nil
                            }
                        }
                        .buttonStyle(.glass)
                    }
                    Button("Cancelar") {
                        withAnimation(AppMotion.fade(reduceMotion: reduceMotion)) { restExerciseId = nil }
                        restEndsAt = nil
                        restPausedLeft = nil
                    }
                    .buttonStyle(.glass)
                }
            // Presets en píldora y una línea: sin fijar la
            // línea, «1 min» partía en dos y el cristal salía
            // como círculo alto (captura de Stefano, 1 ene
            // 2027), mientras «+30 s» iba en píldora.
            HStack(spacing: 6) {
                ForEach([60.0, 120.0, 180.0, 300.0], id: \.self) { seconds in
                    Button {
                        restDuration = seconds
                        restPausedLeft = nil
                        restEndsAt = Date().addingTimeInterval(seconds)
                        restNow = Date()
                    } label: {
                        presetLabel("\(Int(seconds / 60)) min")
                    }
                    .buttonStyle(.glass)
                    .tint(restDuration == seconds ? .orange : nil)
                }
                Button { adjustRest(-30) } label: { presetLabel("−30 s") }
                    .buttonStyle(.glass)
                Button { adjustRest(30) } label: { presetLabel("+30 s") }
                    .buttonStyle(.glass)
            }
            }
        }
        .onReceive(Timer.publish(every: 0.25, on: .main, in: .common).autoconnect()) { now in
            if restEndsAt != nil { restNow = now }
        }
    }

    private func presetLabel(_ text: String) -> some View {
        Text(text)
            .font(.footnote.weight(.semibold))
            .lineLimit(1)
            .minimumScaleFactor(0.8)
            .frame(maxWidth: .infinity, minHeight: 30)
    }

    private func adjustRest(_ delta: TimeInterval) {
        let next = min(900, max(0, restLeft + delta))
        if restPausedLeft != nil {
            restPausedLeft = next
        } else {
            restEndsAt = Date().addingTimeInterval(next)
            restNow = Date()
        }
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

/// Caja de marcos de tarjeta sin observación: escribir aquí no
/// invalida ninguna vista (ver MissionContentView.frameStore).
final class CardFrameStore {
    var frames: [String: CGRect] = [:]
}

/// Tarjeta de un ejercicio con sus kilos y botones de serie.
struct ExerciseMissionCard: View {
    @Environment(AppState.self) private var app
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    var exercise: Exercise
    var session: HSTLogic.Session
    var checks: [Bool]
    var restBlocking: Bool = false
    var sessionLocked: Bool = false
    var isDragging: Bool = false
    var onDragChanged: (CGFloat) -> Void = { _ in }
    var onDragEnded: () -> Void = {}
    var onReset: () -> Void = {}
    var onSetUndone: () -> Void = {}
    var onSetCompleted: (Bool) -> Void = { _ in }

    private var groupText: String {
        let group: String = exercise.group == "upper"
            ? String(localized: "Tren superior", bundle: app.localizedBundle, locale: app.locale)
            : String(localized: "Tren inferior", bundle: app.localizedBundle, locale: app.locale)
        let series: String = exercise.sets > 1
            ? String(localized: "series", bundle: app.localizedBundle, locale: app.locale)
            : String(localized: "serie", bundle: app.localizedBundle, locale: app.locale)
        return String(localized: "\(group) · \(exercise.sets) \(series) × \(session.reps)", bundle: app.localizedBundle, locale: app.locale)
    }

    private var rmText: String {
        let rm: Double = HSTLogic.rm(of: exercise, reps: session.reps)
        return String(localized: "\(session.reps)RM \(app.weightUnit.format(kg: rm, locale: app.locale)) \(app.weightUnit.symbol)", bundle: app.localizedBundle, locale: app.locale)
    }

    private var kgText: String {
        app.weightUnit.format(kg: HSTLogic.kg(for: exercise, session: session), locale: app.locale)
    }

    var body: some View {
        GlassCard(contentPadding: EdgeInsets(top: 20, leading: 20, bottom: 20, trailing: 0)) {
            HStack(spacing: 16) {
              VStack(alignment: .leading, spacing: 14) {
                header
                GlassEffectContainer(spacing: 10) {
                    HStack(spacing: 10) {
                        ForEach(0..<exercise.sets, id: \.self) { index in
                            SetToggleButton(
                                done: index < checks.count && checks[index],
                                locked: isLocked(index),
                                pending: app.isSetPending(
                                    session: session.idx,
                                    exerciseId: exercise.id,
                                    setIndex: index
                                ),
                                index: index
                            ) {
                                if index < checks.count && checks[index] {
                                    // Deshacer la última marcada detiene
                                    // el descanso de este ejercicio.
                                    onSetUndone()
                                } else {
                                    let doneCount = checks.filter { $0 }.count + 1
                                    onSetCompleted(doneCount >= exercise.sets)
                                }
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
                if checks.contains(true) {
                    Button {
                        app.resetExercise(
                            session: session.idx,
                            exerciseId: exercise.id,
                            sets: exercise.sets
                        )
                        onReset()
                    } label: {
                        Label(
                            String(localized: "Reiniciar ejercicio", bundle: app.localizedBundle, locale: app.locale),
                            systemImage: "arrow.counterclockwise"
                        )
                        .font(.footnote.weight(.semibold))
                    }
                    .buttonStyle(.glass)
                    .controlSize(.small)
                    .disabled(sessionLocked)
                }
              }
              dragHandle
            }
        }
        // Como el `.dragging` de web: la caja agarrada se atenúa
        // mientras el hueco resaltado marca dónde caerá.
        .opacity(isDragging ? 0.55 : 1)
        .scaleEffect(isDragging && !reduceMotion ? 0.98 : 1)
    }

    /// Secuencial en ambos sentidos: marcar solo la primera
    /// serie pendiente (y ni esa mientras el descanso cuenta);
    /// deshacer solo la última marcada (3→2→1). Una Hecha con
    /// otra posterior marcada sigue viéndose Hecha pero
    /// bloqueada; deshacer todas es «Reiniciar ejercicio».
    private func isLocked(_ index: Int) -> Bool {
        if sessionLocked { return true }
        if index < checks.count && checks[index] {
            return ((index + 1)..<exercise.sets).contains {
                $0 < checks.count && checks[$0]
            }
        }
        var firstPending = exercise.sets
        for candidate in 0..<exercise.sets {
            if !(candidate < checks.count && checks[candidate]) {
                firstPending = candidate
                break
            }
        }
        return index != firstPending || restBlocking
    }

    /// Asa aprobada: sección derecha con separador fino y tres
    /// rayas claras; el resto de la caja no cambia. Arrastrar
    /// arriba/abajo reordena sin perder series.
    private var dragHandle: some View {
        // Solo las tres rayas agarran: el resto de la sección
        // derecha deja pasar el scroll normal sin reordenar.
        VStack(spacing: 7) {
            ForEach(0..<3, id: \.self) { _ in
                Capsule()
                    .fill(isDragging ? Color.hstAccent : Color.hstPrimary(0.22))
                    .frame(width: 24, height: 5)
            }
        }
        .frame(width: 44, height: 44) // área táctil mínima HIG
        .contentShape(Rectangle())
        .gesture(
            // La posición del dedo en el espacio de la lista
            // alimenta el hueco resaltado entre cajas; el orden
            // no cambia hasta soltar, igual que en web.
            DragGesture(minimumDistance: 8, coordinateSpace: .named("misionExercises"))
                .onChanged { value in
                    onDragChanged(value.location.y)
                }
                .onEnded { _ in onDragEnded() }
        )
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(Text("Arrastrar ejercicio para reordenar"))
        .accessibilityAction(named: Text("Subir ejercicio")) {
            app.moveExercise(id: exercise.id, delta: -1)
        }
        .accessibilityAction(named: Text("Bajar ejercicio")) {
            app.moveExercise(id: exercise.id, delta: 1)
        }
        // Franja de 68 hasta el borde derecho de la caja (la
        // tarjeta deja su padding derecho a cero): las rayas
        // (24) quedan centradas, 22 del divisor a las rayas y
        // 22 de las rayas al borde. Sin padding negativo: este
        // proponía tamaños inválidos al cristal de la tarjeta
        // («Invalid frame dimension», consola Xcode 1 ene 2027).
        .frame(width: 68)
        .frame(maxHeight: .infinity)
        .overlay(alignment: .leading) { Divider() }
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
                    .font(.largeTitle.weight(.black)).foregroundStyle(Color.hstAccent)
                Text(app.weightUnit.symbol).font(.headline.weight(.bold))
                    .foregroundStyle(Color.hstAccent.opacity(0.8))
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
    @Environment(AppState.self) private var app
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    var done: Bool
    var locked: Bool = false
    var pending: Bool
    var index: Int
    var action: () -> Void

    private var title: String {
        if pending { return String(localized: "Guardando…", bundle: app.localizedBundle, locale: app.locale) }
        return done
            ? String(localized: "Hecha", bundle: app.localizedBundle, locale: app.locale)
            : String(localized: "Serie \(index + 1)", bundle: app.localizedBundle, locale: app.locale)
    }

    private var icon: String {
        done ? "checkmark.circle.fill" : "circle"
    }

    private var accessibilityText: String {
        if pending { return String(localized: "Serie \(index + 1), guardando", bundle: app.localizedBundle, locale: app.locale) }
        return done
            ? String(localized: "Serie \(index + 1), hecha", bundle: app.localizedBundle, locale: app.locale)
            : String(localized: "Serie \(index + 1), pendiente", bundle: app.localizedBundle, locale: app.locale)
    }

    var body: some View {
        Button(action: action) {
            HStack(spacing: 7) {
                if pending {
                    ProgressView()
                        .controlSize(.small)
                        .tint(.orange)
                        .transition(.opacity)
                } else {
                    Image(systemName: icon)
                        .transition(.opacity)
                }
                Text(title)
                    // Una sola línea siempre: con .subheadline
                    // «Serie 2» partía en dos y el chip crecía.
                    .lineLimit(1)
                    .minimumScaleFactor(0.8)
                    .contentTransition(.opacity)
            }
            .font(.footnote.weight(.bold))
            .frame(maxWidth: .infinity, minHeight: 30) // el cristal del botón añade su padding: total táctil ≥44 HIG sin óvalo hinchado
            .animation(AppMotion.spring(response: 0.45, dampingFraction: 0.85, reduceMotion: reduceMotion), value: pending)
            .animation(AppMotion.spring(response: 0.45, dampingFraction: 0.85, reduceMotion: reduceMotion), value: done)
        }
        .buttonStyle(.glass)
        .tint(done ? Color.orange : nil)
        .disabled(locked)
        // Una Hecha bloqueada para deshacer sigue viéndose Hecha.
        .opacity(locked ? (done ? 0.82 : 0.38) : 1)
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
        if isDone { return String(localized: "Descanso completado", bundle: app.localizedBundle, locale: app.locale) }
        let left: Int = status?.left ?? quest.profile.decond
        return String(localized: "Quedan \(left) días", bundle: app.localizedBundle, locale: app.locale)
    }

    private var detail: String {
        String(localized: "Desacondicionamiento estratégico de \(quest.profile.decond) días. El siguiente ciclo empieza más arriba: +\(app.weightUnit.format(kg: 2.5, locale: app.locale)) \(app.weightUnit.symbol) tren superior, +\(app.weightUnit.format(kg: 5, locale: app.locale)) \(app.weightUnit.symbol) tren inferior.", bundle: app.localizedBundle, locale: app.locale)
    }

    private var startTitle: String {
        isDone
            ? String(localized: "Empezar el ciclo \(quest.profile.cycle + 1)", bundle: app.localizedBundle, locale: app.locale)
            : String(localized: "Aún regenerando…", bundle: app.localizedBundle, locale: app.locale)
    }

    var body: some View {
        GlassCard {
            VStack(alignment: .leading, spacing: 10) {
                Eyebrow(text: String(localized: "Regeneración", bundle: app.localizedBundle, locale: app.locale))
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

/// Celebración al completar: XP, Apple Health y foto de progreso.
struct CelebrationSheetView: View {
    @ScaledMetric(relativeTo: .largeTitle) private var iconSize: CGFloat = 54
    @Environment(AppState.self) private var app
    var celebration: MissionCelebration
    var onClose: () -> Void

    private var title: String {
        celebration.isBoss
            ? String(localized: "Jefe derrotado", bundle: app.localizedBundle, locale: app.locale)
            : String(localized: "Misión completada", bundle: app.localizedBundle, locale: app.locale)
    }

    private var icon: String {
        celebration.isBoss ? "crown.fill" : "bolt.fill"
    }

    private var detail: String {
        if celebration.isLast {
            let decond: Int = app.quest?.profile.decond ?? 12
            return String(localized: "Ciclo terminado. Empieza la regeneración: \(decond) días de descanso total.", bundle: app.localizedBundle, locale: app.locale)
        }
        if celebration.isBoss {
            return String(localized: "Has llegado a tu \(celebration.session.reps)RM. El siguiente bloque sube la apuesta.", bundle: app.localizedBundle, locale: app.locale)
        }
        return String(localized: "La escalera sube: la próxima sesión carga un escalón más.", bundle: app.localizedBundle, locale: app.locale)
    }

    private var healthFailed: Bool {
        if case .failed = celebration.health { return true }
        return false
    }

    private var healthSuccessText: String {
        celebration.health == .saved
            ? String(localized: "Entrenamiento guardado en Apple Health", bundle: app.localizedBundle, locale: app.locale)
            : String(localized: "Entrenamiento ya estaba en Apple Health, sin duplicar", bundle: app.localizedBundle, locale: app.locale)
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
                        .font(.system(size: iconSize)).foregroundStyle(Color.hstAccent)
                    Text(title)
                        .font(.largeTitle.weight(.black))
                        .foregroundStyle(Color.hstPrimary)
                        .multilineTextAlignment(.center)
                    Text("+\(celebration.xp) XP")
                        .font(.title.weight(.black)).foregroundStyle(Color.hstAccent)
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
                .pageMargin()
                .padding(.vertical, 24)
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
