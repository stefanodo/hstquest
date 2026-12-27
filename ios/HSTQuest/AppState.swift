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
    var loading = true
    var errorMessage: String?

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
        do {
            config = try await api.authConfig()
            user = try await api.me()
            quest = try await api.state()
            photos = (try? await api.progressPhotos()) ?? []
            // Sin pedir permiso: solo lee si ya estaba conectado.
            await health.refreshLatestWeight()
        } catch {
            // Sin sesión la API responde 401: es el estado normal al abrir.
            user = nil
            quest = nil
        }
    }

    /// Acceso con Google nativo: hoja del SDK oficial, ID token al
    /// backend y misma cuenta/sesión que en la web.
    func signInWithGoogle() async throws {
        if config == nil {
            config = try? await api.authConfig()
        }
        let credential = try await auth.signInWithGoogle(config: config)
        user = try await api.loginGoogle(credential: credential)
        quest = try await api.state()
        photos = (try? await api.progressPhotos()) ?? []
    }

    func signInDemo(name: String) async throws {
        user = try await api.loginDemo(name: name)
        quest = try await api.state()
        photos = (try? await api.progressPhotos()) ?? []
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
        await save()
    }

    @discardableResult
    func completeCurrentSession() async
        -> (xp: Int, isBoss: Bool, isLast: Bool, session: HSTLogic.Session)? {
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
        await health.saveWorkout(
            cycle: quest.profile.cycle, sessionIndex: session.idx,
            totalSets: totalSets
        )
        return (
            xp: HSTLogic.xp(for: session), isBoss: session.isBoss,
            isLast: session.idx == sessions.count - 1, session: session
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
            theme: "auto",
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
        } catch {
            errorMessage = error.localizedDescription
        }
    }

    func uploadProgressPhoto(imageData: Data, session: HSTLogic.Session) async {
        guard let quest else { return }
        do {
            let photo = try await api.uploadProgressPhoto(
                imageData: imageData, cycle: quest.profile.cycle,
                block: session.block, sessionIndex: session.idx
            )
            photos = (photos.filter { $0.id != photo.id } + [photo])
                .sorted { ($0.cycle, $0.session) < ($1.cycle, $1.session) }
        } catch {
            errorMessage = error.localizedDescription
        }
    }

    func deleteProgressPhoto(id: String) async {
        do {
            try await api.deleteProgressPhoto(id: id)
            photos.removeAll { $0.id == id }
        } catch {
            errorMessage = error.localizedDescription
        }
    }

    func uploadAvatar(imageData: Data) async {
        do {
            let url = try await api.uploadAvatar(imageData: imageData)
            user?.avatarUrl = url
        } catch {
            errorMessage = error.localizedDescription
        }
    }

    func deleteAvatar() async {
        do {
            try await api.deleteAvatar()
            user?.avatarUrl = nil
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
        quest.exercises = exercises
        if structureChanged {
            quest.progress = Progress(current: 0, completed: [:], checks: [:])
            quest.phase = "training"
            quest.regenStart = nil
        }
        self.quest = quest
        await save()
    }

    func addWeight(kg: Double) async {
        guard var quest, kg > 0 else { return }
        quest.weightLogs.append(WeightLog(
            date: ISO8601DateFormatter().string(from: Date()), kg: kg
        ))
        self.quest = quest
        await save()
        // Copia local en Apple Health si está conectado, sin duplicar.
        await health.saveWeight(kg: kg)
    }

    private func save() async {
        guard let quest else { return }
        do {
            self.quest = try await api.saveState(quest) ?? quest
        } catch {
            errorMessage = error.localizedDescription
        }
    }

    func assetURL(_ path: String?) -> URL? { api.assetURL(path) }
}
