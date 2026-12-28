import Foundation
import Testing
@testable import HSTQuest

/// Espejo de los tests de lógica web (tests/hst-logic.test.ts) para la
/// lógica Swift: misma escalera, mismos bloques, mismo XP y nivel.
struct HSTLogicTests {
    private func profile(variant: String = "full", negatives: Bool = false) -> Profile {
        Profile(name: "Héroe", variant: variant, negatives: negatives, decond: 12, cycle: 1)
    }

    @Test func cicloCompletoTiene18SesionesYJefesRM() {
        let sessions = HSTLogic.sessions(profile: profile())
        #expect(sessions.count == 18)
        #expect(sessions[5].isBoss)
        #expect(sessions[5].pct == 100)
        #expect(sessions[0].pct == 70)
        #expect(sessions[17].boss == "Jefe 5RM")
    }

    @Test func varianteCortaYNegativas() {
        #expect(HSTLogic.sessions(profile: profile(variant: "short")).count == 12)
        let withNegatives = HSTLogic.sessions(profile: profile(negatives: true))
        #expect(withNegatives.count == 24)
        #expect(withNegatives[23].boss == "Jefe Negativas")
    }

    @Test func kilosDeLaEscaleraRedondeanAMedioKilo() {
        let exercise = Exercise(id: "s", name: "Sentadilla", group: "lower", sets: 2, rm15: 60, rm10: 75, rm5: 90)
        let sessions = HSTLogic.sessions(profile: profile())
        #expect(HSTLogic.kg(for: exercise, session: sessions[0]) == 42)
        #expect(HSTLogic.kg(for: exercise, session: sessions[5]) == 60)
        #expect(HSTLogic.kg(for: exercise, session: sessions[17]) == 90)
    }

    @Test func xpYNivelComoEnLaWeb() {
        let sessions = HSTLogic.sessions(profile: profile())
        #expect(HSTLogic.xp(for: sessions[0]) == 100)
        #expect(HSTLogic.xp(for: sessions[5]) == 250)
        #expect(HSTLogic.level(xp: 0).level == 1)
        #expect(HSTLogic.level(xp: 300).level == 2)
    }

    @Test func estadoSeCodificaCompletoConRegenStartNulo() throws {
        // Error real en el iPhone de Stefano: al completar la sesión,
        // «regenStart: Invalid input: expected string, received
        // undefined». La codificación sintetizada omitía el opcional
        // nil; el DTO exige la clave con null, como la envía la web.
        let state = QuestState(
            profile: profile(),
            exercises: [Exercise(id: "s", name: "Sentadilla", group: "lower", sets: 2, rm15: 60, rm10: 75, rm5: 90)],
            progress: Progress(current: 1, completed: [:], checks: [:]),
            xp: 100, weightLogs: [], phase: "training", regenStart: nil,
            theme: "dark", createdAt: "2026-12-27T10:00:00.000Z"
        )
        let json = String(decoding: try JSONEncoder().encode(state), as: UTF8.self)
        #expect(json.contains("\"regenStart\":null"))
        for key in ["profile", "exercises", "progress", "xp", "weightLogs", "phase", "theme", "createdAt"] {
            #expect(json.contains("\"\(key)\""))
        }
    }

    @Test func fotoDePerfilConPrecedenciaDeLaWeb() {
        let own = User(
            id: "1", name: "Stefano Dell'Olio", email: nil,
            picture: "https://google.example/foto.jpg",
            avatarUrl: "/api/avatar?v=1", provider: "google"
        )
        #expect(own.avatarPath == "/api/avatar?v=1")
        var googleOnly = own
        googleOnly.avatarUrl = nil
        #expect(googleOnly.avatarPath == "https://google.example/foto.jpg")
        var none = googleOnly
        none.picture = nil
        #expect(none.avatarPath == nil)
        #expect(none.initials == "SD")
    }

