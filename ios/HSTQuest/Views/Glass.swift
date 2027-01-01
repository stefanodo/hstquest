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
        // Con «Aumentar contraste» el texto secundario sube de
        // opacidad para no quedarse lavado sobre el cristal.
        Color(UIColor { traits in
            let base: UIColor = traits.userInterfaceStyle == .dark
                ? .white
                : UIColor(red: 0.07, green: 0.09, blue: 0.17, alpha: 1)
            let alpha = traits.accessibilityContrast == .high
                ? min(1, opacity + 0.3)
                : opacity
            return base.withAlphaComponent(alpha)
        })
    }

    /// Naranja de marca legible en ambos modos.
    static var hstAccent: Color {
        Color(UIColor { traits in
            traits.userInterfaceStyle == .dark
                ? UIColor(red: 1.0, green: 0.62, blue: 0.10, alpha: 1)
                : UIColor(red: 0.54, green: 0.24, blue: 0.0, alpha: 1) // #8a3d00, AA sobre fondo claro
        })
    }
}

/// Movimiento según Apple Design (HIG): con «Reducir
/// movimiento» activado en el iPhone, las animaciones de
/// desplazamiento/escala se sustituyen por fundido suave o
/// cambio directo, sin springs. Con la opción desactivada,
/// el comportamiento es el de siempre.
enum AppMotion {
    static func spring(response: Double, dampingFraction: Double, reduceMotion: Bool) -> Animation? {
        reduceMotion ? nil : .spring(response: response, dampingFraction: dampingFraction)
    }

    /// Fundido breve para apariciones cuando no debe haber
    /// desplazamiento; `nil` deja la animación por defecto.
    static func fade(reduceMotion: Bool) -> Animation? {
        reduceMotion ? .easeInOut(duration: 0.2) : nil
    }

    /// Entrada de página/tarjeta: fundido y subida corta, como el
    /// fade-in de la web. Con Reduce Motion solo queda fundido.
    static func entrance(reduceMotion: Bool, delay: Double = 0) -> Animation {
        reduceMotion
            ? .easeInOut(duration: 0.2).delay(delay)
            : .spring(response: 0.55, dampingFraction: 0.86).delay(delay)
    }

    /// Crecimiento de gráficos Swift Charts, acotado a las marcas:
    /// no se anima el layout de la tarjeta de cristal que los rodea.
    static func chart(reduceMotion: Bool) -> Animation? {
        reduceMotion ? nil : .spring(response: 0.8, dampingFraction: 0.86)
    }
}

/// Entrada suave una sola vez al aparecer: opacidad y desplazamiento
/// visual, sin cambiar frames ni tamaños. Así el cristal no recibe
/// actualizaciones de layout por frame.
struct EntranceModifier: ViewModifier {
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    var delay: Double = 0
    @State private var appeared = false

    func body(content: Content) -> some View {
        content
            .opacity(appeared ? 1 : 0)
            .offset(y: appeared || reduceMotion ? 0 : 12)
            .onAppear {
                guard !appeared else { return }
                withAnimation(AppMotion.entrance(reduceMotion: reduceMotion, delay: delay)) {
                    appeared = true
                }
            }
    }
}

extension View {
    func pageEntrance(delay: Double = 0) -> some View {
        modifier(EntranceModifier(delay: delay))
    }
}

/// Margen lateral de página alineado con el título grande
/// nativo. Ojo: `.scenePadding(.horizontal)` NO sirve en
/// iPhone: es el padding de la escena/ventana y dentro de
/// un ScrollView a pantalla completa da casi cero, así que
/// el contenido quedaba pegado al borde mientras el título
/// arrancaba a 20 pt (capturas de Stefano, iPhone 17 Pro
/// Max, 1 ene 2027). El margen del sistema en iPhone va
/// de 16 a 20 pt según el ancho (20 en Pro Max/Plus, 16 en
/// compactos) y SwiftUI no lo expone como valor en iOS 26,
/// así que se aplica ese mismo margen según el ancho de
/// la ventana: contenido y título comparten x y el margen
/// derecho es el mismo.
struct PageMargin: ViewModifier {
    func body(content: Content) -> some View {
        let width = UIApplication.shared.connectedScenes
            .compactMap { $0 as? UIWindowScene }
            .first?.screen.bounds.width ?? 393
        return content.padding(.horizontal, width >= 414 ? 20 : 16)
    }
}

