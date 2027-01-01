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
        var pct: Double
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

    /// Porcentaje de la sesión 1 para el mensaje de inicio: Boost
    /// Performance (+10/+20) empieza en el peso habitual (100%);
    /// el método Pro/desarrollo empieza la escalera en el 70%.
    static func firstSessionPercent(boostPercent: Int?) -> Int {
        boostPercent == 10 || boostPercent == 20 ? 100 : 70
    }

    /// Etiqueta del modo activo para Mapa/Misión (igual en ES y EN).
    static func modeLabel(boostPercent: Int?) -> String {
        boostPercent == 10 ? "Boost 10%" : boostPercent == 20 ? "Boost 20%" : "Pro"
    }

    static func sessions(
        profile: Profile?, locale: Locale = Locale(identifier: "es_ES")
    ) -> [Session] {
        let allBlocks = blocks(profile: profile, locale: locale)
        let total = allBlocks.count * sessionsPerBlock
        let boost = (profile?.boostPercent == 10 || profile?.boostPercent == 20)
            ? Double(profile?.boostPercent ?? 0) : 0
        var out: [Session] = []
        for (blockIndex, block) in allBlocks.enumerated() {
            for step in 0..<sessionsPerBlock {
                let idx = out.count
                // Desarrollo: meta→inicio (70→100). Boost: inicio→meta,
                // 100% habitual día 1 a +10/+20% al final del ciclo.
                let pct = boost > 0
                    ? ((100 + boost * Double(idx) / Double(max(1, total - 1))) * 10).rounded() / 10
                    : Double(ladder[step])
                out.append(Session(
                    idx: idx, block: blockIndex, reps: block.reps,
                    label: block.label, boss: block.boss, negatives: block.negatives,
                    step: step, pct: pct
                ))
            }
        }
        return out
    }

    /// Calendario real del Mapa y bloqueo de la siguiente
    /// sesión: entreno fijo lunes, miércoles y viernes; martes y
    /// jueves descanso; sábado y domingo fin de semana. La
    /// siguiente sesión está deshabilitada hasta su día planeado
    /// (fecha local); si pasa sin realizarse queda disponible/
    /// atrasada, no se pierde. Al terminarla, el futuro se
    /// recalcula desde la última completada y su fecha real: la
    /// siguiente cae el primer lun/mié/vie dejando al menos un
    /// día de descanso (lunes→miércoles, martes→viernes,
    /// miércoles→viernes, jueves→lunes, viernes→lunes,
    /// sábado→lunes, domingo→miércoles). Las completadas
    /// conservan su fecha histórica. Espejo de la web.
    enum MapPathItem: Identifiable, Equatable {
        case session(Session, date: String)
        case rest(block: Int, afterStep: Int, weekend: Bool, date: String, endDate: String)

        var id: String {
            switch self {
            case .session(let session, _): return "session-\(session.idx)"
            case .rest(let block, let afterStep, let weekend, let date, _):
                return "\(weekend ? "weekend" : "rest")-\(block)-\(afterStep)-\(date)"
            }
        }

        var block: Int {
            switch self {
            case .session(let session, _): return session.block
            case .rest(let block, _, _, _, _): return block
            }
        }
    }

    /// Fecha local YYYY-MM-DD en la zona del usuario.
    static func localDateKey(_ date: Date, calendar: Calendar = .current) -> String {
        let parts = calendar.dateComponents([.year, .month, .day], from: date)
        return String(format: "%04d-%02d-%02d", parts.year ?? 0, parts.month ?? 0, parts.day ?? 0)
    }

    /// YYYY-MM-DD válido a fecha local a mediodía (sin salto DST/UTC).
    static func parseLocalDateKey(_ key: String?, calendar: Calendar = .current) -> Date? {
        guard let key else { return nil }
        let parts = key.split(separator: "-").compactMap { Int($0) }
        guard parts.count == 3 else { return nil }
        var components = DateComponents()
        components.year = parts[0]; components.month = parts[1]; components.day = parts[2]
        components.hour = 12
        guard let date = calendar.date(from: components),
              localDateKey(date, calendar: calendar) == key else { return nil }
        return date
    }

    /// Formato central de fechas visibles, por idioma (espejo de
    /// src/lib/dates.ts): inglés «Wed, Jan 1», nunca «Wed 1 Jan»;
    /// español «mié, 1 ene». Toda fecha visible pasa por aquí.
    enum CalendarDateStyle { case short, long, dayMonth, dayMonthYear, longYear }

    static func formatCalendarDate(
        _ key: String, locale: Locale = .app, style: CalendarDateStyle = .short
    ) -> String {
        guard let date = parseLocalDateKey(key) ?? parseDate(key) else { return key }
        return formatCalendarDate(date, locale: locale, style: style)
    }

    static func formatCalendarDate(
        _ date: Date, locale: Locale = .app, style: CalendarDateStyle = .short
    ) -> String {
        let english = locale.language.languageCode?.identifier == "en"
        let formatter = DateFormatter()
        // Orden fijo por idioma: en inglés mes-día con coma; la
        // plantilla localizada con región ES daría «Wed 1 Jan».
        formatter.locale = Locale(identifier: english ? "en_US" : "es_ES")
        switch style {
        case .short: formatter.dateFormat = english ? "EEE, MMM d" : "EEE, d MMM"
        case .long: formatter.dateFormat = english ? "EEEE, MMMM d" : "EEEE, d 'de' MMMM"
        case .dayMonth: formatter.dateFormat = english ? "MMMM d" : "d 'de' MMMM"
        case .dayMonthYear: formatter.dateFormat = english ? "MMM d, yyyy" : "d MMM yyyy"
        case .longYear: formatter.dateFormat = english ? "MMMM d, yyyy" : "d 'de' MMMM 'de' yyyy"
        }
        return formatter.string(from: date)
    }

    private static func isTrainingDay(_ date: Date, calendar: Calendar) -> Bool {
        let weekday = calendar.component(.weekday, from: date) // 2=lun, 4=mié, 6=vie
        return weekday == 2 || weekday == 4 || weekday == 6
    }

    /// Primer lun/mié/vie en o después de la fecha dada.
    static func firstPlannedSessionDate(
        _ startDate: String, calendar: Calendar = .current
    ) -> String {
        var day = parseLocalDateKey(startDate, calendar: calendar)
            ?? parseLocalDateKey(localDateKey(Date(), calendar: calendar), calendar: calendar)
            ?? Date()
        while !isTrainingDay(day, calendar: calendar) {
            day = calendar.date(byAdding: .day, value: 1, to: day) ?? day
        }
        return localDateKey(day, calendar: calendar)
    }

    /// Siguiente día planeado tras completar en la fecha real
    /// dada, con al menos un día calendario de descanso.
    static func nextPlannedSessionDate(
        completedDate: String, calendar: Calendar = .current
    ) -> String {
        let completed = parseLocalDateKey(completedDate, calendar: calendar)
            ?? parseLocalDateKey(localDateKey(Date(), calendar: calendar), calendar: calendar)
            ?? Date()
        let earliest = calendar.date(byAdding: .day, value: 2, to: completed) ?? completed
        return firstPlannedSessionDate(localDateKey(earliest, calendar: calendar), calendar: calendar)
    }

    /// Fecha local real de una sesión completada, o nil.
    static func completedDateKey(
        _ entry: CompletedSession?, calendar: Calendar = .current
    ) -> String? {
        guard let entry else { return nil }
        if parseLocalDateKey(entry.date, calendar: calendar) != nil { return entry.date }
        guard let date = parseDate(entry.date) else { return nil }
        return localDateKey(date, calendar: calendar)
    }

    /// Fecha de cada sesión: completadas con su fecha real;
    /// futuras recalculadas en cadena desde la última completada.
    static func plannedSessionDates(
        profile: Profile?, startDate: String,
        completed: [String: CompletedSession],
        locale: Locale = Locale(identifier: "es_ES"), calendar: Calendar = .current
    ) -> [String] {
        var dates: [String] = []
        var previous: String?
        for session in sessions(profile: profile, locale: locale) {
            let realDate = completedDateKey(completed[String(session.idx)], calendar: calendar)
            let date: String
            if let realDate {
                date = realDate
            } else if let previous {
                date = nextPlannedSessionDate(completedDate: previous, calendar: calendar)
            } else {
                date = firstPlannedSessionDate(startDate, calendar: calendar)
            }
            dates.append(date)
            previous = date
        }
        return dates
    }

    struct SessionSchedule: Equatable {
        var currentIdx: Int
        var plannedDate: String
        var today: String
        var locked: Bool
        var overdue: Bool
    }

    /// Bloqueo de la sesión actual; nil en regeneración o sin
    /// sesión actual. Atrasada nunca bloquea.
    static func sessionSchedule(
        quest: QuestState, now: Date = Date(),
        locale: Locale = Locale(identifier: "es_ES"), calendar: Calendar = .current
    ) -> SessionSchedule? {
        guard quest.phase == "training" else { return nil }
        let allSessions = sessions(profile: quest.profile, locale: locale)
        guard allSessions.indices.contains(quest.progress.current) else { return nil }
        let current = allSessions[quest.progress.current]
        guard quest.progress.completed[String(current.idx)] == nil else { return nil }
        let dates = plannedSessionDates(
            profile: quest.profile, startDate: cycleStartDate(quest: quest, calendar: calendar),
            completed: quest.progress.completed, locale: locale, calendar: calendar
        )
        let planned = dates[current.idx]
        let today = localDateKey(now, calendar: calendar)
        return SessionSchedule(
            currentIdx: current.idx, plannedDate: planned, today: today,
            locked: today < planned, overdue: today > planned
        )
    }

    static func mapPath(
        profile: Profile?, startDate: String,
        completed: [String: CompletedSession] = [:],
        locale: Locale = Locale(identifier: "es_ES"), calendar: Calendar = .current
    ) -> [MapPathItem] {
        let allSessions = sessions(profile: profile, locale: locale)
        guard !allSessions.isEmpty else { return [] }
        let dates = plannedSessionDates(
            profile: profile, startDate: startDate, completed: completed,
            locale: locale, calendar: calendar
        )
        var byDate: [String: [Session]] = [:]
        for (index, session) in allSessions.enumerated() {
            byDate[dates[index], default: []].append(session)
        }
        let start = parseLocalDateKey(startDate, calendar: calendar)
            ?? parseLocalDateKey(dates[0], calendar: calendar) ?? Date()
        let first = parseLocalDateKey(dates[0], calendar: calendar) ?? start
        var day = start < first ? start : first
        let lastDate = dates.max() ?? dates[0]
        var out: [MapPathItem] = []
        var lastBlock = 0
        var lastStep = -1
        var seenSession = false
        while localDateKey(day, calendar: calendar) <= lastDate {
            let key = localDateKey(day, calendar: calendar)
            let weekday = calendar.component(.weekday, from: day) // 1 = domingo
            if let todays = byDate[key], !todays.isEmpty {
                seenSession = true
                for session in todays {
                    out.append(.session(session, date: key))
                    lastBlock = session.block
                    lastStep = session.step
                }
                day = calendar.date(byAdding: .day, value: 1, to: day) ?? day
            } else if weekday == 7 {
                let sunday = calendar.date(byAdding: .day, value: 1, to: day) ?? day
                let sundayHasSession = !(byDate[localDateKey(sunday, calendar: calendar)] ?? []).isEmpty
                out.append(.rest(
                    block: lastBlock, afterStep: lastStep, weekend: true, date: key,
                    endDate: sundayHasSession ? key : localDateKey(sunday, calendar: calendar)
                ))
                day = calendar.date(byAdding: .day, value: sundayHasSession ? 1 : 2, to: day) ?? day
            } else if weekday == 1 {
                out.append(.rest(block: lastBlock, afterStep: lastStep, weekend: true, date: key, endDate: key))
                day = calendar.date(byAdding: .day, value: 1, to: day) ?? day
            } else if seenSession || !isTrainingDay(day, calendar: calendar) {
                out.append(.rest(block: lastBlock, afterStep: lastStep, weekend: false, date: key, endDate: key))
                day = calendar.date(byAdding: .day, value: 1, to: day) ?? day
            } else {
                day = calendar.date(byAdding: .day, value: 1, to: day) ?? day
            }
        }
        return out
    }

    /// Inicio del ciclo para el calendario: persistido en ciclos
    /// nuevos; en cuentas existentes se deriva de la primera
    /// sesión completada o de la creación, sin reescribir historia.
    static func cycleStartDate(quest: QuestState, calendar: Calendar = .current) -> String {
        if parseLocalDateKey(quest.profile.cycleStartDate, calendar: calendar) != nil {
            return quest.profile.cycleStartDate ?? localDateKey(Date(), calendar: calendar)
        }
        let completed = quest.progress.completed
            .compactMap { key, entry -> (Int, Date)? in
                guard let idx = Int(key), let date = parseDate(entry.date) else { return nil }
                return (idx, date)
            }
            .sorted { $0.0 < $1.0 }
        if let first = completed.first,
           var day = parseLocalDateKey(localDateKey(first.1, calendar: calendar), calendar: calendar) {
            var remaining = first.0
            while remaining > 0 {
                day = calendar.date(byAdding: .day, value: -1, to: day) ?? day
                if isTrainingDay(day, calendar: calendar) { remaining -= 1 }
            }
            return localDateKey(day, calendar: calendar)
        }
        return localDateKey(parseDate(quest.createdAt) ?? Date(), calendar: calendar)
    }

    /// Boost: solo 15RM editable; 10RM = ×1,25 y 5RM = ×1,5 (HST).
    static func inferredBoostRms(rm15: Double) -> (rm10: Double, rm5: Double) {
        ((rm15 * 1.25 * 2).rounded() / 2, (rm15 * 1.5 * 2).rounded() / 2)
    }

    static func rm(of exercise: Exercise, reps: Int) -> Double {
        reps == 15 ? exercise.rm15 : reps == 10 ? exercise.rm10 : exercise.rm5
    }

    /// Kilos de la sesión: % del RM redondeado a discos de 0,5 kg.
    static func kg(for exercise: Exercise, session: Session) -> Double {
        (rm(of: exercise, reps: session.reps) * session.pct / 100 * 2).rounded() / 2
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

    /// Columnas del gráfico «Semana»: últimos 7 días locales, hoy
    /// incluido, sesiones completadas por día y fracción en curso
    /// sumada a hoy. Espejo web: weekChartValues.
    static func weekChartValues(
        completed: [String: CompletedSession],
        currentFraction: Double,
        now: Date = Date(),
        calendar: Calendar = .current
    ) -> [(dateKey: String, weekday: Int, value: Double, kind: String, barValue: Double)] {
        var counts: [String: Int] = [:]
        for entry in completed.values {
            if let key = completedDateKey(entry, calendar: calendar) {
                counts[key, default: 0] += 1
            }
        }
        return (0..<7).map { i in
            let day = calendar.date(byAdding: .day, value: i - 6, to: now) ?? now
            let key = localDateKey(day, calendar: calendar)
            let weekday = calendar.component(.weekday, from: day) // 1 = domingo
            let value = Double(counts[key] ?? 0) + (i == 6 ? currentFraction : 0)
            // Calendario HST lun/mié/vie: mar/jue descanso, sáb/dom
            // fin de semana; la sesión completada manda.
            let kind = value > 0 ? "session"
                : (weekday == 1 || weekday == 7) ? "weekend"
                : (weekday == 3 || weekday == 5) ? "rest" : "pending"
            return (
                dateKey: key,
                weekday: weekday,
                value: value,
                kind: kind,
                barValue: kind == "session" ? value : kind == "pending" ? 0 : 0.35
            )
        }
    }

    static func sessionsThisWeek(completed: [String: CompletedSession], now: Date = Date()) -> Int {
        let monday = weekStart(now)
        return completed.values.filter { entry in
            guard let date = parseDate(entry.date) else { return false }
            return weekStart(date) == monday
        }.count
    }

    /// Secuencial en ambos sentidos (regla de Stefano, espejo de
    /// canToggleSet en la web): marcar solo la primera serie
    /// pendiente y deshacer solo la última marcada. Con 3 Hecha se
    /// deshace la 3, luego la 2, luego la 1; deshacer todas de
    /// golpe es solo con «Reiniciar ejercicio».
    static func canToggleSet(checks: [Bool], sets: Int, setIndex: Int) -> Bool {
        guard setIndex >= 0, setIndex < sets else { return false }
        func done(_ index: Int) -> Bool {
            index < checks.count && checks[index]
        }
        if done(setIndex) {
            for index in (setIndex + 1)..<sets where done(index) {
                return false
            }
            return true
        }
        for index in 0..<setIndex where !done(index) {
            return false
        }
        return true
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
        locale: Locale = Locale(identifier: "es_ES"),
        weightUnit: WeightUnit = .kg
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
             String(localized: "\(weightUnit.format(kg: tonnageMedalKg, locale: locale)) \(weightUnit.symbol) movidos", bundle: .hstLocalized(for: locale), locale: locale), tonnageKg >= tonnageMedalKg),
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
        next.profile.cycleStartDate = localDateKey(now)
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
}
