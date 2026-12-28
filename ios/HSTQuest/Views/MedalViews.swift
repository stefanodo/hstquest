import SwiftUI

/// Medallas de esmalte y metal, estilo premios de Fitness: cada una
/// con su forma (círculo, escudo o hexágono), su esmalte de color y
/// su borde metálico con brillo. Sin conseguir, solo el contorno
/// gris; al ganarla se enciende el esmalte. Al tocar una ganada se
/// abre en grande y se gira con el dedo en 3D: el reverso es gris
/// metálico con el nombre y la fecha grabados. La medalla tiene
/// grosor fino con canto liso metálico (sin estrías), la mitad
/// del primer intento grueso, para que al girarla de canto no se
/// vea plana; el brillo se mueve con el giro.

private enum MedalShapeKind { case circle, shield, hexagon }
private enum MedalPattern { case rings, circles, steps, facets, triple, numeral }

private struct MedalDesign {
    var shape: MedalShapeKind
    var pattern: MedalPattern
    var bg: Color
    var enamel: [Color]
    var gold = false

    static func forId(_ id: String) -> MedalDesign {
        switch id {
        case "cazajefes":
            return MedalDesign(shape: .shield, pattern: .circles,
                bg: Color(red: 0.95, green: 0.92, blue: 0.85),
                enamel: [Color(red: 1.0, green: 0.48, blue: 0.42), Color(red: 0.85, green: 0.02, blue: 0.16)])
        case "escalera-perfecta":
            return MedalDesign(shape: .hexagon, pattern: .steps,
                bg: Color(red: 0.95, green: 0.92, blue: 0.85),
                enamel: [Color(red: 0.78, green: 0.95, blue: 0.43), Color(red: 0.48, green: 0.78, blue: 0.05)])
        case "en-racha":
            return MedalDesign(shape: .shield, pattern: .rings,
                bg: Color(red: 0.95, green: 0.92, blue: 0.85),
                enamel: [Color(red: 1.0, green: 0.56, blue: 0.70), Color(red: 0.94, green: 0.28, blue: 0.44)])
        case "ciclo-completo":
            return MedalDesign(shape: .circle, pattern: .circles,
                bg: Color(red: 0.96, green: 0.94, blue: 0.87),
                enamel: [Color(red: 0.49, green: 0.85, blue: 0.94), Color(red: 0.07, green: 0.54, blue: 0.70)],
                gold: true)
        case "renacido":
            return MedalDesign(shape: .hexagon, pattern: .facets,
                bg: Color(red: 0.06, green: 0.13, blue: 0.18),
                enamel: [Color(red: 0.30, green: 0.79, blue: 0.94), Color(red: 0.02, green: 0.84, blue: 0.63)])
        case "semana-perfecta":
            return MedalDesign(shape: .hexagon, pattern: .facets,
                bg: Color(red: 0.95, green: 0.92, blue: 0.85),
                enamel: [Color(red: 0.37, green: 0.92, blue: 0.83), Color(red: 0.05, green: 0.58, blue: 0.53)])
        case "negativas-superadas":
            return MedalDesign(shape: .shield, pattern: .circles,
                bg: Color(red: 0.09, green: 0.07, blue: 0.17),
                enamel: [Color(red: 0.77, green: 0.71, blue: 0.99), Color(red: 0.43, green: 0.16, blue: 0.85)])
        case "tonelaje":
            return MedalDesign(shape: .circle, pattern: .rings,
                bg: Color(red: 0.08, green: 0.10, blue: 0.18),
                enamel: [Color(red: 0.58, green: 0.77, blue: 0.99), Color(red: 0.11, green: 0.31, blue: 0.85)])
        case "archivo-vivo":
            return MedalDesign(shape: .shield, pattern: .triple,
                bg: Color(red: 0.95, green: 0.92, blue: 0.85),
                enamel: [Color(red: 0.99, green: 0.83, blue: 0.30), Color(red: 0.85, green: 0.47, blue: 0.02)])
        case "nivel-10":
            return MedalDesign(shape: .hexagon, pattern: .numeral,
                bg: Color(red: 0.96, green: 0.94, blue: 0.87),
                enamel: [Color(red: 0.99, green: 0.64, blue: 0.71), Color(red: 0.88, green: 0.11, blue: 0.28)],
                gold: true)
        case "veterano":
            return MedalDesign(shape: .circle, pattern: .rings,
                bg: Color(red: 0.96, green: 0.94, blue: 0.87),
                enamel: [Color(red: 0.49, green: 0.85, blue: 0.94), Color(red: 0.01, green: 0.41, blue: 0.64)],
                gold: true)
        default: // primera-mision
            return MedalDesign(shape: .circle, pattern: .rings,
                bg: Color(red: 0.17, green: 0.18, blue: 0.22),
                enamel: [Color(red: 1.0, green: 0.70, blue: 0.37), Color(red: 0.91, green: 0.36, blue: 0.02)])
        }
    }
}