    @Test func anillosDeActividadPorSerieSinCompletar() {
        // Cada «Hecha» mueve los tres anillos por la fracción de la
        // sesión en curso, sin esperar a completarla y sin otorgar
        // XP: espejo de activityProgressOf en la web.
        let exercises = [
            Exercise(id: "b", name: "Press banca", group: "upper", sets: 2, rm15: 40, rm10: 50, rm5: 62.5),
            Exercise(id: "s", name: "Sentadilla", group: "lower", sets: 2, rm15: 60, rm10: 75, rm5: 90),
        ]
        let now = HSTLogic.parseDate("2026-12-27T12:00:00.000Z")!
        var quest = QuestState(
            profile: profile(), exercises: exercises,
            progress: Progress(
                current: 1,
                completed: ["0": CompletedSession(date: "2026-12-21T10:00:00.000Z", xp: 100)],
                checks: ["1": ["b": [true, false], "s": [true, false]]]
            ),
            xp: 100, weightLogs: [], phase: "training", regenStart: nil,
            theme: "dark", createdAt: "2026-12-27T10:00:00.000Z"
        )
        let activity = HSTLogic.activityProgress(quest: quest, now: now)
        #expect(activity.doneSets == 2)
        #expect(activity.currentFraction == 0.5)
        #expect(activity.cycleFraction == 1.5 / 18)
        #expect(activity.weekFraction == 0.5)
        #expect(activity.levelFraction == 0.5)
        #expect(activity.level == 1)
        // Sin doble conteo: sesión actual ya completada, fracción 0.
        quest.progress.completed["1"] = CompletedSession(
            date: "2026-12-23T10:00:00.000Z", xp: 100)
        let done = HSTLogic.activityProgress(quest: quest, now: now)
        #expect(done.currentFraction == 0)
        #expect(done.cycleFraction == 2.0 / 18)
    }

