import SwiftUI

@main
struct HSTQuestApp: App {
    @State private var app = AppState()

    var body: some Scene {
        WindowGroup {
            ContentView()
                .environment(app)
                .preferredColorScheme(.dark)
                .onOpenURL { url in
                    _ = app.auth.handle(url: url)
                }
        }
    }
}
