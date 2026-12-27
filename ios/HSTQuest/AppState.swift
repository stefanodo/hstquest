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
    var errorMessage: String?
    /// Preferencia de apariencia de este iPhone, aplicada al instante
    /// desde Ajustes y persistida en local (UserDefaults), como la
    /// preferencia local de la web. Manda sobre la guardada en la
    /// aventura: cambiar de claro a oscuro no depende del servidor.
    /// Sin preferencia local manda la de la cuenta; sin aventura,
    /// Auto (el modo del iPhone).
    var themeOverride: String?

    private static let themeDefaultsKey = "hst-quest:theme"

    init() {
        let stored = UserDefaults.standard.string(forKey: Self.themeDefaultsKey)
        themeOverride = ["auto", "light", "dark"].contains(stored ?? "")
            ? stored : nil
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
            scheduleSave(silentOnFailure: true)
        }
    }

    private let api = APIClient()
    let auth = AuthService()
    let health = HealthKitManager()

    var sessions: [HSTLogic.Session] { HSTLogic.sessions(profile: quest?.profile) }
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
        return HSTLogic.medals(profile: quest.profile, completed: quest.progress.completed, streak: streak)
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
            photos = (await photosTask) ?? []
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
        photos = (await photosTask) ?? []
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

    func signInDemo(name: String) async throws {
        user = try await api.loginDemo(name: name)
        try await loadQuestAndPhotos()
    }

    func logout() async {
        auth.signOutGoogle()
        try? await api.logout()
        user = nil
        quest = nil
        photos = []
    }

    func toggleSet(session: Int, exerciseId: String, setIndex: Int, sets: Int) async {
        guard var quest else { return }
        let key = String(session)
        var perExercise = quest.progress.checks[key] ?? [:]
        var checks = perExercise[exerciseId] ?? Array(repeating: false, count: sets)
        if checks.count < sets {
            checks += Array(repeating: false, count: sets - checks.count)
        }
        checks[setIndex].toggle()
        perExercise[exerciseId] = checks
        quest.progress.checks[key] = perExercise
        self.quest = quest
        scheduleSave()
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

    private func scheduleSave(silentOnFailure: Bool = false) {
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
        guard var quest, let session = currentSession else { return nil }
        quest.progress.completed[String(session.idx)] = CompletedSession(
            date: ISO8601DateFormatter().string(from: Date()),
            xp: HSTLogic.xp(for: session)
        )
        quest.xp += HSTLogic.xp(for: session)
        quest.progress.current = min(session.idx + 1, sessions.count)
        if quest.progress.current >= sessions.count {
            quest.phase = "regen"
            quest.regenStart = ISO8601DateFormatter().string(from: Date())
        }
        self.quest = quest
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
        exercises: [Exercise]
    ) async {
        quest = QuestState(
            profile: Profile(
                name: name.trimmingCharacters(in: .whitespaces).isEmpty
                    ? "Héroe" : name.trimmingCharacters(in: .whitespaces),
                variant: variant, negatives: negatives,
                decond: min(14, max(9, decond)), cycle: 1
            ),
            exercises: exercises,
            progress: Progress(current: 0, completed: [:], checks: [:]),
            xp: 0, weightLogs: [], phase: "training", regenStart: nil,
            theme: effectiveTheme,
            createdAt: ISO8601DateFormatter().string(from: Date())
        )
        await save()
    }

    /// Ciclo siguiente tras regenerar: +2,5 kg tren superior, +5 kg
    /// tren inferior, conservando héroe, XP, peso e historial.
    func startNextCycle() async {
        guard var quest else { return }
        quest.exercises = quest.exercises.map { exercise in
            var next = exercise
            let bump = exercise.group == "upper" ? 2.5 : 5.0
            if next.rm15 > 0 { next.rm15 += bump }
            if next.rm10 > 0 { next.rm10 += bump }
            if next.rm5 > 0 { next.rm5 += bump }
            return next
        }
        quest.profile.cycle += 1
        quest.phase = "training"
        quest.regenStart = nil
        quest.progress = Progress(current: 0, completed: [:], checks: [:])
        self.quest = quest
        await save()
    }

    func resetQuest() async {
        do {
            try await api.deleteState()
            quest = nil
            photos = []
        } catch is CancellationError {
            return
        } catch {
            errorMessage = error.localizedDescription
        }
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

    func uploadAvatar(imageData: Data) async {
        do {
            let url = try await api.uploadAvatar(imageData: imageData)
            user?.avatarUrl = url
        } catch is CancellationError {
            return
        } catch {
            errorMessage = error.localizedDescription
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
        theme: String, exercises: [Exercise]
    ) async {
        guard var quest else { return }
        let structureChanged = variant != quest.profile.variant
            || negatives != quest.profile.negatives
        quest.profile.name = name.trimmingCharacters(in: .whitespaces).isEmpty
            ? quest.profile.name : name.trimmingCharacters(in: .whitespaces)
        quest.profile.variant = variant
        quest.profile.negatives = negatives
        quest.profile.decond = min(14, max(9, decond))
        quest.theme = theme
        themeOverride = theme
        persistLocalTheme(theme)
        quest.exercises = exercises
        if structureChanged {
            quest.progress = Progress(current: 0, completed: [:], checks: [:])
            quest.phase = "training"
            quest.regenStart = nil
        }
        self.quest = quest
        await save()
    }

    @discardableResult
    func addWeight(kg: Double) async -> HealthKitManager.WriteResult {
        guard var quest, kg > 0 else { return .notConnected }
        quest.weightLogs.append(WeightLog(
            date: ISO8601DateFormatter().string(from: Date()), kg: kg
        ))
        self.quest = quest
        await save()
        // Copia local en Apple Health si está conectado, sin duplicar.
        return await health.saveWeight(kg: kg)
    }

    /// `silentOnFailure` es solo para la copia de la apariencia en
    /// la cuenta: es una preferencia local ya aplicada y persistida,
    /// y un fallo de red no debe convertirse en alerta. El resto de
    /// guardados avisa como siempre.
    private func save(silentOnFailure: Bool = false) async {
        pendingSave?.cancel()
        pendingSave = nil
        pendingSaveReportsFailure = false
        guard let quest else { return }
        do {
            self.quest = try await api.saveState(quest) ?? quest
            applyLocalThemeToQuest()
        } catch is CancellationError {
            // Cancelado por un guardado más nuevo: no es un error.
            return
        } catch {
            if !silentOnFailure {
                errorMessage = error.localizedDescription
            }
        }
    }

    func assetURL(_ path: String?) -> URL? { api.assetURL(path) }
}