private struct HexagonShape: Shape {
    func path(in rect: CGRect) -> Path {
        let w = rect.width, h = rect.height
        var path = Path()
        path.move(to: CGPoint(x: rect.minX + w * 0.5, y: rect.minY))
        path.addLine(to: CGPoint(x: rect.minX + w * 0.9, y: rect.minY + h * 0.23))
        path.addLine(to: CGPoint(x: rect.minX + w * 0.9, y: rect.minY + h * 0.77))
        path.addLine(to: CGPoint(x: rect.minX + w * 0.5, y: rect.maxY))
        path.addLine(to: CGPoint(x: rect.minX + w * 0.1, y: rect.minY + h * 0.77))
        path.addLine(to: CGPoint(x: rect.minX + w * 0.1, y: rect.minY + h * 0.23))
        path.closeSubpath()
        return path
    }
}

private struct ShieldShape: Shape {
    func path(in rect: CGRect) -> Path {
        let w = rect.width, h = rect.height
        var path = Path()
        path.move(to: CGPoint(x: rect.minX + w * 0.1, y: rect.minY + h * 0.12))
        path.addQuadCurve(
            to: CGPoint(x: rect.minX + w * 0.19, y: rect.minY + h * 0.03),
            control: CGPoint(x: rect.minX + w * 0.1, y: rect.minY + h * 0.03)
        )
        path.addLine(to: CGPoint(x: rect.minX + w * 0.81, y: rect.minY + h * 0.03))
        path.addQuadCurve(
            to: CGPoint(x: rect.minX + w * 0.9, y: rect.minY + h * 0.12),
            control: CGPoint(x: rect.minX + w * 0.9, y: rect.minY + h * 0.03)
        )
        path.addLine(to: CGPoint(x: rect.minX + w * 0.9, y: rect.minY + h * 0.64))
        path.addLine(to: CGPoint(x: rect.minX + w * 0.5, y: rect.maxY))
        path.addLine(to: CGPoint(x: rect.minX + w * 0.1, y: rect.minY + h * 0.64))
        path.closeSubpath()
        return path
    }
}

private func medalShape(_ kind: MedalShapeKind) -> AnyShape {
    switch kind {
    case .circle: return AnyShape(Circle())
    case .shield: return AnyShape(ShieldShape())
    case .hexagon: return AnyShape(HexagonShape())
    }
}

/// Una medalla: metal, esmalte y brillo; o solo el contorno gris.
struct MedalBadgeView: View {
    @Environment(AppState.self) private var app
    var medal: HSTLogic.Medal
    var size: CGFloat = 88
    /// Desplaza el brillo al girar la medalla en grande.
    var glossShift: CGFloat = 0

    var body: some View {
        let design = MedalDesign.forId(medal.id)
        let shape = medalShape(design.shape)
        if !medal.got {
            ZStack {
                shape.stroke(Color.hstPrimary(0.35), lineWidth: size * 0.03)
                shape.stroke(Color.hstPrimary(0.22), lineWidth: size * 0.025)
                    .padding(size * 0.09)
                Circle().stroke(Color.hstPrimary(0.22), lineWidth: size * 0.025)
                    .frame(width: size * 0.34, height: size * 0.34)
                Circle().stroke(Color.hstPrimary(0.22), lineWidth: size * 0.025)
                    .frame(width: size * 0.15, height: size * 0.15)
            }
            .frame(width: size, height: size)
            .accessibilityLabel("\(medal.name), sin conseguir")
        } else {
            let metal = LinearGradient(
                colors: design.gold
                    ? [Color(red: 1.0, green: 0.95, blue: 0.77),
                       Color(red: 0.79, green: 0.59, blue: 0.18),
                       Color(red: 0.97, green: 0.87, blue: 0.54)]
                    : [Color(red: 0.97, green: 0.98, blue: 0.99),
                       Color(red: 0.55, green: 0.59, blue: 0.65),
                       Color(red: 0.90, green: 0.92, blue: 0.95)],
                startPoint: .topLeading, endPoint: .bottomTrailing
            )
            let enamel = RadialGradient(
                colors: design.enamel, center: .init(x: 0.35, y: 0.3),
                startRadius: 0, endRadius: size
            )
            ZStack {
                shape.fill(metal)
                ZStack {
                    design.bg
                    pattern(design: design, enamel: enamel, metal: metal)
                    Ellipse().fill(.white.opacity(0.28))
                        .frame(width: size * 0.44, height: size * 0.18)
                        .rotationEffect(.degrees(-22))
                        .offset(x: -size * 0.14 + size * glossShift, y: -size * 0.27)
                }
                .clipShape(shape)
                .padding(size * 0.055)
            }
            .frame(width: size, height: size)
            .shadow(color: .black.opacity(0.35), radius: size * 0.09, y: size * 0.06)
            // Marco cosmético Plus: halo dorado o neón solo con Plus
            // activo; el clásico no añade nada.
            .shadow(
                color: app.effectiveMedalFrame == "dorado"
                    ? .yellow.opacity(0.85)
                    : app.effectiveMedalFrame == "neon"
                        ? .teal.opacity(0.9) : .clear,
                radius: size * 0.12
            )
            .accessibilityLabel(medal.name)
        }
    }

