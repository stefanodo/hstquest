import Foundation
import Observation

/// Estado de la app: sesión, aventura y fotos, contra la API de Vercel.
/// Espejo de las stores MobX de la web (AuthStore + QuestStore +
/// ProgressPhotosStore) en un solo objeto observable nativo.
@MainActor
@Observable
final class AppState {
    var user: User?
    var config: AuthConfig?
    var quest: QuestState?
    var photos: [ProgressPhoto] = []

    /// Todas las fotos en orden cronológico (ciclo y sesión), vengan
    /// como vengan de la API o de una subida: el archivo de Héroe las
    /// pinta todas, primera fija y resto en scroll.
    var sortedPhotos: [ProgressPhoto] {
        photos.sorted { ($0.cycle, $0.session) < ($1.cycle, $1.session) }
    }
    var loading = true
    /// Guardado en curso o esperando su turno (coalescido): la
    /// interfaz muestra un «Guardando…» discreto mientras viaja al
    /// servidor y llega su confirmación, sin bloquear los toques.
    var isSaving = false
    /// Series tocadas cuya confirmación del servidor aún no ha
    /// llegado: su botón muestra la espera en el propio botón y al
    /// confirmarse se queda Hecha, sin desmarcarse en el camino.
    var pendingSetKeys: Set<String> = []
    private var pendingSetRevisions: [String: Int] = [:]
    var errorMessage: String?
    /// Confirmación visible de acciones que no se ven al instante
    /// (soft/hard reset): alerta «Hecho» en ContentView.
    var noticeMessage: String?
    /// Reinicio en curso: bloquea cambios y guardados para que un
    /// PUT tardío no resucite el progreso que se está borrando.
    var isResetting = false
    /// Preferencia de apariencia de este iPhone, aplicada al instante
    /// desde Ajustes y persistida en local (UserDefaults), como la
    /// preferencia local de la web. Manda sobre la guardada en la
    /// aventura: cambiar de claro a oscuro no depende del servidor.
    /// Sin preferencia local manda la de la cuenta; sin aventura,
    /// Auto (el modo del iPhone).
    var themeOverride: String?

    private static let themeDefaultsKey = "hst-quest:theme"

    /// Idioma elegido en Ajustes ("auto" | "es" | "en"), observable:
    /// al cambiarlo, toda vista que lea `locale`/`localizedBundle`
    /// se repinta al instante, sin cerrar y reabrir la app. Antes
    /// solo vivía en @AppStorage/UserDefaults y las pestañas ya
    /// creadas conservaban las cadenas viejas hasta el relanzamiento.
    var language: String

    /// Unidad de peso del switch de Ajustes, observable por la
    /// misma razón: cambiarla repinta kilos de todas las pestañas
    /// al instante. Kg por defecto, independiente del idioma; la
    /// copia de la cuenta (quest.weightUnit) la sincroniza con web.
    var weightUnit: WeightUnit

    private static let weightUnitDefaultsKey = "hst-quest:weight-unit"

    init() {
        let stored = UserDefaults.standard.string(forKey: Self.themeDefaultsKey)
        themeOverride = ["auto", "light", "dark"].contains(stored ?? "")
            ? stored : nil
        language = AppLocale.stored
        weightUnit = WeightUnit(
            rawValue: UserDefaults.standard.string(forKey: Self.weightUnitDefaultsKey) ?? "kg"
        ) ?? .kg
    }

    /// Locale efectivo; leerlo en una vista registra la dependencia
    /// observable con `language`.
    var locale: Locale { AppLocale.locale(forStored: language) }

    /// Bundle .lproj del idioma elegido, para String(localized:).
    var localizedBundle: Bundle {
        AppLocale.bundle(forLanguage: AppLocale.code(forStored: language))
    }

    func setLanguage(_ value: String) {
        language = value
        UserDefaults.standard.set(value, forKey: AppLocale.defaultsKey)
    }

