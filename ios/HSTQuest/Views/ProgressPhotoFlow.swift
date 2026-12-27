import PhotosUI
import SwiftUI
import UIKit

/// Flujo de foto de progreso con preview antes de guardar, como pide
/// la celebración de la web y con lo que la web no tenía: la foto
/// elegida se ve en la ventana, se puede cambiar u omitir, y solo se
/// sube al tocar Guardar. Si la subida falla, el error se ve dentro
/// de la misma ventana, la preview se conserva y se puede reintentar
/// sin volver a elegir la foto. Antes la celebración se cerraba
/// aunque la subida fallara y el error quedaba oculto tras la hoja:
/// la foto se perdía sin explicación.
struct ProgressPhotoCaptureView: View {
    @Environment(AppState.self) private var app
    var session: HSTLogic.Session
    var existingPhoto: ProgressPhoto?
    var onSaved: (() -> Void)?

    @State private var pickerItem: PhotosPickerItem?
    @State private var pendingJPEG: Data?
    @State private var preview: UIImage?
    @State private var uploading = false
    @State private var errorMessage: String?
    @State private var saved = false

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            if saved {
                Label("Foto de progreso guardada.", systemImage: "checkmark.circle.fill")
                    .font(.headline.weight(.bold))
                    .foregroundStyle(.green)
                if let preview {
                    previewImage(preview)
                }
            } else if let preview {
                Eyebrow(text: "Preview · Sesión \(session.step + 1)")
                previewImage(preview)
                Text("Así quedará tu foto de progreso de esta sesión. Guárdala o elige otra.")
                    .font(.subheadline)
                    .foregroundStyle(Color.hstPrimary(0.72))
                if let errorMessage {
                    Label(errorMessage, systemImage: "exclamationmark.triangle.fill")
                        .font(.subheadline.weight(.bold))
                        .foregroundStyle(.red)
                }
                GlassEffectContainer(spacing: 10) {
                    HStack(spacing: 10) {
                        Button {
                            Task { await save() }
                        } label: {
                            Label(
                                uploading ? "Guardando…" : errorMessage == nil
                                    ? "Guardar foto" : "Reintentar",
                                systemImage: "checkmark"
                            )
                            .font(.headline.weight(.bold))
                            .frame(maxWidth: .infinity)
                            .padding(.vertical, 4)
                        }
                        .buttonStyle(.glassProminent)
                        .tint(.orange)
                        .controlSize(.large)
                        .disabled(uploading)
                        PhotosPicker(selection: $pickerItem, matching: .images) {
                            Text("Elegir otra")
                                .font(.headline.weight(.bold))
                                .padding(.vertical, 4)
                        }
                        .buttonStyle(.glass)
                        .controlSize(.large)
                        .disabled(uploading)
                    }
                }
                Button {
                    pendingJPEG = nil
                    preview = nil
                    errorMessage = nil
                } label: {
                    Text("Omitir esta foto")
                        .font(.subheadline.weight(.bold))
                        .frame(maxWidth: .infinity)
                        .padding(.vertical, 2)
                }
                .buttonStyle(.glass)
                .disabled(uploading)
            } else {
                if let existingPhoto {
                    CachedRemoteImage(url: app.assetURL(existingPhoto.url), maxPixelSize: 720) {
                        Color.hstPrimary(0.08)
                    }
                    .frame(height: 220)
                    .frame(maxWidth: .infinity)
                    .clipShape(.rect(cornerRadius: 18))
                    Text("Ya tienes foto de progreso de esta sesión. Puedes sustituirla.")
                        .font(.subheadline)
                        .foregroundStyle(Color.hstPrimary(0.72))
                } else {
                    Text("Foto de progreso de cuerpo completo de esta sesión. Puedes omitirla.")
                        .font(.subheadline)
                        .foregroundStyle(Color.hstPrimary(0.72))
                }
                if let errorMessage {
                    Label(errorMessage, systemImage: "exclamationmark.triangle.fill")
                        .font(.subheadline.weight(.bold))
                        .foregroundStyle(.red)
                }
                PhotosPicker(selection: $pickerItem, matching: .images) {
                    Label(
                        existingPhoto == nil
                            ? "Tomar foto de progreso"
                            : "Sustituir foto de progreso",
                        systemImage: "camera.fill"
                    )
                    .font(.headline.weight(.bold))
                    .frame(maxWidth: .infinity)
                    .padding(.vertical, 4)
                }
                .buttonStyle(.glassProminent)
                .tint(.orange)
                .controlSize(.large)
            }
        }
        .onChange(of: pickerItem) { _, item in
            guard let item else { return }
            Task {
                errorMessage = nil
                // Reducida antes de preview y subida, encajada como en
                // la web: la foto original no sale del dispositivo y
                // nunca supera el límite de 8 MB del servidor.
                if let data = try? await item.loadTransferable(type: Data.self),
                   let jpeg = ImagePipeline.jpegData(from: data, maxPixelSize: 1440, maxBytes: 7_500_000),
                   let image = UIImage(data: jpeg) {
                    pendingJPEG = jpeg
                    preview = image
                    saved = false
                } else {
                    errorMessage = "No se pudo leer esa imagen. Prueba con otra."
                }
                pickerItem = nil
            }
        }
    }

    private func previewImage(_ image: UIImage) -> some View {
        Image(uiImage: image)
            .resizable()
            .scaledToFill()
            .frame(height: 320)
            .frame(maxWidth: .infinity)
            .clipShape(.rect(cornerRadius: 20))
            .accessibilityLabel("Preview de tu foto de progreso")
    }

    private func save() async {
        guard let pendingJPEG, !uploading else { return }
        uploading = true
        defer { uploading = false }
        let ok = await app.uploadProgressPhoto(
            imageData: pendingJPEG, session: session
        )
        if ok {
            saved = true
            errorMessage = nil
            onSaved?()
        } else {
            // El error se queda en esta ventana, con la preview
            // intacta para reintentar: nada se cierra ni se pierde.
            errorMessage = app.errorMessage
                ?? "No se pudo subir la foto. Revisa tu conexión e inténtalo otra vez."
            app.errorMessage = nil
        }
    }
}
