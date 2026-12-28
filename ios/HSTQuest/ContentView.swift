import SwiftUI

struct ContentView: View {
    @Environment(AppState.self) private var app

    var body: some View {
        Group {
            if app.loading {
                ZStack {
                    AmbientBackground()
                    VStack(spacing: 14) {
                        Eyebrow(text: "HST Quest")
                        Text("Cargando tu aventura…")
                            .font(.title.weight(.black)).foregroundStyle(Color.hstPrimary)
                        ProgressView().tint(.orange)
                    }
                }
            } else if app.user == nil {
                LoginView()
            } else if app.quest == nil {
                SetupView()
            } else {
                TabView {
                    Tab("Mapa", systemImage: "map") { MapaView() }
                    Tab("Misión", systemImage: "bolt") { MisionView() }
                    Tab("Héroe", systemImage: "shield") { HeroeView() }
                    Tab("Ajustes", systemImage: "gearshape") { AjustesView() }
                }
                .tint(.orange)
                .overlay(alignment: .bottom) {
                    if app.isSaving {
                        SavingPill()
                            .allowsHitTesting(false)
                            .padding(.bottom, 72)
                            .transition(.move(edge: .bottom).combined(with: .opacity))
                    }
                }
                .animation(
                    .spring(response: 0.45, dampingFraction: 0.85),
                    value: app.isSaving
                )
            }
        }
        // Auto (nil) sigue el modo claro/oscuro del iPhone; Claro y
        // Oscuro fuerzan el suyo en toda la app.
        .preferredColorScheme(
            app.effectiveTheme == "light" ? .light
                : app.effectiveTheme == "dark" ? .dark : nil
        )
        .task { await app.bootstrap() }
        // Una sola alerta para error y confirmación: encadenar dos
        // .alert sobre la misma vista puede tapar una con otra.
        .alert(
            app.errorMessage == nil ? "Hecho" : "Algo no salió",
            isPresented: .constant(app.errorMessage != nil || app.noticeMessage != nil)
        ) {
            Button("Vale") {
                app.errorMessage = nil
                app.noticeMessage = nil
            }
        } message: {
            Text(app.errorMessage ?? app.noticeMessage ?? "")
        }
    }
}