    /// Switch kg/libras: al instante en toda la app, persistido en
    /// local y sincronizado en la cuenta en silencio, como el tema.
    func setWeightUnit(_ unit: WeightUnit) {
        weightUnit = unit
        UserDefaults.standard.set(unit.rawValue, forKey: Self.weightUnitDefaultsKey)
        if var quest, quest.weightUnit != unit.rawValue {
            quest.weightUnit = unit.rawValue
            self.quest = quest
            markLocalChange()
            scheduleSave(silentOnFailure: true)
        }
    }

    /// La unidad guardada en la cuenta manda al cargar (sincroniza
    /// con web); sin aventura manda la preferencia local.
    private func adoptWeightUnitFromQuest() {
        guard let quest, let unit = WeightUnit(rawValue: quest.weightUnit) else { return }
        weightUnit = unit
        UserDefaults.standard.set(unit.rawValue, forKey: Self.weightUnitDefaultsKey)
    }

    var effectiveTheme: String { themeOverride ?? quest?.theme ?? "auto" }

    private func persistLocalTheme(_ theme: String) {
        UserDefaults.standard.set(theme, forKey: Self.themeDefaultsKey)
    }

    /// La preferencia local se refleja en la aventura en memoria para
    /// que cualquier guardado posterior la lleve a la cuenta sin que
    /// un tema viejo del servidor la pise al abrir la app.
    private func applyLocalThemeToQuest() {
        guard let themeOverride, var quest, quest.theme != themeOverride else { return }
        quest.theme = themeOverride
        self.quest = quest
    }

    /// Auto sigue el modo del iPhone, Claro y Oscuro fuerzan el suyo.
    /// Se aplica y se persiste en local en el acto; la copia en la
    /// cuenta viaja coalescida y en silencio: si el servidor no
    /// responde, la apariencia se queda aplicada sin alerta.
    func previewTheme(_ theme: String) {
        themeOverride = theme
        persistLocalTheme(theme)
        if var quest {
            quest.theme = theme
            self.quest = quest
            markLocalChange()
            scheduleSave(silentOnFailure: true)
        }
    }

    private let api = APIClient()
    let auth = AuthService()
    let health = HealthKitManager()

    var sessions: [HSTLogic.Session] {
        HSTLogic.sessions(profile: quest?.profile, locale: locale)
    }
    var currentSession: HSTLogic.Session? {
        guard let quest else { return nil }
        return sessions.first { $0.idx == quest.progress.current }
    }
    var levelInfo: (level: Int, into: Int, need: Int) {
        HSTLogic.level(xp: quest?.xp ?? 0)
    }
    /// Foto de perfil con la precedencia de la web: subida propia
    /// (/api/avatar, con la sesión) o foto de Google; si no hay,
    /// AvatarView cae a las iniciales.
    var avatarURL: URL? { api.assetURL(user?.avatarPath) }
    var streak: Int {
        HSTLogic.streakWeeks(completed: quest?.progress.completed ?? [:])
    }
    var medals: [HSTLogic.Medal] {
        guard let quest else { return [] }
        return HSTLogic.medals(
            profile: quest.profile, completed: quest.progress.completed, streak: streak,
            xp: quest.xp, photoCount: photos.count,
            tonnageKg: quest.stats.tonnageKg, earned: quest.medals,
            locale: locale, weightUnit: weightUnit
        )
    }

    /// Sella con la fecha de hoy las medallas que la acción recién
    /// hecha acaba de cumplir (completar, subir de ciclo, sexta
    /// foto). Las ya registradas conservan su fecha.
    private func stampMedals(in quest: inout QuestState) {
        let current = HSTLogic.medals(
            profile: quest.profile, completed: quest.progress.completed,
            streak: HSTLogic.streakWeeks(completed: quest.progress.completed),
            xp: quest.xp, photoCount: photos.count,
            tonnageKg: quest.stats.tonnageKg, earned: quest.medals
        )
        quest.medals = HSTLogic.recordMedals(
            current, earned: quest.medals,
            earnedAt: ISO8601DateFormatter().string(from: Date())
        )
    }

    /// Al cargar, las medallas ya ganadas antes del registro se
    /// anotan sin fecha: no se inventa cuándo se ganaron. Si el
    /// registro cambió, la copia viaja en silencio.
    private func backfillMedals() {
        guard var quest else { return }
        let recorded = HSTLogic.recordMedals(medals, earned: quest.medals, earnedAt: nil)
        guard recorded != quest.medals else { return }
        quest.medals = recorded
        self.quest = quest
        markLocalChange()
        scheduleSave(silentOnFailure: true)
    }

