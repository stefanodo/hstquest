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
                            .font(.title.weight(.black)).foregroundStyle(.white)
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
            }
        }
        .preferredColorScheme(
            app.quest?.theme == "light" ? .light
                : app.quest?.theme == "dark" ? .dark : nil
        )
        .task { await app.bootstrap() }
        .alert("Algo no salió", isPresented: .constant(app.errorMessage != nil)) {
            Button("Vale") { app.errorMessage = nil }
        } message: {
            Text(app.errorMessage ?? "")
        }
    }
}
