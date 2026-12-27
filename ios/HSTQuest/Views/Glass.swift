import SwiftUI

/// Piezas Liquid Glass del sistema (iOS 26): cristal real de Apple con
/// `.glassEffect`, contenedores que fusionan formas y botones de cristal,
/// sobre el fondo ambiental de la marca. Nada de cristal imitado a mano.
struct AmbientBackground: View {
    var body: some View {
        ZStack {
            Color(red: 0.04, green: 0.05, blue: 0.10).ignoresSafeArea()
            Circle().fill(Color.orange.opacity(0.35)).frame(width: 420).blur(radius: 90)
                .offset(x: -140, y: -260)
            Circle().fill(Color.pink.opacity(0.28)).frame(width: 380).blur(radius: 90)
                .offset(x: 160, y: -120)
            Circle().fill(Color.blue.opacity(0.30)).frame(width: 420).blur(radius: 90)
                .offset(x: 40, y: 320)
        }
        .ignoresSafeArea()
    }
}

struct GlassCard<Content: View>: View {
    @ViewBuilder var content: Content
    var body: some View {
        content
            .padding(20)
            .frame(maxWidth: .infinity, alignment: .leading)
            .glassEffect(.regular, in: .rect(cornerRadius: 26))
    }
}

struct Eyebrow: View {
    var text: String
    var body: some View {
        Text(text.uppercased())
            .font(.caption.weight(.heavy))
            .tracking(2)
            .foregroundStyle(.orange)
    }
}
