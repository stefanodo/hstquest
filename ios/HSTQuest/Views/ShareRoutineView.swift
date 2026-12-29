import SwiftUI
import CoreImage.CIFilterBuiltins

/// Compartir rutina con QR bonito además del enlace (Misión y
/// Ajustes): QR nativo CoreImage en tarjeta naranja HST Quest.
struct ShareRoutineView: View {
    @Environment(AppState.self) private var app
    @State private var shareURL: URL?

    var body: some View {
        GlassCard {
            VStack(spacing: 12) {
                Text("Compartir mi rutina")
                    .font(.headline.weight(.bold))
                    .foregroundStyle(Color.hstPrimary)
                if let shareURL {
                    if let qr = Self.qrImage(for: shareURL) {
                        Image(uiImage: qr)
                            .interpolation(.none)
                            .resizable()
                            .scaledToFit()
                            .frame(width: 220, height: 220)
                            .padding(14)
                            .background(
                                LinearGradient(
                                    colors: [Color(red: 1, green: 0.69, blue: 0.13), .orange],
                                    startPoint: .topLeading, endPoint: .bottomTrailing
                                ),
                                in: .rect(cornerRadius: 24)
                            )
                            .shadow(color: .orange.opacity(0.35), radius: 20, y: 10)
                        Text("Escanea el QR para cargar mi rutina")
                            .font(.footnote)
                            .foregroundStyle(Color.hstPrimary(0.65))
                    }
                    ShareLink(item: shareURL) {
                        Label("Compartir enlace", systemImage: "square.and.arrow.up")
                            .frame(maxWidth: .infinity)
                    }
                    .buttonStyle(.glass)
                    .controlSize(.large)
                } else {
                    Button {
                        Task { shareURL = await app.routineShareURL() }
                    } label: {
                        Label("Compartir mi rutina", systemImage: "qrcode")
                            .frame(maxWidth: .infinity)
                    }
                    .buttonStyle(.glass)
                    .controlSize(.large)
                }
            }
            .frame(maxWidth: .infinity)
        }
    }

    static func qrImage(for url: URL) -> UIImage? {
        let filter = CIFilter.qrCodeGenerator()
        filter.message = Data(url.absoluteString.utf8)
        filter.correctionLevel = "M"
        guard let output = filter.outputImage else { return nil }
        let scaled = output.transformed(by: CGAffineTransform(scaleX: 12, y: 12))
        guard let cg = CIContext().createCGImage(scaled, from: scaled.extent) else { return nil }
        return UIImage(cgImage: cg)
    }
}
