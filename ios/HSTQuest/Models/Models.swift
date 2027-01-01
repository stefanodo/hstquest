import Foundation

/// Modelos que espejan los DTO del backend (server/dtos.ts → OpenAPI).
/// La fuente de verdad sigue siendo el backend; aquí solo se decodifica.
struct User: Codable, Identifiable, Equatable {
    let id: String
    var name: String
    var email: String?
    var picture: String?
    var avatarUrl: String?
    var provider: String // "google" | "demo" hoy; "apple" cuando entre Sign in with Apple

    /// Misma precedencia que la web (HeroAvatar.resolveAvatarSrc):
    /// foto subida propia, foto de Google, iniciales.
    var avatarPath: String? { avatarUrl ?? picture }

    var initials: String {
        let parts = name.split(separator: " ").prefix(2)
        let letters = parts.compactMap { $0.first }.map(String.init).joined()
        return letters.isEmpty ? "H" : letters.uppercased()
    }
}

struct AuthConfig: Codable, Equatable {
    var googleClientId: String?
    /// Cliente OAuth iOS (identificador público) servido por la API.
    var googleIosClientId: String?
    /// Confirmación por correo tras borrar la cuenta: activa solo
    /// si el servidor tiene proveedor configurado. Opcional para
    /// no romper contra servidores anteriores.
    var emailConfirmation: Bool?
}

struct Profile: Codable, Equatable {
    var name: String
    var variant: String // "full" | "short"
    var negatives: Bool
    var decond: Int
    var cycle: Int
    /// Boost Performance 10/20; 0/ausente = Desarrollo.
    var boostPercent: Int? = nil
    /// Fecha local (YYYY-MM-DD) de inicio del ciclo: ancla el
    /// calendario lun/mié/vie del Mapa. Ausente en estados
    /// anteriores; se deriva sin reescribir historia.
    var cycleStartDate: String? = nil
}

struct Exercise: Codable, Identifiable, Equatable {
    var id: String
    var name: String
    var group: String // "upper" | "lower"
    var sets: Int
    var rm15: Double
    var rm10: Double
    var rm5: Double
    /// Posición en la sesión, separada del id estable (las series
    /// marcadas van por id): reordenar en plena sesión o al día
    /// siguiente no rompe el progreso. Opcional en estados
    /// anteriores a v1.9.0, que se migran por posición en el array.
    var order: Int? = nil
}

/// Ejercicios en orden de sesión, con migración de estados sin
/// `order` por su posición original. Espejo de orderedExercises.
func orderedExercises(_ exercises: [Exercise]) -> [Exercise] {
    exercises.enumerated()
        .sorted { a, b in
            let orderA = a.element.order ?? a.offset
            let orderB = b.element.order ?? b.offset
            return orderA == orderB ? a.offset < b.offset : orderA < orderB
        }
        .map(\.element)
}

/// Reindexa `order` a 0...n-1 siguiendo la secuencia dada.
func withExerciseOrder(_ exercises: [Exercise]) -> [Exercise] {
    exercises.enumerated().map { index, exercise in
        var next = exercise
        next.order = index
        return next
    }
}

/// Rutina compartida recibida por enlace: estructura sin pesos.
struct SharedExercise: Codable, Equatable {
    var name: String
    var group: String
    var sets: Int
    var order: Int
}

struct RoutineShare: Codable, Equatable {
    var code: String
    var sharedBy: String
    var variant: String
    var negatives: Bool
    var decond: Int
    var exercises: [SharedExercise]
    var createdAt: String
    var expiresAt: String
}

struct RoutineShareResponse: Codable { var share: RoutineShare }

struct CompletedSession: Codable, Equatable {
    var date: String
    var xp: Int
}

struct Progress: Codable, Equatable {
    var current: Int
    var completed: [String: CompletedSession]
    var checks: [String: [String: [Bool]]]
}

struct WeightLog: Codable, Equatable, Identifiable {
    var date: String
    var kg: Double
    var id: String { date }
}

/// Medalla ganada: fecha ISO o nil si ya estaba ganada antes de
/// que existiera el registro (se muestra sin fecha, nunca se
/// inventa una). Espejo del DTO `medals`.
struct MedalRecord: Codable, Equatable {
    var earnedAt: String?
}

/// Estadísticas de por vida entre ciclos (tonelaje acumulado).
struct QuestStats: Codable, Equatable {
    var tonnageKg: Double = 0
}