    func bootstrap() async {
        loading = true
        defer { loading = false }
        // En paralelo, no en cadena: config, sesión, aventura y fotos
        // son independientes; en serie el arranque sumaba cuatro
        // idas y vueltas a Vercel antes de pintar nada.
        async let configTask = try? await api.authConfig()
        do {
            async let userTask = api.me()
            async let questTask = api.state()
            async let photosTask = try? await api.progressPhotos()
            user = try await userTask
            quest = try await questTask
            applyLocalThemeToQuest()
            adoptWeightUnitFromQuest()
            photos = (await photosTask) ?? []
            backfillMedals()
            // Sin pedir permiso: solo lee si ya estaba conectado.
            await health.refreshLatestWeight()
        } catch {
            // Sin sesión la API responde 401: es el estado normal al abrir.
            user = nil
            quest = nil
        }
        config = await configTask
    }

    /// Tras entrar: aventura y fotos en paralelo.
    private func loadQuestAndPhotos() async throws {
        async let questTask = api.state()
        async let photosTask = try? await api.progressPhotos()
        quest = try await questTask
        applyLocalThemeToQuest()
        adoptWeightUnitFromQuest()
        photos = (await photosTask) ?? []
        backfillMedals()
    }

    /// Acceso con Google nativo: hoja del SDK oficial, ID token al
    /// backend y misma cuenta/sesión que en la web.
    func signInWithGoogle() async throws {
        if config == nil {
            config = try? await api.authConfig()
        }
        let credential = try await auth.signInWithGoogle(config: config)
        user = try await api.loginGoogle(credential: credential)
        try await loadQuestAndPhotos()
    }

    /// Supresión de la cuenta a petición de su titular: el servidor
    /// borra usuario y datos y cierra la sesión; en local se sale
    /// igual que al cerrar sesión. Si el servidor falla, la sesión
    /// sigue viva y el error se muestra.
    func deleteAccount() async {
        pendingSave?.cancel()
        pendingSave = nil
        isSaving = false
        pendingSetKeys = []
        pendingSetRevisions = [:]
        markLocalChange()
        do {
            try await api.deleteAccount()
            auth.signOutGoogle()
            user = nil
            quest = nil
            photos = []
        } catch {
            errorMessage = error.localizedDescription
        }
    }

    func logout() async {
        // Nada pendiente debe resucitar la aventura tras salir.
        pendingSave?.cancel()
        pendingSave = nil
        isSaving = false
        pendingSetKeys = []
        pendingSetRevisions = [:]
        markLocalChange()
        auth.signOutGoogle()
        try? await api.logout()
        user = nil
        quest = nil
        photos = []
    }

    func isSetPending(session: Int, exerciseId: String, setIndex: Int) -> Bool {
        pendingSetKeys.contains("\(session)|\(exerciseId)|\(setIndex)")
    }

    /// La confirmación (o el fallo) de un guardado cierra la espera
    /// de las series que viajaban en él; las tocadas después siguen
    /// esperando la suya.
    private func settlePendingSets(upTo revision: Int) {
        let settled = pendingSetRevisions.filter { $0.value <= revision }.map(\.key)
        for key in settled {
            pendingSetRevisions.removeValue(forKey: key)
            pendingSetKeys.remove(key)
        }
    }

    func toggleSet(session: Int, exerciseId: String, setIndex: Int, sets: Int) async {
        guard !isResetting, var quest else { return }
        // Bloqueo por día planeado también aquí: antes de ese día
        // no se marca ninguna Hecha; atrasada, disponible.
        guard HSTLogic.sessionSchedule(quest: quest)?.locked != true else { return }
        let key = String(session)
        var perExercise = quest.progress.checks[key] ?? [:]
        var checks = perExercise[exerciseId] ?? Array(repeating: false, count: sets)
        if checks.count < sets {
            checks += Array(repeating: false, count: sets - checks.count)
        }
        // Secuencial inverso también aquí, no solo en el botón:
        // deshacer solo la última marcada (3→2→1), marcar solo la
        // primera pendiente. Deshacer todas es «Reiniciar
        // ejercicio».
        guard HSTLogic.canToggleSet(checks: checks, sets: sets, setIndex: setIndex) else { return }
        checks[setIndex].toggle()
        perExercise[exerciseId] = checks
        quest.progress.checks[key] = perExercise
        self.quest = quest
        markLocalChange()
        let pendingKey = "\(session)|\(exerciseId)|\(setIndex)"
        pendingSetRevisions[pendingKey] = localRevision
        pendingSetKeys.insert(pendingKey)
        scheduleSave()
    }

