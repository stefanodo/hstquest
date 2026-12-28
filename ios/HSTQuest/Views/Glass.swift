import SwiftUI
import UIKit

/// Paleta adaptativa: los mismos papeles en claro y oscuro. El texto
/// principal es blanco sobre el fondo oscuro de marca y azul tinta
/// sobre el fondo claro; el cristal de Liquid Glass ya se adapta solo
/// al esquema. Sin esto, el modo claro pintaba texto blanco sobre
/// cristal claro, ilegible.
extension Color {
    static var hstPrimary: Color {
        Color(UIColor { traits in
            traits.userInterfaceStyle == .dark
                ? .white
                : UIColor(red: 0.07, green: 0.09, blue: 0.17, alpha: 1)
        })
    }

    static func hstPrimary(_ opacity: Double) -> Color {
        hstPrimary.opacity(opacity)
    }

    /// Naranja de marca legible en ambos modos.
    static var hstAccent: Color {
        Color(UIColor { traits in
            traits.userInterfaceStyle == .dark
                ? UIColor(red: 1.0, green: 0.62, blue: 0.10, alpha: 1)
                : UIColor(red: 0.78, green: 0.36, blue: 0.0, alpha: 1)
        })
    }
}

/// Piezas Liquid Glass del sistema (iOS 26): cristal real de Apple con
/// `.glassEffect`, contenedores que fusionan formas y botones de cristal,
/// sobre el fondo ambiental de la marca. Nada de cristal imitado a mano.
struct AmbientBackground: View {
    @Environment(\.colorScheme) private var colorScheme
    @Environment(AppState.self) private var app

    /// Ambiente del tema cosmético Plus; sin Plus, Amanecer.
    private var orbs: [Color] {
        switch app.effectivePlusTheme {
        case "oceano": return [.cyan, .blue, .teal, .indigo]
        case "violeta": return [.purple, .pink, .indigo, .purple]
        case "dorado": return [.yellow, .orange, .brown, .orange]
        default: return [.orange, .pink, .blue, .teal]
        }
    }

    var body: some View {
        ZStack {
            LinearGradient(
                colors: colorScheme == .dark
                    ? [
                        Color(red: 0.10, green: 0.05, blue: 0.04),
                        Color(red: 0.04, green: 0.05, blue: 0.12),
                        Color(red: 0.02, green: 0.08, blue: 0.14),
                    ]
                    : [
                        Color(red: 1.00, green: 0.94, blue: 0.86),
                        Color(red: 0.96, green: 0.92, blue: 0.99),
                        Color(red: 0.86, green: 0.94, blue: 1.00),
                    ],
                startPoint: .topLeading, endPoint: .bottomTrailing
            )
            Circle().fill(orbs[0].opacity(colorScheme == .dark ? 0.42 : 0.30))
                .frame(width: 460).blur(radius: 90)
                .offset(x: -150, y: -280)
            Circle().fill(orbs[1].opacity(colorScheme == .dark ? 0.32 : 0.22))
                .frame(width: 400).blur(radius: 90)
                .offset(x: 170, y: -130)
            Circle().fill(orbs[2].opacity(colorScheme == .dark ? 0.36 : 0.20))
                .frame(width: 460).blur(radius: 100)
                .offset(x: 30, y: 340)
            Circle().fill(orbs[3].opacity(colorScheme == .dark ? 0.20 : 0.16))
                .frame(width: 300).blur(radius: 90)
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
            .foregroundStyle(Color.hstAccent)
    }
}

/// Foto de perfil del héroe, misma precedencia que la web: foto subida
/// propia, foto de Google e iniciales. La URL propia (/api/avatar) viaja
/// con la sesión de URLSession compartida, igual que las fotos de progreso.
struct AvatarView: View {
    var user: User?
    var url: URL?
    var size: CGFloat = 56
    /// Distintivo dorado «PLUS» sobre el borde inferior de la foto,
    /// solo si el usuario es Plus (simulación activa en modo Plus).
    var showsPlusBadge = false

