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

    static func blocks(profile: Profile?) -> [Block] {
        let reps = profile?.variant == "short" ? [10, 5] : [15, 10, 5]
        var out = reps.map { Block(reps: $0, label: "\($0) repeticiones", boss: "Jefe \($0)RM", negatives: false) }
        if profile?.negatives == true {
            out.append(Block(reps: 5, label: "Negativas excéntricas", boss: "Jefe Negativas", negatives: true))
        }
        return out
    }

    static func sessions(profile: Profile?) -> [Session] {
        var out: [Session] = []
        for (blockIndex, block) in blocks(profile: profile).enumerated() {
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
}
