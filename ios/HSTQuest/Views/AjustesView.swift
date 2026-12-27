import SwiftUI

/// Ajustes: cuenta con foto, tu ciclo y tus ejercicios con máximos,
/// Apple Health y cierre de sesión, con el detalle de la web.
struct AjustesView: View {
    @Environment(AppState.self) private var app

    var body: some View {
        NavigationStack {
            ZStack {
                AmbientBackground()
                ScrollView {
                    VStack(alignment: .leading, spacing: 16) {
                        Eyebrow(text: "Ajustes")
                        Text("Tu ciclo")
                            .font(.system(size: 40, weight: .black)).foregroundStyle(.white)
                        accountCard
                        if let quest = app.quest {
                            cycleCard(quest: quest)
                            exercisesSection(quest: quest)
                        }
                        healthCard
                        Button(role: .destructive) {
                            Task { await app.logout() }
                        } label: {
                            Text("Cerrar sesión").font(.headline.weight(.bold))
                                .frame(maxWidth: .infinity).padding(.vertical, 4)
                        }
                        .buttonStyle(.glass)
                        .controlSize(.large)
                        Text("HST Quest v1.1.0 · Tu progreso vive en el servidor, asociado a tu cuenta. App SwiftUI nativa con Liquid Glass del sistema.")
                            .font(.caption).foregroundStyle(.white.opacity(0.55))
                            .frame(maxWidth: .infinity)
                            .multilineTextAlignment(.center)
                    }
                    .padding(20)
                    .padding(.bottom, 24)
                }
            }
            .navigationTitle("Ajustes")
            .toolbarColorScheme(.dark, for: .navigationBar)
        }
    }

    private var accountCard: some View {
        GlassCard {
            HStack(spacing: 14) {
                AvatarView(user: app.user, url: app.avatarURL, size: 56)
                VStack(alignment: .leading, spacing: 3) {
                    Text(app.user?.name ?? "Sin sesión")
                        .font(.headline.weight(.bold)).foregroundStyle(.white)
                    Text(accountDetail)
                        .font(.subheadline).foregroundStyle(.white.opacity(0.7))
                    Text("Misma cuenta que en la web; el progreso vive en el servidor.")
                        .font(.footnote).foregroundStyle(.white.opacity(0.58))
                }
                Spacer()
            }
        }
    }

    private var accountDetail: String {
        guard let user = app.user else { return "Sin sesión" }
        if user.provider == "google" { return user.email ?? "Cuenta de Google" }
        return "Cuenta demo (sin Google)"
    }

    private func cycleCard(quest: QuestState) -> some View {
        GlassCard {
            VStack(alignment: .leading, spacing: 12) {
                Eyebrow(text: "Ciclo \(quest.profile.cycle)")
                row(label: "Héroe", value: quest.profile.name)
                row(
                    label: "Variante",
                    value: quest.profile.variant == "short"
                        ? "Corta · bloques 10 y 5"
                        : "Completa · bloques 15, 10 y 5"
                )
                row(label: "Negativas", value: quest.profile.negatives ? "Sí, semanas 7–8" : "No")
                row(label: "Regeneración", value: "\(quest.profile.decond) días")
                row(
                    label: "Fase",
                    value: quest.phase == "regen" ? "Regeneración" : "Entrenamiento"
                )
                row(
                    label: "Progreso",
                    value: "\(quest.progress.completed.count) de \(app.sessions.count) sesiones · \(quest.xp) XP"
                )
            }
        }
    }

    private func row(label: String, value: String) -> some View {
        HStack(alignment: .firstTextBaseline) {
            Text(label).font(.subheadline).foregroundStyle(.white.opacity(0.62))
            Spacer()
            Text(value).font(.subheadline.weight(.bold)).foregroundStyle(.white)
                .multilineTextAlignment(.trailing)
        }
    }

    private func exercisesSection(quest: QuestState) -> some View {
        VStack(alignment: .leading, spacing: 10) {
            SectionHead(title: "Ejercicios", tag: "\(quest.exercises.count)")
            VStack(spacing: 10) {
                ForEach(quest.exercises) { exercise in
                    GlassCard {
                        VStack(alignment: .leading, spacing: 10) {
                            HStack {
                                VStack(alignment: .leading, spacing: 2) {
                                    Text(exercise.name)
                                        .font(.headline.weight(.bold)).foregroundStyle(.white)
                                    Text(
                                        "\(exercise.group == "upper" ? "Tren superior" : "Tren inferior") · "
                                            + "\(exercise.sets) serie\(exercise.sets > 1 ? "s" : "")"
                                    )
                                    .font(.caption).foregroundStyle(.white.opacity(0.62))
                                }
                                Spacer()
                                TagPill(text: exercise.group == "upper" ? "+2,5 kg" : "+5 kg")
                            }
                            HStack(spacing: 10) {
                                maxTile(label: "15RM", kg: exercise.rm15)
                                maxTile(label: "10RM", kg: exercise.rm10)
                                maxTile(label: "5RM", kg: exercise.rm5)
                            }
                        }
                    }
                }
            }
            Text("Los máximos suben solos al empezar el ciclo siguiente. Editarlos sigue en la web por ahora.")
                .font(.footnote).foregroundStyle(.white.opacity(0.58))
        }
    }

    private func maxTile(label: String, kg: Double) -> some View {
        VStack(spacing: 1) {
            Text("\(HSTLogic.fmt(kg)) kg")
                .font(.headline.weight(.black)).foregroundStyle(.orange)
            Text(label).font(.caption2.weight(.heavy)).tracking(1)
                .foregroundStyle(.white.opacity(0.55))
        }
        .frame(maxWidth: .infinity)
        .padding(.vertical, 10)
        .glassEffect(.regular, in: .rect(cornerRadius: 16))
    }

    private var healthCard: some View {
        GlassCard {
            HStack(spacing: 14) {
                ZStack {
                    Circle().fill(.pink.opacity(0.85))
                    Image(systemName: "heart.fill").foregroundStyle(.white)
                }
                .frame(width: 48, height: 48)
                VStack(alignment: .leading, spacing: 3) {
                    Text("Apple Health").font(.headline.weight(.bold)).foregroundStyle(.white)
                    Text(app.health.isAvailable
                        ? "Disponible en este iPhone. Se activará para peso y entrenamiento."
                        : "No disponible en este dispositivo.")
                        .font(.subheadline).foregroundStyle(.white.opacity(0.72))
                }
                Spacer()
            }
        }
    }
}
