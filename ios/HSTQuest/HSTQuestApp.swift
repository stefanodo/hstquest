import SwiftUI

@main
struct HSTQuestApp: App {
    @State private var app = AppState()

    var body: some Scene {
        WindowGroup {
            ContentView()
                .environment(app)
                // Sin preferredColorScheme aquí: forzaba oscuro siempre
                // y pisaba Auto/Claro/Oscuro de ContentView. El esquema
                // lo decide ContentView según la preferencia guardada;
                // en Auto (nil) manda el modo del iPhone.
                .onOpenURL { url in
                    _ = app.auth.handle(url: url)
                }
        }
    }
}
