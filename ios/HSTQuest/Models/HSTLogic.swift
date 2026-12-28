import Foundation

/// Lógica pura del método HST, espejo de src/lib/hst.ts (misma escalera,
/// mismos bloques, mismo XP). Sin red ni UI: testeable en HSTQuestTests.
enum HSTLogic {
    static let ladder = [70, 76, 82, 88, 94, 100]
    static let sessionsPerBlock = 6
    static let xpSession = 100
    static let xpBoss = 250

    struct Block: Equatable {
        var reps: Int
        var label: String
        var boss: String
        var negatives: Bool
    }

    struct Session: Equatable, Identifiable {
        var idx: Int
        var block: Int
        var reps: Int
        var label: String
        var boss: String
        var negatives: Bool
        var step: Int
        var pct: Int
        var isBoss: Bool { step == sessionsPerBlock - 1 }
        var id: Int { idx }
    }

    /// Etiquetas localizadas según el locale recibido; por defecto
    /// español, el idioma de desarrollo, para que la lógica pura y
    /// sus tests no dependan del idioma del dispositivo. La app
    /// pasa siempre `.app` (el idioma elegido en Ajustes).
    static func blocks(
        profile: Profile?, locale: Locale = Locale(identifier: "es_ES")
    ) -> [Block] {
        let reps = profile?.variant == "short" ? [10, 5] : [15, 10, 5]
        var out = reps.map {
            Block(
                reps: $0,
                label: String(
                    localized: "\($0) repeticiones",
                    bundle: .hstLocalized(for: locale), locale: locale
                ),
                boss: String(
                    localized: "Jefe \($0)RM",
                    bundle: .hstLocalized(for: locale), locale: locale
                ),
                negatives: false
            )
        }
        if profile?.negatives == true {
            out.append(Block(
                reps: 5,
                label: String(
                    localized: "Negativas excéntricas",
                    bundle: .hstLocalized(for: locale), locale: locale
                ),
                boss: String(
                    localized: "Jefe Negativas",
                    bundle: .hstLocalized(for: locale), locale: locale
                ),
                negatives: true
            ))
        }
        return out
    }

    static func sessions(
        profile: Profile?, locale: Locale = Locale(identifier: "es_ES")
    ) -> [Session] {
        var out: [Session] = []
        for (blockIndex, block) in blocks(profile: profile, locale: locale).enumerated() {
            for step in 0..<sessionsPerBlock {
                out.append(Session(
                    idx: out.count, block: blockIndex, reps: block.reps,
                    label: block.label, boss: block.boss, negatives: block.negatives,
                    step: step, pct: ladder[step]
                ))
            }
        }
        return out
    }

    static func rm(of exercise: Exercise, reps: Int) -> Double {
        reps == 15 ? exercise.rm15 : reps == 10 ? exercise.rm10 : exercise.rm5
    }

    /// Kilos de la sesión: % del RM redondeado a discos de 0,5 kg.
    static func kg(for exercise: Exercise, session: Session) -> Double {
        (rm(of: exercise, reps: session.reps) * Double(session.pct) / 100 * 2).rounded() / 2
    }

    static func xp(for session: Session) -> Int {
        session.isBoss ? xpBoss : xpSession
    }

    /// Nivel, XP dentro del nivel y XP que pide el nivel (espejo web).
    static func level(xp: Int) -> (level: Int, into: Int, need: Int) {
        var level = 1
        var acc = 0
        var need = 300
        while xp >= acc + need {
            acc += need
            level += 1
            need = Int((Double(need) * 1.35).rounded())
        }
        return (level, xp - acc, need)
    }

    /// Formato con el separador decimal del locale: en español
    /// 62.5 -> "62,5" (espejo de fmt), en inglés "62.5". Por
    /// defecto español, como el resto de la lógica pura.
    static func fmt(
        _ n: Double, locale: Locale = Locale(identifier: "es_ES")
    ) -> String {
        let rounded = (n * 10).rounded() / 10
        if rounded == rounded.rounded() { return String(Int(rounded)) }
        let separator = locale.identifier.hasPrefix("en") ? "." : ","
        return String(format: "%.1f", rounded)
            .replacingOccurrences(of: ".", with: separator)
    }