    /// Reset por ejercicio: deselecciona todas las series Hecha
    /// de ese ejercicio y lo vuelve al estado 0, sin tocar otros
    /// ejercicios, kilos ni orden.
    func resetExercise(session: Int, exerciseId: String, sets: Int) {
        guard !isResetting, var quest else { return }
        guard HSTLogic.sessionSchedule(quest: quest)?.locked != true else { return }
        let key = String(session)
        var perExercise = quest.progress.checks[key] ?? [:]
        perExercise[exerciseId] = Array(repeating: false, count: sets)
        quest.progress.checks[key] = perExercise
        self.quest = quest
        markLocalChange()
        scheduleSave()
    }

    /// Reordena los ejercicios de la sesión (máquina ocupada:
    /// saltas a otro sin perder series, que van por id). El orden
    /// que dejas persiste como nuevo orden base para el día
    /// siguiente y se puede volver a cambiar en el momento.
    func moveExercise(id: String, delta: Int) {
        guard !isResetting, var quest else { return }
        var exercises = orderedExercises(quest.exercises)
        guard let from = exercises.firstIndex(where: { $0.id == id }) else { return }
        let to = from + delta
        guard exercises.indices.contains(to) else { return }
        exercises.swapAt(from, to)
        quest.exercises = withExerciseOrder(exercises)
        self.quest = quest
        markLocalChange()
        scheduleSave()
    }

    /// Inserción en el hueco destino al soltar el arrastre en
    /// Misión, espejo de `reorderByInsertion` de web: `gap` es
    /// la posición entre cajas en la lista original (0 = antes
    /// de la primera, count = después de la última). Nunca es
    /// un intercambio con la caja destino.
    func insertExercise(id: String, gap: Int) {
        guard !isResetting, var quest else { return }
        var exercises = orderedExercises(quest.exercises)
        guard let from = exercises.firstIndex(where: { $0.id == id }) else { return }
        let item = exercises.remove(at: from)
        var target = gap
        if target > from { target -= 1 }
        target = min(max(target, 0), exercises.count)
        guard target != from else { return }
        exercises.insert(item, at: target)
        quest.exercises = withExerciseOrder(exercises)
        self.quest = quest
        markLocalChange()
        scheduleSave()
    }

    /// Enlace público para compartir mi rutina con otra cuenta.
    func routineShareURL() async -> URL? {
        do {
            let share = try await api.createRoutineShare()
            return URL(string: "https://hstquest.com/rutina/\(share.code)")
        } catch {
            errorMessage = error.localizedDescription
            return nil
        }
    }

    /// Guardado coalescido para toques seguidos (marcar series): un
    /// solo PUT del estado tras 600 ms sin toques, en vez de un PUT
    /// completo por serie. Las acciones importantes (completar,
    /// ajustes, peso) guardan al instante con save().
    private var pendingSave: Task<Void, Never>?
    /// Si algún cambio coalescido debe avisar si el guardado falla
    /// (marcar series), el aviso se conserva aunque después llegue
    /// un cambio silencioso (la apariencia) al mismo guardado.
    private var pendingSaveReportsFailure = false
    /// Revisión de los cambios locales: cada toque o edición la
    /// sube. Una respuesta del servidor solo se aplica si nadie ha
    /// tocado nada desde que salió su PUT; si hay cambios más
    /// nuevos, la respuesta vieja se descarta y manda lo local, que
    /// ya tiene su guardado en camino. Sin esto, marcar una serie
    /// mientras el PUT anterior viajaba hacía que su confirmación
    /// pisara el toque y la serie se deseleccionara sola hasta que
    /// el siguiente guardado lo estabilizaba.
    private var localRevision = 0
    /// Un solo PUT en vuelo: los guardados se serializan para que
    /// una petición vieja nunca llegue al servidor después de una
    /// nueva y la pise allí. Quien pide guardar durante el vuelo
    /// deja la petición anotada y el bucle la atiende al terminar.
    private var saveInFlight = false
    private var saveQueued = false
    private var queuedSaveReportsFailure = false

