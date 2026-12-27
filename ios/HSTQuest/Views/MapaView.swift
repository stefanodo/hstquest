import SwiftUI

struct MapaView: View {
    @Environment(AppState.self) private var app

    var body: some View {
        NavigationStack {
            ZStack {
                AmbientBackground()
                ScrollView {
                    VStack(alignment: .leading, spacing: 16) {
                        header
                        if let quest = app.quest {
                            activityCard(quest: quest)
                            ForEach(HSTLogic.blocks(profile: quest.profile).indices, id: \.self) { block in
                                blockSection(block: block, quest: quest)
                            }
                        } else {
                            GlassCard {
                                Text("Configura tu aventura en la web para ver aquí tu mapa del ciclo.")
                                    .foregroundStyle(.white.opacity(0.8))
                            }
                        }
                    }
                    .padding(20)
                }
            }
            .navigationTitle("Mapa")
            .toolbarColorScheme(.dark, for: .navigationBar)
        }
    }

    private var header: some View {
        HStack(alignment: .top) {
            VStack(alignment: .leading, spacing: 4) {
                Eyebrow(text: "Ciclo \(app.quest?.profile.cycle ?? 1)")
                Text(app.user?.name ?? "Héroe").font(.largeTitle.weight(.black)).foregroundStyle(.white)
            }
            Spacer()
            VStack {
                Text("\(app.levelInfo.level)").font(.title.weight(.black)).foregroundStyle(.orange)
                Text("NIVEL").font(.caption2.weight(.heavy)).foregroundStyle(.white.opacity(0.6))
            }
            .padding(.horizontal, 16).padding(.vertical, 10)
            .glassEffect(.regular, in: .rect(cornerRadius: 20))
        }
    }

    private func activityCard(quest: QuestState) -> some View {
        let total = max(app.sessions.count, 1)
        let done = quest.progress.completed.count
        return GlassCard {
            VStack(alignment: .leading, spacing: 10) {
                Eyebrow(text: "Actividad")
                ProgressView(value: Double(done), total: Double(total))
                    .tint(.orange)
                Text("\(done) de \(total) sesiones · \(quest.xp) XP")
                    .font(.subheadline).foregroundStyle(.white.opacity(0.75))
            }
        }
    }

    private func blockSection(block: Int, quest: QuestState) -> some View {
        let sessions = app.sessions.filter { $0.block == block }
        return GlassCard {
            VStack(alignment: .leading, spacing: 12) {
                Text(sessions.first?.label ?? "").font(.headline).foregroundStyle(.white)
                GlassEffectContainer(spacing: 10) {
                    HStack(spacing: 10) {
                        ForEach(sessions) { session in
                            node(session: session, quest: quest)
                        }
                    }
                }
            }
        }
    }

    private func node(session: HSTLogic.Session, quest: QuestState) -> some View {
        let done = quest.progress.completed[String(session.idx)] != nil
        let current = quest.progress.current == session.idx
        return Text(session.isBoss ? "RM" : "\(session.step + 1)")
            .font(.subheadline.weight(.heavy))
            .foregroundStyle(done || current ? .black : .white.opacity(0.8))
            .frame(width: 44, height: 44)
            .glassEffect(
                done || current ? .regular.tint(.orange).interactive() : .regular.interactive(),
                in: .circle
            )
            .accessibilityLabel("Sesión \(session.step + 1) de 6, \(session.pct)%\(done ? ", completada" : "")")
    }
}
