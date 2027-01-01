import SwiftUI
import UIKit

/// Foto elegida pendiente de encuadrar, para presentar la hoja.
struct AvatarCropImage: Identifiable {
    let id = UUID()
    var image: UIImage
}

/// Diálogo «Encuadra tu foto», como en la web: recorte cuadrado con
/// arrastre para mover, pinza y slider para el zoom, y render a
/// 512×512 comprimido antes de subir. El original nunca sale del
/// iPhone; el servidor vuelve a validar y re-codificar. SwiftUI
/// nativo con Liquid Glass del sistema, a la altura del resto.
struct AvatarCropView: View {
    @Environment(AppState.self) private var app
    @Environment(\.dismiss) private var dismiss
    var image: UIImage

    @State private var zoom: CGFloat = 1
    @State private var offset: CGSize = .zero
    @State private var dragStart: CGSize?
    @State private var pinchStartZoom: CGFloat?
    @State private var busy = false
    @State private var errorText: String?

    private var imageSize: CGSize {
        CGSize(
            width: image.size.width * image.scale,
            height: image.size.height * image.scale
        )
    }

    var body: some View {
        NavigationStack {
            ZStack {
                AmbientBackground()
                ScrollView {
                    VStack(alignment: .leading, spacing: 16) {
                        Text("Arrastra para mover y acerca con el zoom. Se guarda en cuadrado, optimizada.")
                            .font(.subheadline)
                            .foregroundStyle(Color.hstPrimary(0.72))
                        cropFrame
                        zoomRow
                        if let errorText {
                            Text(errorText)
                                .font(.footnote.weight(.semibold))
                                .foregroundStyle(.red)
                        }
                        buttons
                    }
                    .pageMargin()
                    .padding(.vertical, 20)
                }
            }
            .navigationTitle("Encuadra tu foto")
            .navigationBarTitleDisplayMode(.inline)
            .interactiveDismissDisabled(busy)
        }
        .presentationDetents([.large])
        .presentationDragIndicator(.visible)
    }

    private var cropFrame: some View {
        GeometryReader { geometry in
            let frame = geometry.size.width
            let baseScale = frame / max(min(imageSize.width, imageSize.height), 1)
            let displayWidth = imageSize.width * baseScale * zoom
            let displayHeight = imageSize.height * baseScale * zoom
            ZStack {
                Color.hstPrimary(0.08)
                Image(uiImage: image)
                    .resizable()
                    .frame(width: displayWidth, height: displayHeight)
                    .offset(offset)
            }
            .frame(width: frame, height: frame)
            .clipShape(.rect(cornerRadius: 24))
            .overlay(
                RoundedRectangle(cornerRadius: 24)
                    .strokeBorder(Color.hstPrimary(0.25), lineWidth: 1)
            )
            .contentShape(.rect)
            .gesture(dragGesture(frame: frame))
            .simultaneousGesture(pinchGesture(frame: frame))
            .accessibilityLabel("Vista previa del recorte cuadrado")
            .accessibilityAction(named: Text("Mover foto a la izquierda")) {
                offset = clamped(CGSize(width: offset.width - 24, height: offset.height), zoom: zoom, frame: lastFrame)
            }
            .accessibilityAction(named: Text("Mover foto a la derecha")) {
                offset = clamped(CGSize(width: offset.width + 24, height: offset.height), zoom: zoom, frame: lastFrame)
            }
            .accessibilityAction(named: Text("Mover foto hacia arriba")) {
                offset = clamped(CGSize(width: offset.width, height: offset.height - 24), zoom: zoom, frame: lastFrame)
            }
            .accessibilityAction(named: Text("Mover foto hacia abajo")) {
                offset = clamped(CGSize(width: offset.width, height: offset.height + 24), zoom: zoom, frame: lastFrame)
            }
        }
        .aspectRatio(1, contentMode: .fit)
        .onGeometryChange(for: CGFloat.self) { $0.size.width } action: { width in
            if width > 0 { lastFrame = width }
        }
    }