    private func markLocalChange() {
        localRevision += 1
    }

    private func scheduleSave(silentOnFailure: Bool = false) {
        isSaving = true
        pendingSaveReportsFailure = pendingSaveReportsFailure || !silentOnFailure
        pendingSave?.cancel()
        pendingSave = Task { [weak self] in
            try? await Task.sleep(for: .milliseconds(600))
            guard !Task.isCancelled, let self else { return }
            let reportsFailure = pendingSaveReportsFailure
            pendingSaveReportsFailure = false
            // Esta tarea deja de ser el guardado pendiente antes de
            // guardar: save() cancela pendingSave, y si siguiera
            // apuntando a esta tarea se cancelaría a sí misma,
            // abortando el PUT en URLSession («sin conexión» falso
            // al marcar una serie o cambiar la apariencia).
            pendingSave = nil
            await save(silentOnFailure: !reportsFailure)
        }
    }

    @discardableResult
    func completeCurrentSession() async
        -> (xp: Int, isBoss: Bool, isLast: Bool, session: HSTLogic.Session,
            health: HealthKitManager.WriteResult)? {
        guard !isResetting, var quest, let session = currentSession else { return nil }
        // Ni completar antes del día planeado; atrasada, su fecha
        // real recalcula el futuro.
        guard HSTLogic.sessionSchedule(quest: quest)?.locked != true else { return nil }
        quest.progress.completed[String(session.idx)] = CompletedSession(
            date: ISO8601DateFormatter().string(from: Date()),
            xp: HSTLogic.xp(for: session)
        )
        quest.xp += HSTLogic.xp(for: session)
        // Tonelaje de por vida entre ciclos para su medalla.
        quest.stats.tonnageKg += HSTLogic.tonnage(exercises: quest.exercises, session: session)
        quest.progress.current = min(session.idx + 1, sessions.count)
        if quest.progress.current >= sessions.count {
            quest.phase = "regen"
            quest.regenStart = ISO8601DateFormatter().string(from: Date())
        }
        stampMedals(in: &quest)
        self.quest = quest
        markLocalChange()
        await save()
        // Entrenamiento a Apple Health si está conectado; un fallo de
        // Salud nunca bloquea completar la sesión.
        let totalSets = quest.exercises.reduce(0) { $0 + $1.sets }
        let healthResult = await health.saveWorkout(
            cycle: quest.profile.cycle, sessionIndex: session.idx,
            totalSets: totalSets
        )
        return (
            xp: HSTLogic.xp(for: session), isBoss: session.isBoss,
            isLast: session.idx == sessions.count - 1, session: session,
            health: healthResult
        )
    }

    func createQuest(
        name: String, variant: String, negatives: Bool, decond: Int,
        boostPercent: Int = 0, exercises: [Exercise]
    ) async {
        guard !isResetting else { return }
        quest = QuestState(
            profile: Profile(
                name: name.trimmingCharacters(in: .whitespaces).isEmpty
                    ? String(
                        localized: "Héroe",
                        bundle: .hstLocalized, locale: .app
                    ) : name.trimmingCharacters(in: .whitespaces),
                variant: variant, negatives: negatives,
                decond: min(14, max(9, decond)), cycle: 1,
                boostPercent: boostPercent == 10 || boostPercent == 20 ? boostPercent : 0,
                cycleStartDate: HSTLogic.localDateKey(Date())
            ),
            exercises: exercises,
            progress: Progress(current: 0, completed: [:], checks: [:]),
            xp: 0, weightLogs: [], phase: "training", regenStart: nil,
            theme: effectiveTheme,
            weightUnit: weightUnit.rawValue,
            createdAt: ISO8601DateFormatter().string(from: Date())
        )
        noticeMessage = String(
            localized: "Aventura creada. Primera misión: sesión 1 al \(HSTLogic.firstSessionPercent(boostPercent: boostPercent))%.",
            bundle: .hstLocalized, locale: .app
        )
        markLocalChange()
        await save()
    }