    @Test func softResetVuelvePristinoAlBloque1ConservandoMaximos() {
        let exercises = [
            Exercise(id: "b", name: "Press banca", group: "upper", sets: 2, rm15: 40, rm10: 50, rm5: 62.5),
            Exercise(id: "s", name: "Sentadilla", group: "lower", sets: 3, rm15: 60, rm10: 75, rm5: 90),
        ]
        let quest = QuestState(
            profile: Profile(name: "Stefano", variant: "short", negatives: true, decond: 10, cycle: 4),
            exercises: exercises,
            progress: Progress(
                current: 17,
                completed: ["0": CompletedSession(date: "2026-12-20T10:00:00.000Z", xp: 100)],
                checks: ["17": ["b": [true, true]]]
            ),
            xp: 2750,
            weightLogs: [WeightLog(date: "2026-12-20T10:00:00.000Z", kg: 78.5)],
            phase: "regen", regenStart: "2026-12-25T10:00:00.000Z",
            theme: "dark", createdAt: "2026-01-01T10:00:00.000Z",
            medals: ["primera-mision": MedalRecord(earnedAt: "2026-12-20T10:00:00.000Z")],
            stats: QuestStats(tonnageKg: 12345)
        )
        let now = HSTLogic.parseDate("2026-12-27T20:38:00.000Z")!
        let next = HSTLogic.softReset(quest: quest, now: now)
        #expect(next.profile.name == "Stefano")
        #expect(next.profile.variant == "short")
        #expect(next.profile.negatives)
        #expect(next.profile.decond == 10)
        #expect(next.profile.cycle == 1)
        #expect(next.exercises == exercises)
        #expect(next.theme == "dark")
        #expect(next.progress.current == 0)
        #expect(next.progress.completed.isEmpty)
        #expect(next.progress.checks.isEmpty)
        #expect(next.xp == 0)
        #expect(next.weightLogs.isEmpty)
        #expect(next.phase == "training")
        #expect(next.regenStart == nil)
        #expect(HSTLogic.medals(profile: next.profile, completed: next.progress.completed, streak: 0)
            .allSatisfy { !$0.got })
        #expect(next.medals.isEmpty)
        #expect(next.stats.tonnageKg == 0)
    }

    @Test func medallasRachaYFormatoComoEnLaWeb() {
        #expect(HSTLogic.fmt(42.5) == "42,5")
        #expect(HSTLogic.fmt(42) == "42")
        let now = HSTLogic.parseDate("2026-12-27T12:00:00.000Z")!
        let completed = [
            "0": CompletedSession(date: "2026-12-21T10:00:00.000Z", xp: 100),
            "1": CompletedSession(date: "2026-12-27T10:00:00.000Z", xp: 100),
        ]
        #expect(HSTLogic.streakWeeks(completed: completed, now: now) == 2)
        #expect(HSTLogic.sessionsThisWeek(completed: completed, now: now) == 1)
        let medals = HSTLogic.medals(profile: profile(), completed: completed, streak: 2)
        #expect(medals.count == 12)
        #expect(medals[0].got)
        #expect(!medals[1].got)
        let regen = HSTLogic.regenStatus(
            regenStart: "2026-12-25T12:00:00.000Z", decond: 12, now: now
        )
        #expect(regen?.left == 10)
        #expect(regen?.done == false)
    }

    @Test func doceMedallasConCondicionesNuevasComoEnLaWeb() {
        let semana = [
            "0": CompletedSession(date: "2026-12-21T10:00:00.000Z", xp: 100),
            "1": CompletedSession(date: "2026-12-23T10:00:00.000Z", xp: 100),
            "2": CompletedSession(date: "2026-12-25T10:00:00.000Z", xp: 100),
        ]
        func got(_ medals: [HSTLogic.Medal], _ id: String) -> Bool {
            medals.first { $0.id == id }?.got ?? false
        }
        let medals = HSTLogic.medals(
            profile: profile(), completed: semana, streak: 0,
            xp: 0, photoCount: 6, tonnageKg: 10_000
        )
        #expect(medals.map(\.name) == [
            "Primera misión", "Cazajefes", "Escalera perfecta", "En racha",
            "Ciclo completo", "Renacido", "Semana perfecta",
            "Negativas superadas", "Tonelaje", "Archivo vivo", "Nivel 10",
            "Veterano",
        ])
        #expect(got(medals, "semana-perfecta"))
        #expect(got(medals, "tonelaje"))
        #expect(got(medals, "archivo-vivo"))
        #expect(!got(medals, "negativas-superadas"))
        #expect(!got(medals, "nivel-10"))
        var veterano = profile()
        veterano.cycle = 4
        #expect(got(HSTLogic.medals(profile: veterano, completed: [:], streak: 0), "veterano"))
        // Tonelaje de la sesión 1: banca 2×15×28 + sentadilla 2×15×42.
        let exercises = [
            Exercise(id: "b", name: "Press banca", group: "upper", sets: 2, rm15: 40, rm10: 50, rm5: 62.5),
            Exercise(id: "s", name: "Sentadilla", group: "lower", sets: 2, rm15: 60, rm10: 75, rm5: 90),
        ]
        let session = HSTLogic.sessions(profile: profile())[0]
        #expect(HSTLogic.tonnage(exercises: exercises, session: session) == 2100)
    }

    @Test func medallaRegistradaEsPermanenteYFechaNoSeInventa() {
        let earned = ["primera-mision": MedalRecord(earnedAt: "2026-12-21T10:00:00.000Z")]
        var cycle2 = profile()
        cycle2.cycle = 2
        let medals = HSTLogic.medals(
            profile: cycle2, completed: [:], streak: 0, earned: earned
        )
        let primera = medals.first { $0.id == "primera-mision" }
        #expect(primera?.got == true)
        #expect(primera?.earnedAt == "2026-12-21T10:00:00.000Z")
        // Sello con fecha y relleno sin fecha, espejo de recordMedals.
        let fresh = HSTLogic.medals(
            profile: profile(),
            completed: ["0": CompletedSession(date: "2026-12-21T10:00:00.000Z", xp: 100)],
            streak: 0
        )
        #expect(HSTLogic.recordMedals(fresh, earned: [:], earnedAt: "2026-12-27T20:48:00.000Z")
            == ["primera-mision": MedalRecord(earnedAt: "2026-12-27T20:48:00.000Z")])
        #expect(HSTLogic.recordMedals(fresh, earned: [:], earnedAt: nil)
            == ["primera-mision": MedalRecord(earnedAt: nil)])
    }

    @Test func estadoAntiguoSinMedallasNiStatsDecodificaConDefectos() throws {
        let json = """
        {"profile":{"name":"Héroe","variant":"full","negatives":false,"decond":12,"cycle":1},
         "exercises":[{"id":"s","name":"Sentadilla","group":"lower","sets":2,"rm15":60,"rm10":75,"rm5":90}],
         "progress":{"current":0,"completed":{},"checks":{}},
         "xp":0,"weightLogs":[],"phase":"training","regenStart":null,
         "theme":"dark","createdAt":"2026-12-27T10:00:00.000Z"}
        """
        let state = try JSONDecoder().decode(QuestState.self, from: Data(json.utf8))
        #expect(state.medals.isEmpty)
        #expect(state.stats.tonnageKg == 0)
    }
}