    static func parseDate(_ iso: String) -> Date? {
        let fractional = ISO8601DateFormatter()
        fractional.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
        if let date = fractional.date(from: iso) { return date }
        return ISO8601DateFormatter().date(from: iso)
    }

    /// Lunes de la semana de una fecha (espejo de weekKey).
    static func weekStart(_ date: Date, calendar: Calendar = .current) -> Date {
        let day = calendar.startOfDay(for: date)
        let weekday = calendar.component(.weekday, from: day) // 1 = domingo
        let sinceMonday = (weekday + 5) % 7
        return calendar.date(byAdding: .day, value: -sinceMonday, to: day) ?? day
    }

    /// Racha de semanas seguidas con al menos una sesión (espejo web).
    static func streakWeeks(completed: [String: CompletedSession], now: Date = Date()) -> Int {
        let weeks = Set(completed.values.compactMap { parseDate($0.date).map { weekStart($0) } })
        var cursor = weekStart(now)
        if !weeks.contains(cursor) {
            cursor = Calendar.current.date(byAdding: .day, value: -7, to: cursor) ?? cursor
        }
        var streak = 0
        while weeks.contains(cursor) {
            streak += 1
            guard let previous = Calendar.current.date(byAdding: .day, value: -7, to: cursor) else { break }
            cursor = previous
        }
        return streak
    }

    static func sessionsThisWeek(completed: [String: CompletedSession], now: Date = Date()) -> Int {
        let monday = weekStart(now)
        return completed.values.filter { entry in
            guard let date = parseDate(entry.date) else { return false }
            return weekStart(date) == monday
        }.count
    }

    /// Progreso de los anillos de Actividad en tiempo real (espejo
    /// de activityProgressOf en la web): cada serie marcada mueve
    /// los anillos al instante, sin esperar a completar la sesión.
    /// La sesión actual cuenta por la fracción de series hechas en
    /// ciclo y semana, y su XP se anticipa en proporción en el
    /// anillo de nivel con tope en el nivel actual: el XP real y el
    /// nivel solo cambian al completar. Solo suma fracción la
    /// sesión actual en entrenamiento y aún no completada, para no
    /// contar dos veces una sesión cuyos checks siguen guardados.
    /// Es presentación: no muta el estado ni toca el guardado.
    struct ActivityProgress: Equatable {
        var doneSets: Int
        var totalSets: Int
        var currentFraction: Double
        var currentIdx: Int?
        var completed: Int
        var totalSessions: Int
        var thisWeek: Int
        var level: Int
        var levelInto: Int
        var levelNeed: Int
        var cycleFraction: Double
        var weekFraction: Double
        var levelFraction: Double
    }

    static func activityProgress(quest: QuestState, now: Date = Date()) -> ActivityProgress {
        let all = sessions(profile: quest.profile)
        let completed = quest.progress.completed.count
        let week = sessionsThisWeek(completed: quest.progress.completed, now: now)
        let levelInfo = level(xp: quest.xp)
        var current: Session?
        if quest.phase == "training",
           all.indices.contains(quest.progress.current),
           quest.progress.completed[String(quest.progress.current)] == nil {
            current = all[quest.progress.current]
        }
        let totalSets = quest.exercises.reduce(0) { $0 + max(0, $1.sets) }
        var doneSets = 0
        if let current {
            let checks = quest.progress.checks[String(current.idx)] ?? [:]
            for exercise in quest.exercises {
                let marks = checks[exercise.id] ?? []
                doneSets += marks.prefix(max(0, exercise.sets)).filter { $0 }.count
            }
        }
        let currentFraction: Double = totalSets > 0
            ? min(1, Double(doneSets) / Double(totalSets)) : 0
        let cycleFraction: Double = all.isEmpty
            ? 0 : min(1, max(0, (Double(completed) + currentFraction) / Double(all.count)))
        let weekFraction: Double = min(1, max(0, (Double(week) + currentFraction) / 3))
        let pendingXP: Double = current.map { Double(xp(for: $0)) } ?? 0
        let levelFraction: Double = min(
            1,
            max(0, (Double(levelInfo.into) + currentFraction * pendingXP)
                / Double(max(1, levelInfo.need)))
        )
        return ActivityProgress(
            doneSets: doneSets,
            totalSets: totalSets,
            currentFraction: currentFraction,
            currentIdx: current?.idx,
            completed: completed,
            totalSessions: all.count,
            thisWeek: week,
            level: levelInfo.level,
            levelInto: levelInfo.into,
            levelNeed: levelInfo.need,
            cycleFraction: cycleFraction,
            weekFraction: weekFraction,
            levelFraction: levelFraction
        )
    }