extension View {
    func pageMargin() -> some View { modifier(PageMargin()) }
}
/// Piezas Liquid Glass del sistema (iOS 26): cristal real de Apple con
/// `.glassEffect`, contenedores que fusionan formas y botones de cristal,
/// sobre el fondo ambiental de la marca. Nada de cristal imitado a mano.
struct AmbientBackground: View {
    @Environment(\.colorScheme) private var colorScheme
    @Environment(\.accessibilityReduceTransparency) private var reduceTransparency

    var body: some View {
        // Los halos van en overlay: como hijos de un ZStack
        // proponían 460 pt de ancho, ensanchaban el contenedor
        // de cada pantalla y desplazaban el contenido 10 pt
        // a la izquierda en un Pro Max de 440 pt (margen de
        // 20 pt convertido en 10, capturas 1 ene 2027). En
        // overlay no afectan al tamaño: manda el degradado.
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
            .overlay {
            ZStack {
            // Con «Reducir transparencia» el fondo se queda en el
            // degradado base, sin halos difuminados tras el cristal.
            if !reduceTransparency {
            Circle().fill(Color.orange.opacity(colorScheme == .dark ? 0.42 : 0.30))
                .frame(width: 460, height: 460).blur(radius: 90)
                .offset(x: -150, y: -280)
            Circle().fill(Color.pink.opacity(colorScheme == .dark ? 0.32 : 0.22))
                .frame(width: 400, height: 400).blur(radius: 90)
                .offset(x: 170, y: -130)
            Circle().fill(Color.blue.opacity(colorScheme == .dark ? 0.36 : 0.20))
                .frame(width: 460, height: 460).blur(radius: 100)
                .offset(x: 30, y: 340)
            Circle().fill(Color.teal.opacity(colorScheme == .dark ? 0.20 : 0.16))
                .frame(width: 300, height: 300).blur(radius: 90)
                .offset(x: -170, y: 260)
            }
            }
            }
            .clipped()
            .ignoresSafeArea()
    }
}

