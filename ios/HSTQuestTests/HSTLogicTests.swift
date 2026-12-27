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
}