    @ViewBuilder
    private func pattern(
        design: MedalDesign, enamel: RadialGradient, metal: LinearGradient
    ) -> some View {
        switch design.pattern {
        case .rings:
            ZStack {
                Circle().fill(enamel).padding(size * 0.10)
                Circle().fill(metal).padding(size * 0.20)
                Circle().fill(design.bg).padding(size * 0.28)
                Circle().fill(metal).padding(size * 0.37)
                Circle().fill(design.bg).padding(size * 0.44)
            }
        case .circles:
            ZStack {
                Circle().fill(enamel)
                    .frame(width: size * 0.54, height: size * 0.54)
                    .overlay(Circle().stroke(metal, lineWidth: size * 0.03))
                    .offset(x: size * 0.13, y: -size * 0.13)
                Circle().fill(enamel.opacity(0.88))
                    .frame(width: size * 0.42, height: size * 0.42)
                    .overlay(Circle().stroke(metal, lineWidth: size * 0.03))
                    .offset(x: -size * 0.12, y: size * 0.05)
            }
        case .triple:
            ZStack {
                ForEach(Array([(-0.13, -0.13), (0.13, -0.13), (0.0, 0.08)].enumerated()), id: \.offset) { _, offset in
                    Circle().fill(enamel.opacity(0.85))
                        .frame(width: size * 0.40, height: size * 0.40)
                        .overlay(Circle().stroke(metal, lineWidth: size * 0.03))
                        .offset(x: size * offset.0, y: size * offset.1)
                }
            }
        case .steps:
            StepsShape().fill(enamel)
                .overlay(StepsShape().stroke(metal, lineWidth: size * 0.03))
        case .facets:
            FacetsShape().fill(enamel)
                .overlay(FacetsShape().stroke(metal, lineWidth: size * 0.03))
        case .numeral:
            ZStack {
                FacetsShape().fill(enamel)
                    .overlay(FacetsShape().stroke(metal, lineWidth: size * 0.03))
                    .scaleEffect(x: -1, y: 1)
                Text("10")
                    .font(.system(size: size * 0.30, weight: .heavy))
                    .foregroundStyle(.white)
                    .offset(x: size * 0.08, y: size * 0.16)
            }
        }
    }
}

private struct StepsShape: Shape {
    func path(in rect: CGRect) -> Path {
        let w = rect.width, h = rect.height
        var path = Path()
        path.move(to: CGPoint(x: rect.minX, y: rect.minY))
        path.addLine(to: CGPoint(x: rect.maxX, y: rect.minY))
        path.addLine(to: CGPoint(x: rect.maxX, y: rect.minY + h * 0.30))
        path.addLine(to: CGPoint(x: rect.minX + w * 0.58, y: rect.minY + h * 0.30))
        path.addLine(to: CGPoint(x: rect.minX + w * 0.58, y: rect.minY + h * 0.46))
        path.addLine(to: CGPoint(x: rect.minX + w * 0.34, y: rect.minY + h * 0.46))
        path.addLine(to: CGPoint(x: rect.minX + w * 0.34, y: rect.minY + h * 0.62))
        path.addLine(to: CGPoint(x: rect.minX, y: rect.minY + h * 0.62))
        path.closeSubpath()
        return path
    }
}

