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
}

struct AuthConfig: Codable, Equatable {
    var googleClientId: String?
    /// Cliente OAuth iOS (identificador público) servido por la API.
    var googleIosClientId: String?
    var demoEnabled: Bool
}

struct Profile: Codable, Equatable {
    var name: String
    var variant: String // "full" | "short"
    var negatives: Bool
    var decond: Int
    var cycle: Int
}

struct Exercise: Codable, Identifiable, Equatable {
    var id: String
    var name: String
    var group: String // "upper" | "lower"
    var sets: Int
    var rm15: Double
    var rm10: Double
    var rm5: Double
}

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

struct QuestState: Codable, Equatable {
    var profile: Profile
    var exercises: [Exercise]
    var progress: Progress
    var xp: Int
    var weightLogs: [WeightLog]
    var phase: String // "training" | "regen"
    var regenStart: String?
    var theme: String
    var createdAt: String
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