    /// Ciclo siguiente tras regenerar: +2,5 kg tren superior, +5 kg
    /// tren inferior, conservando héroe, XP, peso e historial.
    func startNextCycle() async {
        guard !isResetting, var quest else { return }
        quest.exercises = quest.exercises.map { exercise in
            var next = exercise
            let bump = exercise.group == "upper" ? 2.5 : 5.0
            if next.rm15 > 0 { next.rm15 += bump }
            if next.rm10 > 0 { next.rm10 += bump }
            if next.rm5 > 0 { next.rm5 += bump }
            return next
        }
        quest.profile.cycle += 1
        quest.profile.cycleStartDate = HSTLogic.localDateKey(Date())
        quest.phase = "training"
        quest.regenStart = nil
        quest.progress = Progress(current: 0, completed: [:], checks: [:])
        stampMedals(in: &quest)
        self.quest = quest
        markLocalChange()
        await save()
    }

    /// Antes de reiniciar se cancela el guardado coalescido y se
    /// espera al PUT que ya viaje: si confirmara después del
    /// reinicio, resucitaría en el servidor el progreso borrado.
    /// Mientras tanto isResetting bloquea cambios y guardados.
    private func prepareReset() async -> Bool {
        guard !isResetting else { return false }
        isResetting = true
        pendingSave?.cancel()
        pendingSave = nil
        pendingSaveReportsFailure = false
        saveQueued = false
        queuedSaveReportsFailure = false
        pendingSetKeys = []
        pendingSetRevisions = [:]
        markLocalChange()
        while saveInFlight {
            try? await Task.sleep(for: .milliseconds(50))
        }
        isSaving = false
        return true
    }

    private func finishReset() {
        isResetting = false
        isSaving = false
    }

    /// Soft reset: bloque 1 prístino conservando héroe,
    /// configuración, ejercicios y máximos, apariencia y foto de
    /// perfil. El estado limpio se guarda con el mismo PUT de
    /// siempre y las fotos de progreso se borran en el servidor
    /// (lista autoritativa: puede haber fotos de otro dispositivo)
    /// y en memoria. Si alguna foto no se borra, el progreso ya
    /// está reiniciado y el aviso dice que repetir el soft reset
    /// termina el borrado.
    @discardableResult
    func softResetQuest() async -> Bool {
        guard await prepareReset() else { return false }
        defer { finishReset() }
        guard let current = quest else { return false }
        do {
            let next = HSTLogic.softReset(quest: current)
            let confirmed = try await api.saveState(next)
            quest = confirmed ?? next
            applyLocalThemeToQuest()
            markLocalChange()
            var remaining = try await api.progressPhotos()
            photos = remaining
            var failures = 0
            for photo in remaining {
                do {
                    try await api.deleteProgressPhoto(id: photo.id)
                    remaining.removeAll { $0.id == photo.id }
                    photos = remaining
                } catch is CancellationError {
                    throw CancellationError()
                } catch {
                    failures += 1
                }
            }
            if failures > 0 {
                errorMessage = String(
                    localized: "El progreso se reinició, pero \(failures) foto(s) de progreso no se pudieron borrar. Repite el soft reset para terminar de borrarlas.",
                    bundle: .hstLocalized, locale: .app
                )
                return false
            }
            noticeMessage = String(
                localized: "Soft reset hecho: bloque 1 prístino, con tus ejercicios y máximos.",
                bundle: .hstLocalized, locale: .app
            )
            return true
        } catch is CancellationError {
            return false
        } catch {
            errorMessage = error.localizedDescription
            return false
        }
    }