private struct FacetsShape: Shape {
    func path(in rect: CGRect) -> Path {
        let w = rect.width, h = rect.height
        var path = Path()
        path.move(to: CGPoint(x: rect.minX, y: rect.minY))
        path.addLine(to: CGPoint(x: rect.minX + w * 0.62, y: rect.minY))
        path.addLine(to: CGPoint(x: rect.minX + w * 0.44, y: rect.minY + h * 0.44))
        path.addLine(to: CGPoint(x: rect.minX + w * 0.70, y: rect.minY + h * 0.44))
        path.addLine(to: CGPoint(x: rect.minX + w * 0.40, y: rect.maxY))
        path.addLine(to: CGPoint(x: rect.minX, y: rect.maxY))
        path.closeSubpath()
        return path
    }
}

/// Fecha grabada en el reverso; sin inventar si no se conoce.
func medalDateLabel(_ earnedAt: String?) -> String {
    guard let earnedAt, let date = HSTLogic.parseDate(earnedAt) else {
        return String(localized: "Fecha no registrada", bundle: .hstLocalized, locale: .app)
    }
    let formatter = DateFormatter()
    formatter.locale = .app
    // Plantilla localizada: «28 de diciembre de 2026» en español,
    // «December 28, 2026» en inglés.
    formatter.setLocalizedDateFormatFromTemplate("dMMMM yyyy")
    return formatter.string(from: date)
}

/// Medalla en grande, girable con el dedo en 3D. Al dar la vuelta,
/// reverso gris metálico con el nombre y la fecha grabados.
struct MedalDetailView: View {
    var medal: HSTLogic.Medal
    @Environment(\.dismiss) private var dismiss
    @State private var angle: Double = 0
    @State private var dragStartAngle: Double?

    private var showingBack: Bool {
        let normalized = angle.truncatingRemainder(dividingBy: 360)
        let positive = normalized < 0 ? normalized + 360 : normalized
        return positive > 90 && positive < 270
    }

    /// Medio grosor del canto liso fino aprobado por Stefano
    /// («canto liso pero la mitad de ancha»).
    private static let halfThickness: CGFloat = 6
    private static let edgeOffsets: [CGFloat] =
        [-6, -4.5, -3, -1.5, 0, 1.5, 3, 4.5, 6]

    private var design: MedalDesign { MedalDesign.forId(medal.id) }
    private var rad: Double { angle * .pi / 180 }
    private var sinAngle: Double { sin(rad) }
    private var cosAngle: Double { cos(rad) }

    /// Metal liso del canto: plata u oro según la medalla.
    private var edgeGradient: LinearGradient {
        LinearGradient(
            colors: design.gold
                ? [Color(red: 0.54, green: 0.39, blue: 0.08),
                   Color(red: 0.97, green: 0.87, blue: 0.54),
                   Color(red: 0.79, green: 0.59, blue: 0.18),
                   Color(red: 1.0, green: 0.95, blue: 0.77),
                   Color(red: 0.54, green: 0.39, blue: 0.08)]
                : [Color(red: 0.35, green: 0.38, blue: 0.42),
                   Color(red: 0.83, green: 0.85, blue: 0.89),
                   Color(red: 0.49, green: 0.52, blue: 0.58),
                   Color(red: 0.91, green: 0.93, blue: 0.95),
                   Color(red: 0.39, green: 0.42, blue: 0.47)],
            startPoint: .leading, endPoint: .trailing
        )
    }

    /// Una capa del canto: la silueta de la medalla desplazada
    /// según el giro, para que de canto se vea el grosor.
    private func edgeLayer(_ z: CGFloat, size: CGFloat) -> some View {
        medalShape(design.shape)
            .fill(edgeGradient)
            .frame(width: size - 2, height: size - 2)
            .brightness(-0.10 + 0.14 * abs(sinAngle))
            .rotation3DEffect(
                .degrees(angle), axis: (x: 0, y: 1, z: 0), perspective: 0.55
            )
            .offset(x: CGFloat(sinAngle) * z)
    }

    private func frontFace(size: CGFloat) -> some View {
        MedalBadgeView(medal: medal, size: size, glossShift: CGFloat(sinAngle) * 0.11)
            .brightness(-0.18 * (1 - max(0, cosAngle)))
            .rotation3DEffect(
                .degrees(angle), axis: (x: 0, y: 1, z: 0), perspective: 0.55
            )
            .offset(x: CGFloat(sinAngle) * Self.halfThickness)
    }

    private func backFace(size: CGFloat) -> some View {
        medalBack(size: size)
            .brightness(-0.18 * (1 - max(0, -cosAngle)))
            .rotation3DEffect(
                .degrees(angle + 180), axis: (x: 0, y: 1, z: 0),
                perspective: 0.55
            )
            .offset(x: -CGFloat(sinAngle) * Self.halfThickness)
    }