    private var zoomRow: some View {
        HStack(spacing: 12) {
            Text("Zoom")
                .font(.subheadline.weight(.semibold))
                .foregroundStyle(Color.hstPrimary(0.8))
            Image(systemName: "minus.magnifyingglass")
                .foregroundStyle(Color.hstPrimary(0.55))
            Slider(value: $zoom, in: 1...3)
                .tint(.orange)
                .onChange(of: zoom) { _, _ in
                    offset = clamped(offset, zoom: zoom, frame: lastFrame)
                }
                .accessibilityLabel("Zoom del recorte")
            Image(systemName: "plus.magnifyingglass")
                .foregroundStyle(Color.hstPrimary(0.55))
        }
    }

    // El lado del marco se conoce al pintar; el slider lo reutiliza
    // para saturar el desplazamiento al cambiar el zoom.
    @State private var lastFrame: CGFloat = 320

    private var buttons: some View {
        GlassEffectContainer(spacing: 10) {
            HStack(spacing: 10) {
                Button {
                    dismiss()
                } label: {
                    Text("Cancelar")
                        .font(.subheadline.weight(.bold))
                        .frame(maxWidth: .infinity)
                        .padding(.vertical, 6)
                }
                .buttonStyle(.glass)
                .disabled(busy)
                Button {
                    Task { await confirm() }
                } label: {
                    HStack(spacing: 7) {
                        if busy {
                            ProgressView()
                                .controlSize(.small)
                                .tint(.white)
                        }
                        Text(busy ? "Subiendo…" : "Usar esta foto")
                    }
                    .font(.subheadline.weight(.bold))
                    .frame(maxWidth: .infinity)
                    .padding(.vertical, 6)
                }
                .buttonStyle(.glassProminent)
                .tint(.orange)
                .disabled(busy)
            }
        }
    }

    private func maxOffset(zoom: CGFloat, frame: CGFloat) -> CGSize {
        let baseScale = frame / max(min(imageSize.width, imageSize.height), 1)
        return CGSize(
            width: max((imageSize.width * baseScale * zoom - frame) / 2, 0),
            height: max((imageSize.height * baseScale * zoom - frame) / 2, 0)
        )
    }

    private func clamped(_ value: CGSize, zoom: CGFloat, frame: CGFloat) -> CGSize {
        let limit = maxOffset(zoom: zoom, frame: frame)
        return CGSize(
            width: min(limit.width, max(-limit.width, value.width)),
            height: min(limit.height, max(-limit.height, value.height))
        )
    }

    private func dragGesture(frame: CGFloat) -> some Gesture {
        DragGesture()
            .onChanged { value in
                lastFrame = frame
                if dragStart == nil { dragStart = offset }
                let start = dragStart ?? .zero
                offset = clamped(
                    CGSize(
                        width: start.width + value.translation.width,
                        height: start.height + value.translation.height
                    ),
                    zoom: zoom, frame: frame
                )
            }
            .onEnded { _ in dragStart = nil }
    }

    private func pinchGesture(frame: CGFloat) -> some Gesture {
        MagnifyGesture()
            .onChanged { value in
                lastFrame = frame
                if pinchStartZoom == nil { pinchStartZoom = zoom }
                let start = pinchStartZoom ?? 1
                zoom = min(3, max(1, start * value.magnification))
                offset = clamped(offset, zoom: zoom, frame: frame)
            }
            .onEnded { _ in pinchStartZoom = nil }
    }

    private func confirm() async {
        guard !busy else { return }
        busy = true
        defer { busy = false }
        let limit = maxOffset(zoom: zoom, frame: lastFrame)
        // Arrastrar la foto a la derecha enseña su parte izquierda:
        // el desplazamiento normalizado va al contrario, como en la
        // web (offset en [-1, 1], 0 centrado).
        let offsetX = limit.width > 0 ? -offset.width / limit.width : 0
        let offsetY = limit.height > 0 ? -offset.height / limit.height : 0
        guard let jpeg = ImagePipeline.croppedAvatarJPEG(
            image: image, zoom: zoom, offsetX: offsetX, offsetY: offsetY
        ) else {
            errorText = String(localized: "No se pudo preparar la foto. Prueba con otra.", bundle: app.localizedBundle, locale: app.locale)
            return
        }
        if await app.uploadAvatar(imageData: jpeg) {
            dismiss()
        } else {
            // El error se queda dentro del diálogo, sin perder el
            // encuadre, y no se duplica en la alerta general.
            errorText = app.errorMessage ?? String(localized: "No se pudo subir la foto.", bundle: app.localizedBundle, locale: app.locale)
            app.errorMessage = nil
        }
    }
}
