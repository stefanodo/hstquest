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
///
/// Descompuesto en secciones pequeñas con tipos explícitos: el body
/// único con tres ramas grandes y ternarios anidados tumbaba el
/// type-checker de SwiftUI en el Mac de Stefano —«Command
/// SwiftCompile failed» sin diagnóstico, porque al caer el frontend
/// no se escribe el .dia—. Cada sección se comprueba por separado.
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
            content
        }
        .onChange(of: pickerItem) { _, item in
            guard let item else { return }
            Task { await handlePickerItem(item) }
        }
    }

    @ViewBuilder
    private var content: some View {
        if saved {
            savedSection
        } else if let preview {
            previewSection(image: preview)
        } else {
            pickerSection
        }
    }

    // MARK: - Secciones

    @ViewBuilder
    private var savedSection: some View {
        Label("Foto de progreso guardada.", systemImage: "checkmark.circle.fill")
            .font(.headline.weight(.bold))
            .foregroundStyle(.green)
        if let preview {
            previewImage(preview)
        }
    }

    private var saveButtonTitle: String {
        if uploading { return String(localized: "Guardando…", bundle: app.localizedBundle, locale: app.locale) }
        return errorMessage == nil
            ? String(localized: "Guardar foto", bundle: app.localizedBundle, locale: app.locale)
            : String(localized: "Reintentar", bundle: app.localizedBundle, locale: app.locale)
    }

    @ViewBuilder
    private func previewSection(image: UIImage) -> some View {
        Eyebrow(text: String(localized: "Preview · Sesión \(session.step + 1)", bundle: app.localizedBundle, locale: app.locale))
        previewImage(image)
        Text("Así quedará tu foto de progreso de esta sesión. Guárdala o elige otra.")
            .font(.subheadline)
            .foregroundStyle(Color.hstPrimary(0.72))
        errorLabel
        GlassEffectContainer(spacing: 10) {
            HStack(spacing: 10) {
                saveButton
                chooseAnotherPicker
            }
        }
        skipButton
    }

    private var saveButton: some View {
        Button {
            Task { await save() }
        } label: {
            Label(saveButtonTitle, systemImage: "checkmark")
                .font(.headline.weight(.bold))
                .frame(maxWidth: .infinity)
                .padding(.vertical, 4)
        }
        .buttonStyle(.glassProminent)
        .tint(.orange)
        .controlSize(.large)
        .disabled(uploading)
    }

    private var chooseAnotherPicker: some View {
        PhotosPicker(selection: $pickerItem, matching: .images) {
            Text("Elegir otra")
                .font(.headline.weight(.bold))
                .padding(.vertical, 4)
        }
        .buttonStyle(.glass)
        .controlSize(.large)
        .disabled(uploading)
    }

    private var skipButton: some View {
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
    }

    private var pickerTitle: String {
        existingPhoto == nil
            ? String(localized: "Tomar foto de progreso", bundle: app.localizedBundle, locale: app.locale)
            : String(localized: "Sustituir foto de progreso", bundle: app.localizedBundle, locale: app.locale)
    }

    private var pickerDetail: String {
        existingPhoto == nil
            ? String(localized: "Foto de progreso de cuerpo completo de esta sesión. Puedes omitirla.", bundle: app.localizedBundle, locale: app.locale)
            : String(localized: "Ya tienes foto de progreso de esta sesión. Puedes sustituirla.", bundle: app.localizedBundle, locale: app.locale)
    }

    @ViewBuilder
    private var pickerSection: some View {
        if let existingPhoto {
            existingPhotoImage(existingPhoto)
        }
        Text(pickerDetail)
            .font(.subheadline)
            .foregroundStyle(Color.hstPrimary(0.72))
        errorLabel
        PhotosPicker(selection: $pickerItem, matching: .images) {
            Label(pickerTitle, systemImage: "camera.fill")
                .font(.headline.weight(.bold))
                .frame(maxWidth: .infinity)
                .padding(.vertical, 4)
        }
        .buttonStyle(.glassProminent)
        .tint(.orange)
        .controlSize(.large)
    }

    private func existingPhotoImage(_ photo: ProgressPhoto) -> some View {
        CachedRemoteImage(url: app.assetURL(photo.url), maxPixelSize: 720) {
            Color.hstPrimary(0.08)
        }
        .frame(height: 220)
        .frame(maxWidth: .infinity)
        .clipShape(.rect(cornerRadius: 18))
    }

    @ViewBuilder
    private var errorLabel: some View {
        if let errorMessage {
            Label(errorMessage, systemImage: "exclamationmark.triangle.fill")
                .font(.subheadline.weight(.bold))
                .foregroundStyle(.red)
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

    // MARK: - Acciones

    private func handlePickerItem(_ item: PhotosPickerItem) async {
        errorMessage = nil
        // Reducida antes de preview y subida, encajada como en
        // la web: la foto original no sale del dispositivo y
        // nunca supera el límite de 8 MB del servidor.
        let data: Data? = try? await item.loadTransferable(type: Data.self)
        let jpeg: Data? = data.flatMap { raw in
            ImagePipeline.jpegData(from: raw, maxPixelSize: 1440, maxBytes: 7_500_000)
        }
        if let jpeg, let image = UIImage(data: jpeg) {
            pendingJPEG = jpeg
            preview = image
            saved = false
        } else {
            errorMessage = String(localized: "No se pudo leer esa imagen. Prueba con otra.", bundle: app.localizedBundle, locale: app.locale)
        }
        pickerItem = nil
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
                ?? String(localized: "No se pudo subir la foto. Revisa tu conexión e inténtalo otra vez.", bundle: app.localizedBundle, locale: app.locale)
            app.errorMessage = nil
        }
    }
}