    struct Medal: Equatable, Identifiable {
        var id: String
        var name: String
        var desc: String
        var got: Bool
        /// Fecha ISO en que se ganó, o nil si no se conoce.
        var earnedAt: String?
    }

    static let tonnageMedalKg = 10_000.0
    static let photoMedalCount = 6

    /// Kilos movidos en una sesión: series × repeticiones × kilos.
    static func tonnage(exercises: [Exercise], session: Session) -> Double {
        exercises.reduce(0) {
            $0 + Double(max(0, $1.sets) * session.reps) * kg(for: $1, session: session)
        }
    }

    /// Las doce medallas del héroe (espejo de medalsFor en la web).
    /// Una medalla registrada cuenta como ganada para siempre entre
    /// ciclos, con su fecha; sin fecha si ya estaba ganada antes
    /// del registro.
    static func medals(
        profile: Profile, completed: [String: CompletedSession], streak: Int,
        xp: Int = 0, photoCount: Int = 0, tonnageKg: Double = 0,
        earned: [String: MedalRecord] = [:],
        locale: Locale = Locale(identifier: "es_ES")
    ) -> [Medal] {
        let all = sessions(profile: profile)
        let done = completed.count
        let bosses = all.filter { $0.isBoss && completed[String($0.idx)] != nil }.count
        let fullBlock = blocks(profile: profile).indices.contains { block in
            all.filter { $0.block == block }.allSatisfy { completed[String($0.idx)] != nil }
        }
        var perWeek: [Date: Int] = [:]
        for entry in completed.values {
            if let date = parseDate(entry.date) {
                perWeek[weekStart(date), default: 0] += 1
            }
        }
        let negativesBlock = blocks(profile: profile).firstIndex { $0.negatives }
        let negativesDone = negativesBlock.map { block in
            all.filter { $0.block == block }.allSatisfy { completed[String($0.idx)] != nil }
        } ?? false
        let defs: [(id: String, name: String, desc: String, condition: Bool)] = [
            ("primera-mision", String(localized: "Primera misión", bundle: .hstLocalized(for: locale), locale: locale),
             String(localized: "Completa tu primera sesión", bundle: .hstLocalized(for: locale), locale: locale), done >= 1),
            ("cazajefes", String(localized: "Cazajefes", bundle: .hstLocalized(for: locale), locale: locale),
             String(localized: "Derrota a tu primer jefe RM", bundle: .hstLocalized(for: locale), locale: locale), bosses >= 1),
            ("escalera-perfecta", String(localized: "Escalera perfecta", bundle: .hstLocalized(for: locale), locale: locale),
             String(localized: "Completa un bloque entero de 6 sesiones", bundle: .hstLocalized(for: locale), locale: locale), fullBlock),
            ("en-racha", String(localized: "En racha", bundle: .hstLocalized(for: locale), locale: locale),
             String(localized: "Entrena 3 semanas seguidas", bundle: .hstLocalized(for: locale), locale: locale), streak >= 3),
            ("ciclo-completo", String(localized: "Ciclo completo", bundle: .hstLocalized(for: locale), locale: locale),
             String(localized: "Termina todas las sesiones del ciclo", bundle: .hstLocalized(for: locale), locale: locale), !all.isEmpty && done >= all.count),
            ("renacido", String(localized: "Renacido", bundle: .hstLocalized(for: locale), locale: locale),
             String(localized: "Empieza un segundo ciclo tras regenerar", bundle: .hstLocalized(for: locale), locale: locale), profile.cycle >= 2),
            ("semana-perfecta", String(localized: "Semana perfecta", bundle: .hstLocalized(for: locale), locale: locale),
             String(localized: "3 sesiones en una semana", bundle: .hstLocalized(for: locale), locale: locale), perWeek.values.contains { $0 >= 3 }),
            ("negativas-superadas", String(localized: "Negativas superadas", bundle: .hstLocalized(for: locale), locale: locale),
             String(localized: "Cierra el bloque excéntrico", bundle: .hstLocalized(for: locale), locale: locale), negativesDone),
            ("tonelaje", String(localized: "Tonelaje", bundle: .hstLocalized(for: locale), locale: locale),
             String(localized: "10.000 kg movidos", bundle: .hstLocalized(for: locale), locale: locale), tonnageKg >= tonnageMedalKg),
            ("archivo-vivo", String(localized: "Archivo vivo", bundle: .hstLocalized(for: locale), locale: locale),
             String(localized: "6 fotos de progreso", bundle: .hstLocalized(for: locale), locale: locale), photoCount >= photoMedalCount),
            ("nivel-10", String(localized: "Nivel 10", bundle: .hstLocalized(for: locale), locale: locale),
             String(localized: "Alcanza el nivel 10", bundle: .hstLocalized(for: locale), locale: locale), level(xp: xp).level >= 10),
            ("veterano", String(localized: "Veterano", bundle: .hstLocalized(for: locale), locale: locale),
             String(localized: "3 ciclos completados", bundle: .hstLocalized(for: locale), locale: locale), profile.cycle >= 4 || (profile.cycle == 3 && !all.isEmpty && done >= all.count)),
        ]
        return defs.map { def in
            Medal(
                id: def.id, name: def.name, desc: def.desc,
                got: def.condition || earned[def.id] != nil,
                earnedAt: earned[def.id]?.earnedAt
            )
        }
    }