struct QuestState: Codable, Equatable {
    var profile: Profile
    var exercises: [Exercise]
    var progress: Progress
    var xp: Int
    var weightLogs: [WeightLog]
    var phase: String // "training" | "regen"
    var regenStart: String?
    var theme: String
    /// Unidad de peso del switch de Ajustes ("kg" | "lb", kg por
    /// defecto e independiente del idioma). Solo presentación y
    /// entrada: los pesos guardados siguen en kg.
    var weightUnit: String = "kg"
    var createdAt: String
    /// Registro permanente de medallas por id; vacío en estados
    /// anteriores a las medallas 3D.
    var medals: [String: MedalRecord] = [:]
    var stats: QuestStats = QuestStats()

    private enum CodingKeys: String, CodingKey {
        case profile, exercises, progress, xp, weightLogs, phase, regenStart, theme, weightUnit, createdAt
        case medals, stats
    }

    init(
        profile: Profile, exercises: [Exercise], progress: Progress,
        xp: Int, weightLogs: [WeightLog], phase: String,
        regenStart: String?, theme: String, weightUnit: String = "kg", createdAt: String,
        medals: [String: MedalRecord] = [:], stats: QuestStats = QuestStats()
    ) {
        self.profile = profile
        self.exercises = exercises
        self.progress = progress
        self.xp = xp
        self.weightLogs = weightLogs
        self.phase = phase
        self.regenStart = regenStart
        self.theme = theme
        self.weightUnit = weightUnit
        self.createdAt = createdAt
        self.medals = medals
        self.stats = stats
    }

    /// Estados y servidores anteriores no traen `medals` ni
    /// `stats`: se decodifican con su defecto vacío en vez de
    /// fallar, igual que el DTO los acepta opcionales.
    init(from decoder: Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        profile = try container.decode(Profile.self, forKey: .profile)
        exercises = try container.decode([Exercise].self, forKey: .exercises)
        progress = try container.decode(Progress.self, forKey: .progress)
        xp = try container.decode(Int.self, forKey: .xp)
        weightLogs = try container.decode([WeightLog].self, forKey: .weightLogs)
        phase = try container.decode(String.self, forKey: .phase)
        regenStart = try container.decodeIfPresent(String.self, forKey: .regenStart)
        theme = try container.decode(String.self, forKey: .theme)
        // Estados y servidores anteriores no traen la unidad: kg.
        weightUnit = try container.decodeIfPresent(String.self, forKey: .weightUnit) ?? "kg"
        createdAt = try container.decode(String.self, forKey: .createdAt)
        medals = try container.decodeIfPresent(
            [String: MedalRecord].self, forKey: .medals
        ) ?? [:]
        stats = try container.decodeIfPresent(
            QuestStats.self, forKey: .stats
        ) ?? QuestStats()
    }

    /// Contrato completo con el DTO (server/dtos.ts): `regenStart` es
    /// `string | null` obligatorio. La codificación sintetizada de Swift
    /// omite los opcionales nil (encodeIfPresent) y el backend lo
    /// rechazaba como undefined al tocar «Hecha»; aquí se codifica
    /// siempre, con null cuando no hay regeneración, igual que la web.
    func encode(to encoder: Encoder) throws {
        var container = encoder.container(keyedBy: CodingKeys.self)
        try container.encode(profile, forKey: .profile)
        try container.encode(exercises, forKey: .exercises)
        try container.encode(progress, forKey: .progress)
        try container.encode(xp, forKey: .xp)
        try container.encode(weightLogs, forKey: .weightLogs)
        try container.encode(phase, forKey: .phase)
        try container.encode(regenStart, forKey: .regenStart)
        try container.encode(theme, forKey: .theme)
        try container.encode(weightUnit, forKey: .weightUnit)
        try container.encode(createdAt, forKey: .createdAt)
        try container.encode(medals, forKey: .medals)
        try container.encode(stats, forKey: .stats)
    }
}

struct ProgressPhoto: Codable, Identifiable, Equatable {
    var id: String
    var cycle: Int
    var block: Int
    var session: Int
    var url: String
    var createdAt: String
    var updatedAt: String
}

struct UserResponse: Codable { var user: User }
struct StateResponse: Codable { var state: QuestState? }
struct ProgressPhotosResponse: Codable { var photos: [ProgressPhoto] }
struct OKResponse: Codable { var ok: Bool }
struct APIErrorBody: Codable {
    struct Inner: Codable { var code: String; var message: String }
    var error: Inner
}