    var body: some View {
        Group {
            if let url {
                CachedRemoteImage(url: url, maxPixelSize: size * 3) {
                    initials
                }
            } else {
                initials
            }
        }
        .frame(width: size, height: size)
        .clipShape(.circle)
        .overlay(Circle().strokeBorder(Color.hstPrimary(0.35), lineWidth: 1.5))
        .shadow(color: .black.opacity(0.35), radius: 10, y: 4)
        .overlay(alignment: .bottom) {
            if showsPlusBadge {
                Text("PLUS")
                    .font(.system(size: size >= 80 ? 11 : 9, weight: .black))
                    .tracking(1.4)
                    .foregroundStyle(Color(red: 0.14, green: 0.07, blue: 0.0))
                    .padding(.horizontal, 8).padding(.vertical, 2)
                    .background(
                        LinearGradient(colors: [.yellow, .orange],
                                       startPoint: .topLeading, endPoint: .bottomTrailing),
                        in: .capsule
                    )
                    .overlay(Capsule().strokeBorder(.white.opacity(0.75), lineWidth: 1.5))
                    .shadow(color: .orange.opacity(0.45), radius: 6, y: 3)
                    .offset(y: 7)
                    .accessibilityLabel("HST Quest Plus activo")
            }
        }
        .accessibilityLabel("Foto de perfil de \(user?.name ?? String(localized: "héroe", bundle: .hstLocalized, locale: .app))")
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
            .foregroundStyle(Color.hstPrimary(0.85))
            .padding(.horizontal, 10).padding(.vertical, 5)
            .glassEffect(.regular, in: .capsule)
    }
}

struct SectionHead: View {
    var title: String
    var tag: String?
    var body: some View {
        HStack(alignment: .center) {
            Text(title).font(.title2.weight(.black)).foregroundStyle(Color.hstPrimary)
            Spacer()
            if let tag { TagPill(text: tag) }
        }
        .padding(.top, 6)
    }
}

/// Barra de progreso del sistema (ProgressView lineal), animada con
/// spring al cambiar la fracción. Sustituye a la barra dibujada a mano:
/// mismo dato, componente SwiftUI.
struct GradientBar: View {
    var fraction: Double
    var body: some View {
        ProgressView(value: min(1, max(0, fraction)), total: 1)
            .progressViewStyle(.linear)
            .tint(.orange)
            .scaleEffect(x: 1, y: 2.2, anchor: .center)
            .frame(height: 10)
            .animation(.spring(response: 0.7, dampingFraction: 0.85), value: fraction)
            .accessibilityValue("\(Int(min(1, max(0, fraction)) * 100))%")
    }
}

struct StatTile: View {
    var value: String
    var label: String
    var body: some View {
        VStack(spacing: 2) {
            Text(value).font(.title.weight(.black)).foregroundStyle(Color.hstPrimary)
            Text(label.uppercased())
                .font(.caption2.weight(.heavy)).tracking(1)
                .foregroundStyle(Color.hstPrimary(0.6))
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

/// Anillos de Actividad (ciclo, semana, nivel) en tiempo real:
/// cada serie marcada en Misión los mueve al instante por la
/// fracción de la sesión en curso, sin esperar a completarla.
/// Se reutiliza en Mapa (grande, con gráfico) y en Misión
/// (compacto, junto a las series que se están marcando).
struct ActivityRingsView: View {
    var quest: QuestState
    var compact: Bool = false

    private var activity: HSTLogic.ActivityProgress {
        HSTLogic.activityProgress(quest: quest)
    }

    private var outer: CGFloat { compact ? 96 : 132 }
    private var middle: CGFloat { compact ? 70 : 96 }
    private var inner: CGFloat { compact ? 44 : 60 }
    private var lineWidth: CGFloat { compact ? 10 : 13 }

    private var cycleLabel: String {
        if activity.doneSets > 0 {
            return String(localized: "sesiones del ciclo · \(activity.doneSets)/\(activity.totalSets) series", bundle: .hstLocalized, locale: .app)
        }
        return String(localized: "sesiones del ciclo", bundle: .hstLocalized, locale: .app)
    }

    private var weekLabel: String {
        activity.doneSets > 0
            ? String(localized: "esta semana · en curso", bundle: .hstLocalized, locale: .app)
            : String(localized: "esta semana", bundle: .hstLocalized, locale: .app)
    }

    var body: some View {
        HStack(spacing: 20) {
            ZStack {
                ActivityRing(
                    fraction: activity.cycleFraction, color: .orange,
                    diameter: outer, lineWidth: lineWidth
                )
                ActivityRing(
                    fraction: activity.weekFraction, color: .pink,
                    diameter: middle, lineWidth: lineWidth
                )
                ActivityRing(
                    fraction: activity.levelFraction,
                    color: Color(red: 0.18, green: 0.90, blue: 0.78),
                    diameter: inner, lineWidth: lineWidth
                )
            }
            VStack(alignment: .leading, spacing: compact ? 7 : 12) {
                legend(
                    color: .orange,
                    value: "\(activity.completed)/\(activity.totalSessions)",
                    label: cycleLabel
                )
                legend(
                    color: .pink,
                    value: "\(activity.thisWeek)/3",
                    label: weekLabel
                )
                legend(
                    color: Color(red: 0.18, green: 0.90, blue: 0.78),
                    value: String(localized: "Nv \(activity.level)", bundle: .hstLocalized, locale: .app),
                    label: "\(activity.levelInto)/\(activity.levelNeed) XP"
                )
            }
            Spacer()
        }
    }

    private func legend(color: Color, value: String, label: String) -> some View {
        HStack(spacing: 8) {
            Circle().fill(color).frame(width: 10, height: 10)
            VStack(alignment: .leading, spacing: 0) {
                Text(value)
                    .font(compact ? .subheadline.weight(.black) : .headline.weight(.black))
                    .foregroundStyle(Color.hstPrimary)
                Text(label).font(.caption).foregroundStyle(Color.hstPrimary(0.65))
            }
        }
    }
}

/// Indicador discreto de guardado: ProgressView del sistema y
/// «Guardando…» en una cápsula de cristal, mientras el guardado
/// viaja al servidor y llega su confirmación. No bloquea toques
/// (quien lo presenta desactiva su interacción).
struct SavingPill: View {
    var body: some View {
        HStack(spacing: 8) {
            ProgressView()
                .controlSize(.small)
                .tint(.orange)
            Text("Guardando…")
                .font(.footnote.weight(.semibold))
                .foregroundStyle(Color.hstPrimary(0.85))
        }
        .padding(.horizontal, 14).padding(.vertical, 8)
        .glassEffect(.regular, in: .capsule)
        .accessibilityLabel("Guardando cambios")
    }
}
