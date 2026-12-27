import SwiftUI

struct MisionView: View {
    @Environment(AppState.self) private var app

    var body: some View {
        NavigationStack {
            ZStack {
                AmbientBackground()
                ScrollView {
                    VStack(alignment: .leading, spacing: 16) {
                        if let quest = app.quest, let session = app.currentSession {
                            Eyebrow(text: "Misión · \(session.label)")
                            Text(session.isBoss ? session.boss : "Sesión \(session.step + 1) de 6")
                                .font(.largeTitle.weight(.black)).foregroundStyle(.white)
                            Text("Escalera al \(session.pct)% del máximo del bloque.")
                                .foregroundStyle(.white.opacity(0.75))
                            ForEach(quest.exercises) { exercise in
                                exerciseCard(exercise: exercise, session: session, quest: quest)
                            }
                            Button {
                                Task { await app.completeCurrentSession() }
                            } label: {
                                Text("Completar sesión · +\(HSTLogic.xp(for: session)) XP")
                                    .frame(maxWidth: .infinity)
                            }
                            .buttonStyle(.glassProminent)
                            .tint(.orange)
                            .controlSize(.large)
                        } else if app.quest?.phase == "regen" {
                            GlassCard {
                                VStack(alignment: .leading, spacing: 8) {
                                    Eyebrow(text: "Regeneración")
                                    Text("Descanso estratégico en curso. El siguiente ciclo empieza más arriba: +2,5 kg tren superior, +5 kg tren inferior.")
                                        .foregroundStyle(.white.opacity(0.85))
                                }
                            }
                        } else {
                            GlassCard {
                                Text("Sin misión todavía: configura tu aventura en la web.")
                                    .foregroundStyle(.white.opacity(0.8))
                            }
                        }
                    }
                    .padding(20)
                }
            }
            .navigationTitle("Misión")
            .toolbarColorScheme(.dark, for: .navigationBar)
        }
    }

    private func exerciseCard(exercise: Exercise, session: HSTLogic.Session, quest: QuestState) -> some View {
        let checks = quest.progress.checks[String(session.idx)]?[exercise.id]
            ?? Array(repeating: false, count: exercise.sets)
        return GlassCard {
            VStack(alignment: .leading, spacing: 12) {
                HStack {
                    Text(exercise.name).font(.headline).foregroundStyle(.white)
                    Spacer()
                    Text("\(HSTLogic.kg(for: exercise, session: session), specifier: "%.1f") kg")
                        .font(.headline.weight(.black)).foregroundStyle(.orange)
                }
                Text("\(exercise.sets) series de \(session.reps) repeticiones")
                    .font(.subheadline).foregroundStyle(.white.opacity(0.7))
                GlassEffectContainer(spacing: 10) {
                    HStack(spacing: 10) {
                        ForEach(0..<exercise.sets, id: \.self) { index in
                            Button {
                                Task {
                                    await app.toggleSet(
                                        session: session.idx, exerciseId: exercise.id,
                                        setIndex: index, sets: exercise.sets
                                    )
                                }
                            } label: {
                                Text(index < checks.count && checks[index] ? "Hecha" : "Serie \(index + 1)")
                            }
                            .buttonStyle(.glass)
                            .tint(index < checks.count && checks[index] ? .orange : nil)
                        }
                    }
                }
            }
        }
    }
}