/// Lógica pura de Apple Health: sin duplicados de peso, duración
/// estimada del entrenamiento e identificadores de sincronización.
struct HealthKitLogicTests {
    @Test func pesoNoSeDuplicaSiSaludYaTieneElMismoValorReciente() {
        let now = Date(timeIntervalSince1970: 1_800_000_000)
        let haceUnaHora = now.addingTimeInterval(-3600)
        let haceUnDia = now.addingTimeInterval(-25 * 3600)
        #expect(!HealthKitManager.shouldWriteWeight(
            existingKg: 78.5, existingDate: haceUnaHora, newKg: 78.5, now: now))
        #expect(HealthKitManager.shouldWriteWeight(
            existingKg: 78.5, existingDate: haceUnDia, newKg: 78.5, now: now))
        #expect(HealthKitManager.shouldWriteWeight(
            existingKg: 78.5, existingDate: haceUnaHora, newKg: 79.0, now: now))
        #expect(HealthKitManager.shouldWriteWeight(
            existingKg: nil, existingDate: nil, newKg: 78.5, now: now))
    }

    @Test func duracionEstimadaPorSeriesEntre30Y75Minutos() {
        #expect(HealthKitManager.estimatedDuration(totalSets: 12) == 48 * 60)
        #expect(HealthKitManager.estimatedDuration(totalSets: 2) == 30 * 60)
        #expect(HealthKitManager.estimatedDuration(totalSets: 40) == 75 * 60)
    }

    @Test func resultadoDeEscrituraDistingueExitoDeFallo() {
        #expect(HealthKitManager.WriteResult.saved.isSuccess)
        #expect(HealthKitManager.WriteResult.alreadyPresent.isSuccess)
        #expect(!HealthKitManager.WriteResult.notConnected.isSuccess)
        #expect(!HealthKitManager.WriteResult.denied.isSuccess)
        #expect(!HealthKitManager.WriteResult.failed("x").isSuccess)
    }

    @Test func identificadoresDeSincronizacionDeterministas() {
        #expect(HealthKitManager.workoutSyncID(cycle: 1, sessionIndex: 0)
            == "hstquest-workout-c1-s0")
        let fecha = ISO8601DateFormatter().date(from: "2026-12-27T18:00:00Z")!
        #expect(HealthKitManager.weightSyncID(kg: 78.5, date: fecha)
            == "hstquest-weight-2026-12-27-78.5")
    }
}

