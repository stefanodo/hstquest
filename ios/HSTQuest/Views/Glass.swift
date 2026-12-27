import SwiftUI

/// Piezas Liquid Glass del sistema (iOS 26): cristal real de Apple con
/// `.glassEffect`, contenedores que fusionan formas y botones de cristal,
/// sobre el fondo ambiental de la marca. Nada de cristal imitado a mano.
struct AmbientBackground: View {
    var body: some View {
        ZStack {
            LinearGradient(
                colors: [
                    Color(red: 0.10, green: 0.05, blue: 0.04),
                    Color(red: 0.04, green: 0.05, blue: 0.12),
                    Color(red: 0.02, green: 0.08, blue: 0.14),
                ],
                startPoint: .topLeading, endPoint: .bottomTrailing
            )
            Circle().fill(Color.orange.opacity(0.42)).frame(width: 460).blur(radius: 90)
                .offset(x: -150, y: -280)
            Circle().fill(Color.pink.opacity(0.32)).frame(width: 400).blur(radius: 90)
                .offset(x: 170, y: -130)
            Circle().fill(Color.blue.opacity(0.36)).frame(width: 460).blur(radius: 100)
                .offset(x: 30, y: 340)
            Circle().fill(Color.teal.opacity(0.20)).frame(width: 300).blur(radius: 90)
                .offset(x: -170, y: 260)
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

/// Foto de perfil del héroe, misma precedencia que la web: foto subida
/// propia, foto de Google e iniciales. La URL propia (/api/avatar) viaja
/// con la sesión de URLSession compartida, igual que las fotos de progreso.
struct AvatarView: View {
    var user: User?
    var url: URL?
    var size: CGFloat = 56

    var body: some View {
        Group {
            if let url {
                AsyncImage(url: url) { phase in
                    switch phase {
                    case .success(let image):
                        image.resizable().scaledToFill()
                    default:
                        initials
                    }
                }
            } else {
                initials
            }
        }
        .frame(width: size, height: size)
        .clipShape(.circle)
        .overlay(Circle().strokeBorder(.white.opacity(0.35), lineWidth: 1.5))
        .shadow(color: .black.opacity(0.35), radius: 10, y: 4)
        .accessibilityLabel("Foto de perfil de \(user?.name ?? "héroe")")
    }

    private var initials: some View {
        ZStack {
            LinearGradient(
                colors: [.orange, .pink],
                startPoint: .topLeading, endPoint: .bottomTrailing
            )
            Text(user?.initials ?? "H")
                .font(.system(size: size * 0.38, weight: .black))
                .foregroundStyle(.white)
        }
    }
}

struct TagPill: View {
    var text: String
    var body: some View {
        Text(text)
            .font(.caption.weight(.bold))
            .foregroundStyle(.white.opacity(0.85))
            .padding(.horizontal, 10).padding(.vertical, 5)
            .glassEffect(.regular, in: .capsule)
    }
}

struct SectionHead: View {
    var title: String
    var tag: String?
    var body: some View {
        HStack(alignment: .center) {
            Text(title).font(.title2.weight(.black)).foregroundStyle(.white)
            Spacer()
            if let tag { TagPill(text: tag) }
        }
        .padding(.top, 6)
    }
}

/// Barra de progreso con degradado de marca, como la de la web.
struct GradientBar: View {
    var fraction: Double
    @State private var animated = false
    var body: some View {
        GeometryReader { geo in
            ZStack(alignment: .leading) {
                Capsule().fill(.white.opacity(0.14))
                Capsule()
                    .fill(LinearGradient(
                        colors: [.orange, .pink],
                        startPoint: .leading, endPoint: .trailing
                    ))
                    .frame(width: max(10, geo.size.width * (animated ? min(1, max(0, fraction)) : 0)))
            }
        }
        .frame(height: 10)
        .onAppear {
            withAnimation(.spring(response: 0.9, dampingFraction: 0.85)) { animated = true }
        }
        .animation(.spring(response: 0.7, dampingFraction: 0.85), value: fraction)
    }
}

struct StatTile: View {
    var value: String
    var label: String
    var body: some View {
        VStack(spacing: 2) {
            Text(value).font(.title.weight(.black)).foregroundStyle(.white)
            Text(label.uppercased())
                .font(.caption2.weight(.heavy)).tracking(1)
                .foregroundStyle(.white.opacity(0.6))
                .multilineTextAlignment(.center)
        }
        .frame(maxWidth: .infinity)
        .padding(.vertical, 16).padding(.horizontal, 6)
        .glassEffect(.regular, in: .rect(cornerRadius: 22))
    }
}

/// Anillo de actividad estilo Salud de Apple.
struct ActivityRing: View {
    var fraction: Double
    var color: Color
    var diameter: CGFloat
    var lineWidth: CGFloat = 13
    @State private var animated = false
    var body: some View {
        ZStack {
            Circle().stroke(color.opacity(0.18), lineWidth: lineWidth)
            Circle()
                .trim(from: 0, to: animated ? min(1, max(0, fraction)) : 0)
                .stroke(color, style: StrokeStyle(lineWidth: lineWidth, lineCap: .round))
                .rotationEffect(.degrees(-90))
        }
        .frame(width: diameter, height: diameter)
        .onAppear {
            withAnimation(.spring(response: 1.1, dampingFraction: 0.85)) { animated = true }
        }
        .animation(.spring(response: 0.8, dampingFraction: 0.85), value: fraction)
    }
}