    /// Hard reset: día 0. El servidor borra estado —también
    /// ejercicios, máximos y configuración— y fotos de progreso;
    /// la cuenta y la foto de perfil se conservan y la app vuelve
    /// a la configuración inicial.
    @discardableResult
    func hardResetQuest() async -> Bool {
        guard await prepareReset() else { return false }
        defer { finishReset() }
        do {
            try await api.deleteState()
            quest = nil
            photos = []
            noticeMessage = String(
                localized: "Hard reset hecho. Día 0: a configurar de nuevo.",
                bundle: .hstLocalized, locale: .app
            )
            return true
        } catch is CancellationError {
            return false
        } catch {
            errorMessage = error.localizedDescription
            return false
        }
    }

    /// Compatibilidad: el reinicio histórico era el hard reset.
    func resetQuest() async {
        await hardResetQuest()
    }

    /// Devuelve si la foto quedó guardada: quien llama (celebración,
    /// detalle del Mapa) confirma el éxito o muestra el error dentro
    /// de su ventana, sin cerrar ni perder la preview.
    @discardableResult
    func uploadProgressPhoto(imageData: Data, session: HSTLogic.Session) async -> Bool {
        guard let quest else { return false }
        do {
            let photo = try await api.uploadProgressPhoto(
                imageData: imageData, cycle: quest.profile.cycle,
                block: session.block, sessionIndex: session.idx
            )
            photos = (photos.filter { $0.id != photo.id } + [photo])
                .sorted { ($0.cycle, $0.session) < ($1.cycle, $1.session) }
            // La sexta foto sella Archivo vivo con la fecha de hoy.
            // Se relee el estado actual (el guard inicial ya
            // desempaquetó `quest`, así que un `if var quest`
            // intentaba desempaquetar un no-opcional y no compilaba;
            // y tras el await el estado pudo cambiar).
            if var current = self.quest {
                let before = current.medals
                stampMedals(in: &current)
                if current.medals != before {
                    self.quest = current
                    markLocalChange()
                    scheduleSave(silentOnFailure: true)
                }
            }
            return true
        } catch is CancellationError {
            return false
        } catch {
            errorMessage = error.localizedDescription
            return false
        }
    }

    func deleteProgressPhoto(id: String) async {
        do {
            try await api.deleteProgressPhoto(id: id)
            photos.removeAll { $0.id == id }
        } catch is CancellationError {
            return
        } catch {
            errorMessage = error.localizedDescription
        }
    }

    /// Devuelve si la foto quedó guardada: el diálogo de encuadre
    /// se cierra solo con éxito y conserva el encuadre si falla.
    @discardableResult
    func uploadAvatar(imageData: Data) async -> Bool {
        do {
            let url = try await api.uploadAvatar(imageData: imageData)
            user?.avatarUrl = url
            return true
        } catch is CancellationError {
            return false
        } catch {
            errorMessage = error.localizedDescription
            return false
        }
    }

    func deleteAvatar() async {
        do {
            try await api.deleteAvatar()
            user?.avatarUrl = nil
        } catch is CancellationError {
            return
        } catch {
            errorMessage = error.localizedDescription
        }
    }

    /// Guardar Ajustes como en la web: si cambia la estructura del
    /// ciclo (variante o negativas), el progreso se reinicia.
    func saveSettings(
        name: String, variant: String, negatives: Bool, decond: Int,
        boostPercent: Int = 0, theme: String, exercises: [Exercise]
    ) async {
        guard !isResetting, var quest else { return }
        let cleanBoost = boostPercent == 10 || boostPercent == 20 ? boostPercent : 0
        let structureChanged = variant != quest.profile.variant
            || negatives != quest.profile.negatives
            || cleanBoost != (quest.profile.boostPercent ?? 0)
        quest.profile.name = name.trimmingCharacters(in: .whitespaces).isEmpty
            ? quest.profile.name : name.trimmingCharacters(in: .whitespaces)
        quest.profile.variant = variant
        quest.profile.negatives = negatives
        quest.profile.decond = min(14, max(9, decond))
        quest.profile.boostPercent = cleanBoost
        quest.theme = theme
        themeOverride = theme
        persistLocalTheme(theme)
        quest.exercises = exercises
        if structureChanged {
            quest.profile.cycleStartDate = HSTLogic.localDateKey(Date())
            quest.progress = Progress(current: 0, completed: [:], checks: [:])
            quest.phase = "training"
            quest.regenStart = nil
        }
        self.quest = quest
        markLocalChange()
        await save()
    }