    /// Registra las medallas cumplidas aún sin registro, con la
    /// fecha dada; con nil es el relleno al cargar un estado
    /// antiguo, sin inventar cuándo se ganaron (espejo web).
    static func recordMedals(
        _ medals: [Medal], earned: [String: MedalRecord], earnedAt: String?
    ) -> [String: MedalRecord] {
        var next = earned
        for medal in medals where medal.got && next[medal.id] == nil {
            next[medal.id] = MedalRecord(earnedAt: earnedAt)
        }
        return next
    }

    /// Soft reset (espejo de softResetState en la web): vuelta
    /// prístina al bloque 1 conservando héroe, configuración,
    /// ejercicios con series y máximos exactos y apariencia.
    /// Limpia ciclo, sesiones y series, XP (nivel, medallas y
    /// racha se derivan), peso e historial y regeneración. Las
    /// fotos de progreso se borran aparte en el servidor.
    static func softReset(quest: QuestState, now: Date = Date()) -> QuestState {
        var next = quest
        next.profile.cycle = 1
        next.progress = Progress(current: 0, completed: [:], checks: [:])
        next.xp = 0
        next.weightLogs = []
        next.phase = "training"
        next.regenStart = nil
        next.createdAt = ISO8601DateFormatter().string(from: now)
        // Medallas y tonelaje son progreso: el soft reset los borra.
        next.medals = [:]
        next.stats = QuestStats()
        return next
    }

    /// Estado de la regeneración: días restantes y % transcurrido.
    static func regenStatus(regenStart: String?, decond: Int, now: Date = Date())
        -> (total: Int, left: Int, pct: Double, done: Bool)? {
        guard let regenStart, let start = parseDate(regenStart) else { return nil }
        let total = min(14, max(9, decond))
        let end = start.addingTimeInterval(Double(total) * 86_400)
        let left = max(0, min(total, Int(ceil(end.timeIntervalSince(now) / 86_400))))
        let pct = min(1, max(0, 1 - end.timeIntervalSince(now) / (Double(total) * 86_400)))
        return (total, left, pct, left == 0)
    }

    // MARK: - HST Quest Plus (simulación freemium, espejo web)

    /// Precio propuesto de Plus y prueba: sin cobro real todavía.
    static let plusMonthlyEur = 5.99
    static let plusYearlyEur = 39.99
    static let plusTrialDays = 14

