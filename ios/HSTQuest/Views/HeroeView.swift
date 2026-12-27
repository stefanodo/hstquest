import SwiftUI

struct HeroeView: View {
    @Environment(AppState.self) private var app

    var body: some View {
        NavigationStack {
            ZStack {
                AmbientBackground()
                ScrollView {
                    VStack(alignment: .leading, spacing: 16) {
                        GlassCard {
                            VStack(alignment: .leading, spacing: 8) {
                                Eyebrow(text: "Héroe")
                                Text(app.user?.name ?? "Héroe")
                                    .font(.largeTitle.weight(.black)).foregroundStyle(.white)
                                Text("Nivel \(app.levelInfo.level) · \(app.quest?.xp ?? 0) XP")
                                    .foregroundStyle(.white.opacity(0.75))
                                ProgressView(
                                    value: Double(app.levelInfo.into),
                                    total: Double(max(app.levelInfo.need, 1))
                                ).tint(.orange)
                            }
                        }
                        if let last = app.quest?.weightLogs.last {
                            GlassCard {
                                VStack(alignment: .leading, spacing: 6) {
                                    Eyebrow(text: "Peso corporal")
                                    Text("\(last.kg, specifier: "%.1f") kg")
                                        .font(.title.weight(.black)).foregroundStyle(.white)
                                    Text("Se sincronizará con Apple Health en la fase nativa.")
                                        .font(.footnote).foregroundStyle(.white.opacity(0.65))
                                }
                            }
                        }
                        progressPhotos
                    }
                    .padding(20)
                }
            }
            .navigationTitle("Héroe")
            .toolbarColorScheme(.dark, for: .navigationBar)
        }
    }

    @ViewBuilder
    private var progressPhotos: some View {
        GlassCard {
            VStack(alignment: .leading, spacing: 12) {
                Eyebrow(text: "Archivo fotográfico de progreso")
                if app.photos.isEmpty {
                    Text("Tu archivo fotográfico empieza aquí. Al finalizar tu sesión podrás agregar la foto de fin de sesión y mantener un archivo fotográfico de progreso.")
                        .foregroundStyle(.white.opacity(0.8))
                } else {
                    ScrollView(.horizontal, showsIndicators: false) {
                        HStack(spacing: 12) {
                            ForEach(app.photos) { photo in
                                VStack(spacing: 6) {
                                    AsyncImage(url: app.assetURL(photo.url)) { image in
                                        image.resizable().scaledToFill()
                                    } placeholder: {
                                        Color.white.opacity(0.08)
                                    }
                                    .frame(width: 120, height: 160)
                                    .clipShape(.rect(cornerRadius: 18))
                                    Text("Sesión \(photo.session + 1)")
                                        .font(.caption.weight(.bold))
                                        .foregroundStyle(.white.opacity(0.75))
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}