    @discardableResult
    func addWeight(kg: Double) async -> HealthKitManager.WriteResult {
        guard !isResetting, var quest, kg > 0 else { return .notConnected }
        quest.weightLogs.append(WeightLog(
            date: ISO8601DateFormatter().string(from: Date()), kg: kg
        ))
        self.quest = quest
        markLocalChange()
        await save()
        // Copia local en Apple Health si está conectado, sin duplicar.
        return await health.saveWeight(kg: kg)
    }

    /// `silentOnFailure` es solo para la copia de la apariencia en
    /// la cuenta: es una preferencia local ya aplicada y persistida,
    /// y un fallo de red no debe convertirse en alerta. El resto de
    /// guardados avisa como siempre.
    ///
    /// Fiabilidad del marcado: un solo PUT en vuelo (serializado) y
    /// la respuesta solo se aplica si la revisión local no ha
    /// cambiado desde que salió la petición. Un toque durante el
    /// vuelo sube la revisión, así que la confirmación vieja no
    /// puede desmarcar la serie; lo local manda y su guardado ya
    /// está coalescido o encolado detrás de este.
    private func save(silentOnFailure: Bool = false) async {
        // Durante un reinicio ningún guardado sale: resucitaría el
        // progreso borrado. El reinicio usa la API directamente.
        guard !isResetting else {
            isSaving = false
            return
        }
        let reportsFailure = !silentOnFailure || pendingSaveReportsFailure
        pendingSave?.cancel()
        pendingSave = nil
        pendingSaveReportsFailure = false
        guard quest != nil else {
            isSaving = false
            return
        }
        isSaving = true
        if saveInFlight {
            // Ya hay un PUT viajando: este guardado queda encolado y
            // el bucle en vuelo lo atiende con el estado más nuevo
            // en cuanto el servidor confirme el anterior.
            saveQueued = true
            queuedSaveReportsFailure = queuedSaveReportsFailure || reportsFailure
            return
        }
        saveInFlight = true
        var currentReportsFailure = reportsFailure
        while true {
            guard let snapshot = quest else { break }
            let revisionAtStart = localRevision
            do {
                let confirmed = try await api.saveState(snapshot)
                settlePendingSets(upTo: revisionAtStart)
                if localRevision == revisionAtStart {
                    // Nadie tocó nada durante el vuelo: la
                    // confirmación del servidor es el estado bueno.
                    var next = confirmed ?? snapshot
                    // Un servidor anterior a las medallas 3D descarta
                    // `medals`/`stats` al guardar: no se pierde el
                    // registro local por su confirmación.
                    if next.medals.isEmpty && !snapshot.medals.isEmpty {
                        next.medals = snapshot.medals
                    }
                    if next.stats.tonnageKg == 0 && snapshot.stats.tonnageKg > 0 {
                        next.stats = snapshot.stats
                    }
                    quest = next
                    applyLocalThemeToQuest()
                }
                // Con cambios más nuevos, la respuesta vieja se
                // descarta: aplicar pisaría toques posteriores.
            } catch is CancellationError {
                // Cancelado: no es un error ni una alerta.
                settlePendingSets(upTo: revisionAtStart)
                break
            } catch {
                settlePendingSets(upTo: revisionAtStart)
                if currentReportsFailure {
                    errorMessage = error.localizedDescription
                }
                // Si durante el vuelo llegaron cambios que pidieron
                // guardar, se intenta una vez con el estado nuevo;
                // si no, el fallo ya quedó avisado (o era silencioso).
                if !saveQueued { break }
            }
            if saveQueued {
                saveQueued = false
                currentReportsFailure = queuedSaveReportsFailure
                queuedSaveReportsFailure = false
                continue
            }
            break
        }
        saveInFlight = false
        saveQueued = false
        queuedSaveReportsFailure = false
        // Si queda un guardado coalescido esperando su turno, el
        // indicador sigue hasta que ese también confirme.
        isSaving = pendingSave != nil
    }

    func assetURL(_ path: String?) -> URL? { api.assetURL(path) }
}
