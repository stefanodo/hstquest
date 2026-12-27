import SwiftUI

struct AjustesView: View {
    @Environment(AppState.self) private var app

    var body: some View {
        NavigationStack {
            ZStack {
                AmbientBackground()
                ScrollView {
                    VStack(alignment: .leading, spacing: 16) {
                        GlassCard {
                            VStack(alignment: .leading, spacing: 8) {
                                Eyebrow(text: "Cuenta")
                                Text(app.user?.name ?? "Sin sesión")
                                    .font(.headline).foregroundStyle(.white)
                                if let email = app.user?.email {
                                    Text(email).font(.subheadline).foregroundStyle(.white.opacity(0.7))
                                }
                                Text("Misma cuenta que en la web; el progreso vive en el servidor.")
                                    .font(.footnote).foregroundStyle(.white.opacity(0.65))
                            }
                        }
                        GlassCard {
                            VStack(alignment: .leading, spacing: 8) {
                                Eyebrow(text: "Apple Health")
                                Text(app.health.isAvailable
                                    ? "Disponible en este iPhone. Se activará para peso y entrenamiento."
                                    : "No disponible en este dispositivo.")
                                    .foregroundStyle(.white.opacity(0.85))
                            }
                        }
                        Button(role: .destructive) {
                            Task { await app.logout() }
                        } label: {
                            Text("Cerrar sesión").frame(maxWidth: .infinity)
                        }
                        .buttonStyle(.glass)
                        .controlSize(.large)
                        Text("HST Quest v1.1.0 · App SwiftUI nativa con Liquid Glass del sistema.")
                            .font(.caption).foregroundStyle(.white.opacity(0.55))
                            .frame(maxWidth: .infinity)
                    }
                    .padding(20)
                }
            }
            .navigationTitle("Ajustes")
            .toolbarColorScheme(.dark, for: .navigationBar)
        }
    }
}