    /// Hay historia que guardar cuando el primer ciclo terminó:
    /// regeneración tras completarlo o ciclo 2 ya empezado.
    static func hasPlusHistory(cycle: Int, completed: Int, totalSessions: Int, phase: String) -> Bool {
        if cycle >= 2 { return true }
        return totalSessions > 0 && completed >= totalSessions && phase == "regen"
    }

    /// Distintivo Plus junto a la foto de perfil: solo quien es
    /// Plus lo lleva (en simulación, el modo "plus"); el usuario
    /// gratuito y la simulación apagada no llevan distintivo.
    static func isPlusMember(mode: String) -> Bool {
        mode == "plus"
    }

    /// Qué se ve de Plus según el modo local de simulación:
    /// "off" nada (como hoy), "plus" desbloqueado, "free" el corte
    /// solo si ya hay historia; sin historia, adelanto desbloqueado.
    static func plusAccess(mode: String, history: Bool) -> String {
        if mode == "off" { return "hidden" }
        if mode == "plus" { return "unlocked" }
        return history ? "locked" : "unlocked"
    }

    // MARK: - Extras Plus: temas, marcos, recordatorios e informe

    /// Temas cosméticos Plus; «amanecer» es el aspecto de siempre.
    static let plusThemes: [(id: String, name: String)] = [
        ("amanecer", "Amanecer"), ("oceano", "Océano"),
        ("violeta", "Violeta"), ("dorado", "Dorado"),
    ]
    /// Marcos de medalla Plus; «clasico» es el de siempre.
    static let plusMedalFrames: [(id: String, name: String)] = [
        ("clasico", "Clásico"), ("dorado", "Dorado"), ("neon", "Neón"),
    ]

    /// Tema que se pinta de verdad: sin Plus, el de siempre.
    static func effectivePlusTheme(mode: String, theme: String) -> String {
        isPlusMember(mode: mode) && plusThemes.contains { $0.id == theme }
            ? theme : "amanecer"
    }

    /// Marco que se pinta de verdad: sin Plus, el clásico.
    static func effectiveMedalFrame(mode: String, frame: String) -> String {
        isPlusMember(mode: mode) && plusMedalFrames.contains { $0.id == frame }
            ? frame : "clasico"
    }

    // MARK: - Modo entrenador Plus (espejo web)

    /// Propuesta de kilos del ciclo siguiente según cómo se cerró
    /// el anterior: perfecto (todas las sesiones y jefes RM) subida
    /// clásica +2,5/+5; sólido (≥85 % de sesiones) media subida;
    /// flojo, repetir máximos. Se enseña editable y solo se aplica
    /// si el usuario la confirma; el arranque gratuito no cambia.
    struct CoachLine: Equatable, Identifiable {
        var exercise: Exercise
        var proposed: Exercise
        var delta: Double
        var id: String { exercise.id }
    }

    struct CoachProposal: Equatable {
        var verdict: String // "perfecto" | "solido" | "flojo"
        var completed: Int
        var totalSessions: Int
        var bossesCompleted: Int
        var totalBosses: Int
        var reason: String
        var lines: [CoachLine]
    }

    static func coachProposal(
        exercises: [Exercise], completed: Int, totalSessions: Int,
        bossesCompleted: Int, totalBosses: Int
    ) -> CoachProposal {
        let ratio = totalSessions > 0 ? Double(completed) / Double(totalSessions) : 0
        let verdict: String
        if totalSessions > 0, completed >= totalSessions,
           bossesCompleted >= totalBosses {
            verdict = "perfecto"
        } else if ratio >= 0.85 {
            verdict = "solido"
        } else {
            verdict = "flojo"
        }
        let factor: Double = verdict == "perfecto" ? 1 : verdict == "solido" ? 0.5 : 0
        func roundKg(_ n: Double) -> Double { (n * 2).rounded() / 2 }
        let lines = exercises.map { exercise -> CoachLine in
            let delta = roundKg((exercise.group == "upper" ? 2.5 : 5) * factor)
            var proposed = exercise
            if proposed.rm15 > 0 { proposed.rm15 = roundKg(proposed.rm15 + delta) }
            if proposed.rm10 > 0 { proposed.rm10 = roundKg(proposed.rm10 + delta) }
            if proposed.rm5 > 0 { proposed.rm5 = roundKg(proposed.rm5 + delta) }
            return CoachLine(exercise: exercise, proposed: proposed, delta: delta)
        }
        let reason: String
        switch verdict {
        case "perfecto":
            reason = "Ciclo perfecto: \(completed) de \(totalSessions) sesiones y "
                + "\(bossesCompleted) de \(totalBosses) jefes RM. Subida clásica del método."
        case "solido":
            reason = "Ciclo sólido: \(completed) de \(totalSessions) sesiones. "
                + "Media subida para consolidar sin forzar."
        default:
            reason = "Ciclo flojo: \(completed) de \(totalSessions) sesiones. "
                + "Se repiten los máximos: primero cerrar la base, luego subir."
        }
        return CoachProposal(
            verdict: verdict, completed: completed,
            totalSessions: totalSessions, bossesCompleted: bossesCompleted,
            totalBosses: totalBosses, reason: reason, lines: lines)
    }

