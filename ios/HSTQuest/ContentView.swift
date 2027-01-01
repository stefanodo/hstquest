import SwiftUI

struct ContentView: View {
    @Environment(AppState.self) private var app
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    /// Selector manual de idioma (Ajustes): "auto" sigue al iPhone,
    /// "es"/"en" fuerzan el suyo sin reiniciar. Al cambiar, esta
    /// vista se repinta y el nuevo locale baja a toda la app.
    @AppStorage("hst.language") private var language = "auto"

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
                            .transition(reduceMotion ? .opacity : .move(edge: .bottom).combined(with: .opacity))
                    }
                }
                .animation(
                    AppMotion.spring(response: 0.45, dampingFraction: 0.85, reduceMotion: reduceMotion),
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
        // Idioma efectivo en la raíz, como modificador más externo
        // para que también la alerta lo herede: los literales
        // SwiftUI se resuelven con este locale y las cadenas String
        // usan el bundle del mismo idioma (ver Localization.swift).
        .environment(\.locale, AppLocale.locale(forStored: language))
    }
}
