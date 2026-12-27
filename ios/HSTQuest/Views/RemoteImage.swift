import ImageIO
import SwiftUI
import UIKit

/// Imagen remota con caché en memoria y decodificación reducida al
/// tamaño que se pinta. AsyncImage no cachea entre pantallas ni reduce
/// antes de decodificar: avatar y fotos se descargaban y decodificaban
/// a tamaño completo en Mapa, Héroe, Ajustes y el visor. Aquí la
/// miniatura se genera con ImageIO (sin decodificar la foto entera) y
/// se guarda en NSCache con coste, para que el sistema la purgue bajo
/// presión de memoria. La sesión compartida lleva la cookie httpOnly,
/// igual que AsyncImage.
struct CachedRemoteImage<Placeholder: View>: View {
    var url: URL?
    var maxPixelSize: CGFloat
    var contentMode: ContentMode = .fill
    @ViewBuilder var placeholder: () -> Placeholder

    @State private var image: UIImage?

    var body: some View {
        Group {
            if let image {
                Image(uiImage: image)
                    .resizable()
                    .aspectRatio(contentMode: contentMode)
            } else {
                placeholder()
            }
        }
        .task(id: cacheKey) {
            image = await RemoteImageCache.shared.image(
                for: url, maxPixelSize: maxPixelSize
            )
        }
    }

    private var cacheKey: String {
        "\(url?.absoluteString ?? "sin-url")#\(Int(maxPixelSize))"
    }
}

@MainActor
final class RemoteImageCache {
    static let shared = RemoteImageCache()

    private let cache = NSCache<NSString, UIImage>()
    private var inFlight: [String: Task<UIImage?, Never>] = [:]

    private init() {
        cache.totalCostLimit = 48 * 1024 * 1024
        cache.countLimit = 80
    }

    func image(for url: URL?, maxPixelSize: CGFloat) async -> UIImage? {
        guard let url else { return nil }
        let key = "\(url.absoluteString)#\(Int(maxPixelSize))"
        if let cached = cache.object(forKey: key as NSString) {
            return cached
        }
        if let task = inFlight[key] {
            return await task.value
        }
        let task = Task<UIImage?, Never> {
            guard let (data, response) = try? await URLSession.shared.data(from: url),
                  let http = response as? HTTPURLResponse,
                  (200..<300).contains(http.statusCode) else {
                return nil
            }
            return ImagePipeline.downsampledImage(data: data, maxPixelSize: maxPixelSize)
        }
        inFlight[key] = task
        let image = await task.value
        inFlight[key] = nil
        if let image {
            let cost = Int(image.size.width * image.size.height * image.scale * image.scale * 4)
            cache.setObject(image, forKey: key as NSString, cost: cost)
        }
        return image
    }
}

/// Reducción de imágenes con ImageIO: miniatura sin decodificar la
/// foto completa, para pintar y para subir (una foto de cámara de
/// 48 MP no debe viajar entera a la API ni ocupar su memoria).
enum ImagePipeline {
    nonisolated static func downsampledImage(data: Data, maxPixelSize: CGFloat) -> UIImage? {
        let options: [CFString: Any] = [kCGImageSourceShouldCache: false]
        guard let source = CGImageSourceCreateWithData(data as CFData, options as CFDictionary) else {
            return nil
        }
        let thumbnailOptions: [CFString: Any] = [
            kCGImageSourceCreateThumbnailFromImageAlways: true,
            kCGImageSourceShouldCacheImmediately: true,
            kCGImageSourceCreateThumbnailWithTransform: true,
            kCGImageSourceThumbnailMaxPixelSize: maxPixelSize,
        ]
        guard let cgImage = CGImageSourceCreateThumbnailAtIndex(
            source, 0, thumbnailOptions as CFDictionary
        ) else {
            return nil
        }
        return UIImage(cgImage: cgImage)
    }

    /// Rectángulo cuadrado a recortar según zoom y desplazamiento,
    /// espejo de `cropRect` de la web: zoom 1 es el cuadrado más
    /// grande que cabe y el desplazamiento va en [-1, 1] saturado.
    nonisolated static func cropRect(
        imageWidth: CGFloat, imageHeight: CGFloat,
        zoom: CGFloat, offsetX: CGFloat, offsetY: CGFloat
    ) -> CGRect {
        let z = min(4, max(1, zoom))
        let size = min(imageWidth, imageHeight) / z
        let clamp = { (value: CGFloat) in min(1, max(-1, value)) }
        let maxX = imageWidth - size
        let maxY = imageHeight - size
        return CGRect(
            x: (maxX / 2) * (1 + clamp(offsetX)),
            y: (maxY / 2) * (1 + clamp(offsetY)),
            width: size, height: size
        )
    }

    /// Recorte cuadrado de la foto de perfil renderizado a 512×512
    /// y comprimido, como la web: el original nunca sale del iPhone
    /// y el servidor vuelve a validar y re-codificar a WebP.
    nonisolated static func croppedAvatarJPEG(
        image: UIImage, zoom: CGFloat, offsetX: CGFloat, offsetY: CGFloat
    ) -> Data? {
        let pixelWidth = image.size.width * image.scale
        let pixelHeight = image.size.height * image.scale
        guard pixelWidth > 0, pixelHeight > 0 else { return nil }
        let rect = cropRect(
            imageWidth: pixelWidth, imageHeight: pixelHeight,
            zoom: zoom, offsetX: offsetX, offsetY: offsetY
        )
        let output: CGFloat = 512
        let scale = output / rect.width
        let renderer = UIGraphicsImageRenderer(
            size: CGSize(width: output, height: output)
        )
        let cropped = renderer.image { _ in
            image.draw(in: CGRect(
                x: -rect.minX * scale, y: -rect.minY * scale,
                width: pixelWidth * scale, height: pixelHeight * scale
            ))
        }
        return cropped.jpegData(compressionQuality: 0.85)
    }

    /// JPEG listo para subir, reducido a `maxPixelSize` de lado mayor
    /// y garantizado por debajo de `maxBytes`: si aun reducido pesa
    /// demasiado, baja calidad y tamaño por pasos hasta caber, igual
    /// que la web comprime en el cliente antes de subir. Sin esto, una
    /// foto de cámara viajaba casi entera y el servidor respondía 413
    /// (límite 5 MB avatar, 8 MB progreso). No era un despliegue de
    /// Vercel: era el tamaño de la subida.
    nonisolated static func jpegData(
        from data: Data, maxPixelSize: CGFloat, maxBytes: Int = 4_500_000
    ) -> Data? {
        var smallest: Data?
        for scale in [1.0, 0.75, 0.5, 0.35] {
            guard let image = downsampledImage(
                data: data, maxPixelSize: maxPixelSize * scale
            ) else { continue }
            for quality in [0.82, 0.70, 0.55, 0.40] {
                guard let jpeg = image.jpegData(compressionQuality: quality) else {
                    continue
                }
                if jpeg.count <= maxBytes { return jpeg }
                if smallest == nil || jpeg.count < (smallest?.count ?? .max) {
                    smallest = jpeg
                }
            }
        }
        return smallest
    }
}