    /// Valida un máximo editado: finito y mayor que 0, o 0 solo si
    /// el ejercicio es de peso corporal (máximo actual a 0).
    static func coachValue(_ raw: String, current: Double) -> Double? {
        guard let value = Double(raw.replacingOccurrences(of: ",", with: ".")),
              value.isFinite, value >= 0 else { return nil }
        if current > 0, value <= 0 { return nil }
        return value
    }

    /// Normaliza una hora "HH:MM" guardada; si no vale, 18:00.
    static func normalizeReminderTime(_ raw: String?) -> String {
        guard let raw else { return "18:00" }
        let parts = raw.split(separator: ":")
        guard parts.count == 2, let hh = Int(parts[0]), let mm = Int(parts[1]),
              (0...23).contains(hh), (0...59).contains(mm) else { return "18:00" }
        return String(format: "%02d:%02d", hh, mm)
    }

    /// Líneas del informe de ciclo en PDF, con los datos reales.
    /// Misma fuente que la web (`cycleReportLines`).
    static func cycleReportLines(
        quest: QuestState, completed: Int, totalSessions: Int,
        level: Int, streakWeeks: Int, medals: [Medal],
        photoCount: Int, generatedAt: Date = Date()
    ) -> [String] {
        let day = DateFormatter()
        day.locale = Locale(identifier: "es_ES")
        day.dateFormat = "d 'de' MMMM 'de' yyyy"
        var lines = [
            "HST QUEST — Informe de ciclo",
            "\(quest.profile.name) · Ciclo \(quest.profile.cycle) · \(day.string(from: generatedAt))",
            "",
            "Variante: \(quest.profile.variant == "short" ? "Corto 10/5" : "Completo 15/10/5")"
                + (quest.profile.negatives ? " + negativas excéntricas" : ""),
            "Sesiones completadas: \(completed) de \(totalSessions)",
            "Fase actual: \(quest.phase == "regen" ? "regeneración" : "entrenamiento")",
            "Nivel \(level) · \(quest.xp) XP · racha de \(streakWeeks) semanas",
            "Tonelaje acumulado: \(fmt(quest.stats.tonnageKg)) kg",
            "Fotos de progreso en el archivo: \(photoCount)",
            "",
            "Ejercicios y máximos (15RM / 10RM / 5RM):",
        ]
        lines += quest.exercises.map { e in
            "- \(e.name) (\(e.group == "lower" ? "tren inferior" : "tren superior"), \(e.sets) series): "
                + "\(fmt(e.rm15)) / \(fmt(e.rm10)) / \(fmt(e.rm5)) kg"
        }
        lines += ["", "Medallas: \(medals.filter { $0.got }.count) de \(medals.count)"]
        lines += medals.filter { $0.got }.map { m in
            let when = m.earnedAt.flatMap { parseDate($0) }
                .map { day.string(from: $0) } ?? "fecha no registrada"
            return "- \(m.name) (\(when))"
        }
        if let first = quest.weightLogs.first, let last = quest.weightLogs.last {
            lines += ["", "Peso corporal: de \(fmt(first.kg)) kg a \(fmt(last.kg)) kg "
                + "(\(quest.weightLogs.count) registros)"]
        }
        lines += ["", "Generado con HST Quest Plus. El método HST es gratis para siempre."]
        return lines
    }
}