struct GlassCard<Content: View>: View {
    // Padding de contenido configurable: la tarjeta de ejercicio
    // deja el borde derecho a cero para que la franja de arrastre
    // llegue al borde sin padding negativo (un padding negativo
    // propone tamaños inválidos al cristal y ensucia la consola
    // con «Invalid frame dimension», 1 ene 2027).
    var contentPadding: EdgeInsets = EdgeInsets(top: 20, leading: 20, bottom: 20, trailing: 20)
    @ViewBuilder var content: Content
    var body: some View {
        content
            .padding(contentPadding)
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
    @Environment(AppState.self) private var app
    var user: User?
    var url: URL?
    var size: CGFloat = 56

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
        .accessibilityLabel("Foto de perfil de \(user?.name ?? String(localized: "héroe", bundle: app.localizedBundle, locale: app.locale))")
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
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    var fraction: Double
    // El cronómetro de descanso actualiza la fracción 4 veces por
    // segundo: animarla con spring solapa animaciones dentro de
    // la tarjeta de cristal y repite «glassEffect() tried to
    // update multiple times per frame». Ahí va sin animación.
    var animated: Bool = true
    private var clamped: Double {
        fraction.isFinite ? min(1, max(0, fraction)) : 0
    }
    var body: some View {
        // Sin scaleEffect vertical: escalar un ProgressView lineal
        // dentro de cristal fuerza frames intermedios inválidos.
        // La altura nativa del componente manda.
        ProgressView(value: clamped, total: 1)
            .progressViewStyle(.linear)
            .tint(.orange)
            .frame(height: 10)
            .animation(animated ? AppMotion.spring(response: 0.7, dampingFraction: 0.85, reduceMotion: reduceMotion) : nil, value: clamped)
            .accessibilityValue("\(Int(clamped * 100))%")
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
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    var fraction: Double
    var color: Color
    var diameter: CGFloat
    var lineWidth: CGFloat = 13
    var body: some View {
        ZStack {
            Circle().stroke(color.opacity(0.18), lineWidth: lineWidth)
            // Sin animación de entrada desde vacío: el anillo nace
            // en su fracción real. Si naciera a 0 y creciera al
            // aparecer, guardar un ejercicio en Ajustes y volver a
            // Mapa parecería que crear el ejercicio da XP. Solo se
            // animan los cambios de fracción ya en pantalla (cada
            // «Hecha» en Misión).
            Circle()
                .trim(from: 0, to: fraction.isFinite ? min(1, max(0, fraction)) : 0)
                .stroke(color, style: StrokeStyle(lineWidth: lineWidth, lineCap: .round))
                .rotationEffect(.degrees(-90))
        }
        .frame(width: diameter, height: diameter)
        .animation(AppMotion.spring(response: 0.8, dampingFraction: 0.85, reduceMotion: reduceMotion), value: fraction)
    }
}

/// Anillos de Actividad (ciclo, semana, nivel) en tiempo real:
/// cada serie marcada en Misión los mueve al instante por la
/// fracción de la sesión en curso, sin esperar a completarla.
/// Se reutiliza en Mapa (grande, con gráfico) y en Misión
/// (compacto, junto a las series que se están marcando).
struct ActivityRingsView: View {
    @Environment(AppState.self) private var app
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var appeared = false
    var quest: QuestState
    var compact: Bool = false

    private var activity: HSTLogic.ActivityProgress {
        HSTLogic.activityProgress(quest: quest)
    }

    // La variante compacta (Misión) casi iguala a la grande:
    // con anillos de 96 y leyendas pequeñas media caja quedaba
    // vacía a la derecha (captura de Stefano, 1 ene 2027).
    private var outer: CGFloat { compact ? 120 : 132 }
    private var middle: CGFloat { compact ? 90 : 96 }
    private var inner: CGFloat { 60 }
    private var lineWidth: CGFloat { compact ? 12 : 13 }

    private var cycleLabel: String {
        if activity.doneSets > 0 {
            return String(localized: "sesiones del ciclo · \(activity.doneSets)/\(activity.totalSets) series", bundle: app.localizedBundle, locale: app.locale)
        }
        return String(localized: "sesiones del ciclo", bundle: app.localizedBundle, locale: app.locale)
    }

    private var weekLabel: String {
        activity.doneSets > 0
            ? String(localized: "esta semana · en curso", bundle: app.localizedBundle, locale: app.locale)
            : String(localized: "esta semana", bundle: app.localizedBundle, locale: app.locale)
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
            .scaleEffect(appeared || reduceMotion ? 1 : 0.94)
            .opacity(appeared ? 1 : 0)
            .accessibilityHidden(true)
            // Las leyendas van juntas a la izquierda, pegadas a
            // los anillos como en Mapa (captura de Stefano, 1 ene
            // 2027): empujarlas al borde derecho dejaba un hueco
            // raro entre círculo y texto. El vacío de la derecha
            // se compensa con anillos y texto mayores.
            VStack(alignment: .leading, spacing: compact ? 16 : 14) {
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
                    value: String(localized: "Nv \(activity.level)", bundle: app.localizedBundle, locale: app.locale),
                    label: "\(activity.levelInto)/\(activity.levelNeed) XP"
                )
            }
            Spacer()
        }
        .onAppear {
            guard !appeared else { return }
            withAnimation(AppMotion.entrance(reduceMotion: reduceMotion)) {
                appeared = true
            }
        }
    }

    private func legend(color: Color, value: String, label: String) -> some View {
        // Valor y etiqueta en una sola línea («1/24 sesiones del
        // ciclo»), como pidió Stefano con captura el 1 ene 2027:
        // antes el valor iba encima de la etiqueta y la leyenda
        // ocupaba dos líneas en Mapa y en Misión. La fuente del
        // valor baja un paso y ambas partes quedan fijadas a una
        // línea con escala mínima, para que entre también la
        // variante «en curso» con series y en EN.
        HStack(spacing: 8) {
            Circle().fill(color)
                .frame(width: compact ? 11 : 10, height: compact ? 11 : 10)
                .accessibilityHidden(true)
            HStack(alignment: .firstTextBaseline, spacing: 5) {
                Text(value)
                    .contentTransition(.numericText())
                    .animation(AppMotion.spring(response: 0.45, dampingFraction: 0.85, reduceMotion: reduceMotion), value: value)
                    .font(compact ? .headline.weight(.black) : .subheadline.weight(.black))
                    .foregroundStyle(Color.hstPrimary)
                    .lineLimit(1)
                    .minimumScaleFactor(0.6)
                Text(label)
                    .font(compact ? .subheadline : .caption)
                    .foregroundStyle(Color.hstPrimary(0.65))
                    .lineLimit(1)
                    .minimumScaleFactor(0.55)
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