/// Lógica pura del freemium simulado (HST Quest Plus): el corte
/// llega tras el primer ciclo y la simulación apagada no enseña nada.
struct FreemiumLogicTests {
    @Test func freemiumSimuladoCortaTrasElPrimerCiclo() {
        #expect(!HSTLogic.hasPlusHistory(cycle: 1, completed: 17, totalSessions: 18, phase: "training"))
        #expect(HSTLogic.hasPlusHistory(cycle: 1, completed: 18, totalSessions: 18, phase: "regen"))
        #expect(HSTLogic.hasPlusHistory(cycle: 2, completed: 0, totalSessions: 18, phase: "training"))
        #expect(HSTLogic.plusAccess(mode: "off", history: true) == "hidden")
        #expect(HSTLogic.plusAccess(mode: "free", history: true) == "locked")
        #expect(HSTLogic.plusAccess(mode: "free", history: false) == "unlocked")
        #expect(HSTLogic.plusAccess(mode: "plus", history: true) == "unlocked")
        #expect(HSTLogic.plusMonthlyEur == 5.99)
        #expect(HSTLogic.plusYearlyEur == 39.99)
        #expect(HSTLogic.plusTrialDays == 14)
        // Distintivo Plus: solo en modo Plus, nunca gratuito ni apagado.
        #expect(HSTLogic.isPlusMember(mode: "plus"))
        #expect(!HSTLogic.isPlusMember(mode: "free"))
        #expect(!HSTLogic.isPlusMember(mode: "off"))
    }

    @Test func extrasPlusSoloConPlusActivo() {
        // Temas y marcos: con Plus lo elegido; sin Plus, lo de siempre.
        #expect(HSTLogic.effectivePlusTheme(mode: "plus", theme: "oceano") == "oceano")
        #expect(HSTLogic.effectivePlusTheme(mode: "free", theme: "oceano") == "amanecer")
        #expect(HSTLogic.effectivePlusTheme(mode: "off", theme: "dorado") == "amanecer")
        #expect(HSTLogic.effectiveMedalFrame(mode: "plus", frame: "neon") == "neon")
        #expect(HSTLogic.effectiveMedalFrame(mode: "free", frame: "dorado") == "clasico")
        #expect(HSTLogic.normalizeReminderTime("07:05") == "07:05")
        #expect(HSTLogic.normalizeReminderTime("25:99") == "18:00")
        #expect(HSTLogic.normalizeReminderTime(nil) == "18:00")
    }

    @Test func modoEntrenadorProponeSegunElCierre() {
        let exercises = [
            Exercise(id: "press", name: "Press banca", group: "upper",
                     sets: 2, rm15: 60, rm10: 70, rm5: 82.5),
            Exercise(id: "sentadilla", name: "Sentadilla", group: "lower",
                     sets: 2, rm15: 80, rm10: 95, rm5: 110),
        ]
        let perfecto = HSTLogic.coachProposal(
            exercises: exercises, completed: 18, totalSessions: 18,
            bossesCompleted: 3, totalBosses: 3)
        #expect(perfecto.verdict == "perfecto")
        #expect(perfecto.lines[0].proposed.rm5 == 85)
        #expect(perfecto.lines[1].proposed.rm5 == 115)
        let solido = HSTLogic.coachProposal(
            exercises: exercises, completed: 16, totalSessions: 18,
            bossesCompleted: 2, totalBosses: 3)
        #expect(solido.verdict == "solido")
        #expect(solido.lines[0].delta == 1.5)
        #expect(solido.lines[1].delta == 2.5)
        let flojo = HSTLogic.coachProposal(
            exercises: exercises, completed: 10, totalSessions: 18,
            bossesCompleted: 1, totalBosses: 3)
        #expect(flojo.verdict == "flojo")
        #expect(flojo.lines[0].proposed.rm5 == 82.5)
        #expect(HSTLogic.coachValue("71,5", current: 70) == 71.5)
        #expect(HSTLogic.coachValue("0", current: 70) == nil)
        #expect(HSTLogic.coachValue("0", current: 0) == 0)
    }
}