    var body: some View {
        GeometryReader { geo in
            // La medalla manda, pero todo cabe sin scroll en
            // cualquier iPhone: tamaño según ancho y alto útiles.
            let medalSize = min(248, geo.size.width - 72, geo.size.height * 0.40)
            ZStack {
                AmbientBackground()
                // Halo del color del esmalte tras la medalla.
                Circle()
                    .fill(design.enamel[1].opacity(0.34))
                    .frame(width: medalSize * 1.7, height: medalSize * 1.7)
                    .blur(radius: 52)
                    .offset(y: -geo.size.height * 0.06)
                VStack(spacing: 10) {
                HStack {
                    Spacer()
                    Button { dismiss() } label: {
                        Image(systemName: "xmark").font(.headline.weight(.bold)).padding(8)
                    }
                    .buttonStyle(.glass)
                    .accessibilityLabel("Cerrar")
                }
                Spacer()
                Text("MEDALLA CONSEGUIDA")
                    .font(.caption.weight(.heavy)).tracking(4)
                    .foregroundStyle(Color.hstAccent)
                ZStack {
                    ForEach(Self.edgeOffsets, id: \.self) { z in
                        edgeLayer(z, size: medalSize)
                    }
                    if showingBack {
                        backFace(size: medalSize)
                    } else {
                        frontFace(size: medalSize)
                    }
                }
                .frame(width: medalSize + 12, height: medalSize + 12)
                .contentShape(Rectangle())
                .gesture(
                    DragGesture()
                        .onChanged { value in
                            if dragStartAngle == nil { dragStartAngle = angle }
                            angle = (dragStartAngle ?? 0)
                                + Double(value.translation.width) * 0.9
                        }
                        .onEnded { _ in
                            dragStartAngle = nil
                            withAnimation(.spring(response: 0.55, dampingFraction: 0.82)) {
                                angle = (angle / 180).rounded() * 180
                            }
                        }
                )
                .accessibilityLabel("Medalla \(medal.name). Arrastra para girarla")
                Text(medal.name)
                    .font(.title.weight(.black)).foregroundStyle(Color.hstPrimary)
                Text(medal.desc)
                    .font(.subheadline).foregroundStyle(Color.hstPrimary(0.72))
                Button {
                    withAnimation(.spring(response: 0.65, dampingFraction: 0.82)) {
                        angle = (angle / 180).rounded() * 180 + 180
                    }
                } label: {
                    Text(showingBack ? "Ver el anverso" : "Dar la vuelta")
                        .font(.headline.weight(.bold))
                        .padding(.horizontal, 10).padding(.vertical, 5)
                }
                .buttonStyle(.glass)
                .controlSize(.large)
                Text("Arrastra la medalla para girarla.")
                    .font(.footnote).foregroundStyle(Color.hstPrimary(0.55))
                Spacer()
                }
                .padding(20)
            }
        }
        .presentationDragIndicator(.visible)
    }

    /// Reverso gris metálico con las letras grabadas (hundidas:
    /// luz abajo, sombra arriba).
    private func medalBack(size: CGFloat) -> some View {
        let shape = medalShape(design.shape)
        return ZStack {
            shape.fill(
                RadialGradient(
                    colors: [
                        Color(red: 0.91, green: 0.92, blue: 0.94),
                        Color(red: 0.67, green: 0.70, blue: 0.75),
                        Color(red: 0.47, green: 0.51, blue: 0.56),
                        Color(red: 0.60, green: 0.64, blue: 0.69),
                    ],
                    center: .init(x: 0.35, y: 0.3), startRadius: 0, endRadius: 190
                )
            )
            shape.stroke(Color.white.opacity(0.35), lineWidth: 6).padding(4)
            shape.stroke(Color(red: 0.35, green: 0.38, blue: 0.44).opacity(0.45), lineWidth: 10)
                .padding(16)
            VStack(spacing: 9) {
                Text("HST QUEST")
                    .font(.caption.weight(.heavy)).tracking(5)
                Text(medal.name)
                    .font(.system(size: 28, weight: .black))
                    .multilineTextAlignment(.center)
                Text(medalDateLabel(medal.earnedAt))
                    .font(.headline.weight(.bold))
            }
            .foregroundStyle(Color(red: 0.36, green: 0.39, blue: 0.45))
            .shadow(color: .white.opacity(0.75), radius: 0, y: 1)
            .padding(size * 0.15)
        }
        .frame(width: size, height: size)
        .shadow(color: .black.opacity(0.45), radius: 22, y: 14)
    }
}
