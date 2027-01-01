import Charts
import PhotosUI
import SwiftUI

/// Héroe: foto de perfil grande, nivel y XP, estadísticas, medallas,
/// archivo fotográfico con la primera foto fija y peso corporal con
/// curva, registro e historial, como en la web.
struct HeroeView: View {
    @ScaledMetric(relativeTo: .largeTitle) private var displaySize: CGFloat = 40
    @Environment(AppState.self) private var app
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var weightText = ""
    @State private var photoItem: PhotosPickerItem?
    @State private var cropImage: AvatarCropImage?
    @State private var uploadingPhoto = false
    @State private var chartAnimated = false
    @State private var viewerIndex: Int?
    @State private var selectedMedal: HSTLogic.Medal?

    var body: some View {
        NavigationStack {
            ZStack {
                AmbientBackground()
                ScrollView {
                    LazyVStack(alignment: .leading, spacing: 16) {
                        heroCard
                        levelCard
                        statsRow
                        medalsSection
                        progressPhotos
                        weightSection
                            .task {
                                await app.health.refreshLatestWeight()
                                if weightText.isEmpty, let kg = app.health.latestWeightKg {
                                    weightText = app.weightUnit.formatInput(kg: kg, locale: app.locale)
                                }
                            }
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .pageMargin()
                    .padding(.top, 20)
                    .padding(.bottom, 44)
                }
            }
            .sheet(item: $cropImage) { crop in
                AvatarCropView(image: crop.image)
            }
            .sheet(item: $selectedMedal) { medal in
                MedalDetailView(medal: medal)
            }
            .fullScreenCover(item: Binding(
                get: { viewerIndex.map { ViewerSelection(index: $0) } },
                set: { viewerIndex = $0?.index }
            )) { selection in
                photoViewer(start: selection.index)
            }
            .navigationTitle("Héroe")
        }
    }

    private var heroCard: some View {
        // La etiqueta de PhotosPicker es una clausura Sendable: no
        // puede referenciar `app.user`, aislado al actor principal.
        // Título y estado se calculan aquí y la clausura solo
        // captura valores simples.
        let hasOwnPhoto = app.user?.avatarUrl != nil
        let photoButtonTitle = hasOwnPhoto ? String(localized: "Cambiar foto", bundle: app.localizedBundle, locale: app.locale) : String(localized: "Añadir foto", bundle: app.localizedBundle, locale: app.locale)
        return GlassCard {
            VStack(alignment: .leading, spacing: 14) {
                HStack(spacing: 18) {
                    AvatarView(user: app.user, url: app.avatarURL, size: 104)
                    VStack(alignment: .leading, spacing: 6) {
                        Eyebrow(text: String(localized: "Héroe · Ciclo \(app.quest?.profile.cycle ?? 1)", bundle: app.localizedBundle, locale: app.locale))
                        Text(app.quest?.profile.name ?? app.user?.name ?? String(localized: "Héroe", bundle: app.localizedBundle, locale: app.locale))
                            .font(.title.weight(.black)).foregroundStyle(Color.hstPrimary)
                            .lineLimit(2).minimumScaleFactor(0.75)
                        Text("Nivel \(app.levelInfo.level) · \(app.quest?.xp ?? 0) XP · racha de \(app.streak) semana\(app.streak == 1 ? "" : "s")")
                            .font(.subheadline).foregroundStyle(Color.hstPrimary(0.75))
                        if app.user?.avatarUrl != nil {
                            TagPill(text: String(localized: "Foto propia", bundle: app.localizedBundle, locale: app.locale))
                        } else if app.user?.picture != nil {
                            TagPill(text: String(localized: "Foto de Google", bundle: app.localizedBundle, locale: app.locale))
                        }
                    }
                    Spacer()
                }
                GlassEffectContainer(spacing: 10) {
                    HStack(spacing: 10) {
                        PhotosPicker(selection: $photoItem, matching: .images) {
                            Label(photoButtonTitle, systemImage: "camera.fill")
                            .font(.subheadline.weight(.bold))
                            .padding(.horizontal, 6).padding(.vertical, 4)
                        }
                        .buttonStyle(.glassProminent)
                        .tint(.orange)
                        .disabled(uploadingPhoto)
                        if hasOwnPhoto {
                            Button {
                                Task {
                                    uploadingPhoto = true
                                    await app.deleteAvatar()
                                    uploadingPhoto = false
                                }
                            } label: {
                                Text("Quitar foto").font(.subheadline.weight(.bold))
                                    .padding(.horizontal, 6).padding(.vertical, 4)
                            }
                            .buttonStyle(.glass)
                            .disabled(uploadingPhoto)
                        }
                        Spacer()
                    }
                }
                Text(photoNote)
                    .font(.footnote).foregroundStyle(Color.hstPrimary(0.58))
            }
        }
        .onChange(of: app.weightUnit) { oldUnit, newUnit in
            // El texto ya tecleado estaba en la unidad anterior:
            // se repinta convertido, nunca se reinterpreta.
            if let kg = oldUnit.parseKg(weightText), kg > 0 {
                weightText = newUnit.formatInput(kg: kg, locale: app.locale)
            }
        }
        .onChange(of: photoItem) { _, item in
            guard let item else { return }
            Task {
                // Como en la web: elegir la foto abre el diálogo
                // «Encuadra tu foto» y solo se sube el recorte
                // cuadrado confirmado, nunca el original.
                if let data = try? await item.loadTransferable(type: Data.self),
                   let image = ImagePipeline.downsampledImage(data: data, maxPixelSize: 2048) {
                    cropImage = AvatarCropImage(image: image)
                } else {
                    app.errorMessage = String(localized: "No se pudo leer esa imagen. Prueba con otra.", bundle: app.localizedBundle, locale: app.locale)
                }
                photoItem = nil
            }
        }
    }

    private var photoNote: String {
        if app.user?.avatarUrl != nil {
            return app.user?.picture != nil
                ? String(localized: "Foto propia. Si la quitas, vuelves a tu foto de Google.", bundle: app.localizedBundle, locale: app.locale)
                : String(localized: "Foto propia, guardada optimizada y solo visible para ti.", bundle: app.localizedBundle, locale: app.locale)
        }
        return app.user?.picture != nil
            ? String(localized: "Foto de tu cuenta de Google. Sube una propia cuando quieras.", bundle: app.localizedBundle, locale: app.locale)
            : String(localized: "Sin foto todavía: sube una y se guarda optimizada, solo para ti.", bundle: app.localizedBundle, locale: app.locale)
    }

    private var levelCard: some View {
        GlassCard {
            VStack(alignment: .leading, spacing: 10) {
                HStack(alignment: .firstTextBaseline) {
                    Text("Nivel \(app.levelInfo.level)")
                        .font(.title2.weight(.black)).foregroundStyle(Color.hstPrimary)
                    Spacer()
                    Text("\(app.levelInfo.into) / \(app.levelInfo.need) XP")
                        .font(.subheadline.weight(.bold)).foregroundStyle(Color.hstPrimary(0.7))
                }
                GradientBar(
                    fraction: Double(app.levelInfo.into) / Double(max(app.levelInfo.need, 1))
                )
                Text("Te faltan \(max(app.levelInfo.need - app.levelInfo.into, 0)) XP para el nivel \(app.levelInfo.level + 1).")
                    .font(.footnote).foregroundStyle(Color.hstPrimary(0.62))
            }
        }
    }

    private var statsRow: some View {
        HStack(spacing: 12) {
            StatTile(value: "\(app.quest?.progress.completed.count ?? 0)", label: String(localized: "Sesiones", bundle: app.localizedBundle, locale: app.locale))
            StatTile(value: "\(app.streak)", label: String(localized: "Semanas racha", bundle: app.localizedBundle, locale: app.locale))
            StatTile(value: "\(app.quest?.profile.cycle ?? 1)", label: String(localized: "Ciclo", bundle: app.localizedBundle, locale: app.locale))
        }
    }

    /// Rejilla estilo Fitness: tres por fila, esmalte encendido en
    /// las ganadas y solo contorno en las que faltan. Tocar una
    /// ganada la abre en grande para girarla en 3D.
    private var medalsSection: some View {
        VStack(alignment: .leading, spacing: 10) {
            SectionHead(
                title: String(localized: "Medallas", bundle: app.localizedBundle, locale: app.locale),
                tag: "\(app.medals.filter { $0.got }.count) / \(app.medals.count)"
            )
            LazyVGrid(
                columns: Array(repeating: GridItem(.flexible(), spacing: 8), count: 3),
                spacing: 22
            ) {
                ForEach(app.medals) { medal in
                    if medal.got {
                        Button { selectedMedal = medal } label: {
                            medalCell(medal)
                        }
                        .buttonStyle(.plain)
                        .accessibilityLabel("\(medal.name), conseguida. Toca para girarla")
                    } else {
                        medalCell(medal)
                    }
                }
            }
        }
    }

    private func medalCell(_ medal: HSTLogic.Medal) -> some View {
        VStack(spacing: 3) {
            MedalBadgeView(medal: medal, size: 88)
            Text(medal.name)
                .font(.subheadline.weight(.bold))
                .foregroundStyle(medal.got ? Color.hstPrimary : Color.hstPrimary(0.45))
                .multilineTextAlignment(.center)
            Text(medal.desc)
                .font(.caption)
                .foregroundStyle(Color.hstPrimary(medal.got ? 0.68 : 0.42))
                .multilineTextAlignment(.center)
        }
        .frame(maxWidth: .infinity)
    }

    @ViewBuilder
    private var progressPhotos: some View {
        VStack(alignment: .leading, spacing: 10) {
            SectionHead(
                title: String(localized: "Archivo fotográfico", bundle: app.localizedBundle, locale: app.locale),
                tag: app.photos.isEmpty
                    ? nil
                    : (app.photos.count == 1
                        ? String(localized: "\(app.photos.count) foto", bundle: app.localizedBundle, locale: app.locale)
                        : String(localized: "\(app.photos.count) fotos", bundle: app.localizedBundle, locale: app.locale))
            )
            GlassCard {
                if app.sortedPhotos.isEmpty {
                    HStack(spacing: 16) {
                        ZStack {
                            RoundedRectangle(cornerRadius: 18)
                                .strokeBorder(Color.hstPrimary(0.30), style: StrokeStyle(lineWidth: 1.5, dash: [7, 6]))
                            Image(systemName: "camera")
                                .font(.title2).foregroundStyle(Color.hstAccent)
                        }
                        .frame(width: 96, height: 128)
                        Text("Tu archivo fotográfico empieza aquí. Al finalizar tu sesión podrás agregar la foto de fin de sesión y mantener un archivo fotográfico de progreso.")
                            .foregroundStyle(Color.hstPrimary(0.8))
                    }
                } else {
                    // Todas las fotos: la primera fija al inicio y las
                    // demás en su carril de scroll junto a ella, para
                    // comparar siempre contra la primera, como en la
                    // web. El carril lleva ancho explícito: sin él, el
                    // ScrollView horizontal dentro del HStack tomaba
                    // el ancho de su contenido, desbordaba la tarjeta
                    // y solo se veían la primera y la última.
                    VStack(alignment: .leading, spacing: 8) {
                        HStack(alignment: .top, spacing: 12) {
                            Button { viewerIndex = 0 } label: {
                                photoTile(
                                    photo: app.sortedPhotos[0],
                                    caption: String(localized: "Primera · Sesión \(app.sortedPhotos[0].session + 1)", bundle: app.localizedBundle, locale: app.locale)
                                )
                            }
                            .buttonStyle(.plain)
                            .frame(width: 120)
                            if app.sortedPhotos.count > 1 {
                                ScrollView(.horizontal, showsIndicators: false) {
                                    LazyHStack(alignment: .top, spacing: 12) {
                                        ForEach(
                                            Array(app.sortedPhotos.dropFirst().enumerated()),
                                            id: \.element.id
                                        ) { offset, photo in
                                            Button { viewerIndex = offset + 1 } label: {
                                                photoTile(
                                                    photo: photo,
                                                    caption: String(localized: "Ciclo \(photo.cycle) · Sesión \(photo.session + 1)", bundle: app.localizedBundle, locale: app.locale)
                                                )
                                            }
                                            .buttonStyle(.plain)
                                        }
                                    }
                                }
                                .frame(maxWidth: .infinity, alignment: .leading)
                                .clipped()
                            }
                        }
                        .frame(maxWidth: .infinity, alignment: .leading)
                        if app.sortedPhotos.count > 2 {
                            Text("Desliza para ver las \(app.sortedPhotos.count) fotos; la primera queda fija para comparar.")
                                .font(.caption)
                                .foregroundStyle(Color.hstPrimary(0.62))
                        }
                    }
                }
            }
        }
    }

    private func photoTile(photo: ProgressPhoto, caption: String) -> some View {
        VStack(spacing: 6) {
            CachedRemoteImage(url: app.assetURL(photo.url), maxPixelSize: 480) {
                ZStack {
                    Color.hstPrimary(0.08)
                    Image(systemName: "photo").foregroundStyle(Color.hstPrimary(0.5))
                }
            }
            .frame(width: 120, height: 160)
            .clipShape(.rect(cornerRadius: 18))
            Text(caption)
                .font(.caption.weight(.bold))
                .foregroundStyle(Color.hstPrimary(0.75))
                .frame(width: 120)
                .multilineTextAlignment(.center)
        }
    }

    private var weightSection: some View {
        VStack(alignment: .leading, spacing: 10) {
            SectionHead(title: String(localized: "Peso corporal", bundle: app.localizedBundle, locale: app.locale), tag: app.health.isConnected ? "Apple Health" : String(localized: "Manual", bundle: app.localizedBundle, locale: app.locale))
            GlassCard {
                VStack(alignment: .leading, spacing: 14) {
                    if let last = app.quest?.weightLogs.last {
                        HStack(alignment: .firstTextBaseline, spacing: 4) {
                            Text(app.weightUnit.format(kg: last.kg, locale: app.locale))
                                .font(.system(size: displaySize, weight: .black)).foregroundStyle(Color.hstPrimary)
                            Text(app.weightUnit.symbol).font(.headline.weight(.bold)).foregroundStyle(Color.hstAccent)
                            Spacer()
                            if let logs = app.quest?.weightLogs, logs.count > 1, let first = logs.first {
                                let delta = last.kg - first.kg
                                let sign = delta >= 0 ? "+" : ""
                                TagPill(text: String(localized: "\(sign)\(app.weightUnit.format(kg: delta, locale: app.locale)) \(app.weightUnit.symbol) en el ciclo", bundle: app.localizedBundle, locale: app.locale))
                            }
                        }
                    }
                    weightChart
                    HStack(spacing: 12) {
                        TextField(app.weightUnit.formatInput(kg: 78.5, locale: app.locale), text: $weightText)
                            .keyboardType(.decimalPad)
                            .font(.headline)
                            .foregroundStyle(Color.hstPrimary)
                            .padding(.horizontal, 16).padding(.vertical, 12)
                            .glassEffect(.regular, in: .rect(cornerRadius: 18))
                        Button {
                            let value = app.weightUnit.parseKg(weightText)
                            guard let value, value > 0 else {
                                app.errorMessage = String(localized: "Escribe tu peso en \(app.weightUnit.symbol), por ejemplo \(app.weightUnit.formatInput(kg: 78.5, locale: app.locale)).", bundle: app.localizedBundle, locale: app.locale)
                                return
                            }
                            weightText = ""
                            Task { await app.addWeight(kg: value) }
                        } label: {
                            Text("Registrar").font(.headline.weight(.bold))
                                .padding(.horizontal, 8).padding(.vertical, 4)
                        }
                        .buttonStyle(.glassProminent)
                        .tint(.orange)
                        .controlSize(.large)
                    }
                    if let logs = app.quest?.weightLogs, !logs.isEmpty {
                        VStack(spacing: 0) {
                            ForEach(Array(logs.reversed().prefix(8).enumerated()), id: \.offset) { _, log in
                                HStack {
                                    Text("\(app.weightUnit.format(kg: log.kg, locale: app.locale)) \(app.weightUnit.symbol)")
                                        .font(.subheadline.weight(.bold)).foregroundStyle(Color.hstPrimary)
                                    Spacer()
                                    Text(dateLabel(log.date))
                                        .font(.subheadline).foregroundStyle(Color.hstPrimary(0.62))
                                }
                                .padding(.vertical, 8)
                                Divider().overlay(Color.hstPrimary(0.12))
                            }
                        }
                    }
                    if let logs = app.quest?.weightLogs, !logs.isEmpty {
                        ShareLink(item: csvText(logs)) {
                            Label("Exportar historial CSV", systemImage: "square.and.arrow.up")
                                .font(.subheadline.weight(.bold))
                                .frame(maxWidth: .infinity).padding(.vertical, 4)
                        }
                        .buttonStyle(.glass)
                        .controlSize(.large)
                    }
                    if let success = app.health.lastSuccessMessage {
                        Label(success, systemImage: "checkmark.circle.fill")
                            .font(.footnote.weight(.bold))
                            .foregroundStyle(.green)
                    }
                    if app.health.isConnected, let kg = app.health.latestWeightKg {
                        Text("Último peso en Apple Health: \(app.weightUnit.format(kg: kg, locale: app.locale)) \(app.weightUnit.symbol), precargado en el campo. Al registrar, también se guarda en Salud.")
                            .font(.footnote).foregroundStyle(Color.hstPrimary(0.58))
                    } else if app.health.isAvailable {
                        Text("Conecta Apple Health en Ajustes para precargar tu peso y guardar peso y entrenamientos en Salud.")
                            .font(.footnote).foregroundStyle(Color.hstPrimary(0.58))
                    }
                }
            }
        }
    }

    /// Curva de peso con Swift Charts (línea y área del sistema),
    /// animada al aparecer, en vez de barras dibujadas a mano.
    @ViewBuilder
    private var weightChart: some View {
        let logs = Array((app.quest?.weightLogs ?? []).suffix(14))
        if logs.count < 2 {
            Text("Registra tu peso y aquí verás la curva.")
                .font(.subheadline).foregroundStyle(Color.hstPrimary(0.7))
                .frame(maxWidth: .infinity).padding(.vertical, 22)
        } else {
            let values = logs.map { app.weightUnit.displayValue(kg: $0.kg) }
            let minValue = (values.min() ?? 0) - 0.5
            let maxValue = (values.max() ?? 1) + 0.5
            Chart {
                ForEach(Array(logs.enumerated()), id: \.offset) { index, log in
                    AreaMark(
                        x: .value("Registro", index),
                        yStart: .value("Base", minValue),
                        yEnd: .value("Peso", chartAnimated ? app.weightUnit.displayValue(kg: log.kg) : minValue)
                    )
                    .foregroundStyle(LinearGradient(
                        colors: [.teal.opacity(0.45), .blue.opacity(0.05)],
                        startPoint: .top, endPoint: .bottom
                    ))
                    .interpolationMethod(.catmullRom)
                    LineMark(
                        x: .value("Registro", index),
                        y: .value("Peso", chartAnimated ? app.weightUnit.displayValue(kg: log.kg) : minValue)
                    )
                    .foregroundStyle(.teal)
                    .lineStyle(StrokeStyle(lineWidth: 3, lineCap: .round))
                    .interpolationMethod(.catmullRom)
                    PointMark(
                        x: .value("Registro", index),
                        y: .value("Peso", chartAnimated ? app.weightUnit.displayValue(kg: log.kg) : minValue)
                    )
                    .foregroundStyle(Color.hstPrimary)
                    .symbolSize(36)
                }
            }
            .chartYScale(domain: minValue...maxValue)
            .chartXAxis(.hidden)
            .chartYAxis(.hidden)
            .frame(height: 96)
            .onAppear {
                withAnimation(AppMotion.spring(response: 0.9, dampingFraction: 0.85, reduceMotion: reduceMotion)) { chartAnimated = true }
            }
            .accessibilityLabel("Curva de peso corporal")
        }
    }

    private struct ViewerSelection: Identifiable {
        var index: Int
        var id: Int { index }
    }

    private func photoViewer(start: Int) -> some View {
        PhotoViewerView(start: start)
    }

    private func csvText(_ logs: [WeightLog]) -> String {
        String(localized: "fecha,peso_kg", bundle: app.localizedBundle, locale: app.locale) + "\n"
            + logs.map { "\(String($0.date.prefix(10))),\($0.kg)" }
                .joined(separator: "\n")
    }

    private func dateLabel(_ iso: String) -> String {
        HSTLogic.formatCalendarDate(iso, locale: app.locale, style: .dayMonthYear)
    }
}

/// Visor de fotos de progreso a pantalla completa, con anterior,
/// siguiente, contador y borrado, como en la web.
struct PhotoViewerView: View {
    @Environment(AppState.self) private var app
    @Environment(\.dismiss) private var dismiss
    @State private var index: Int

    init(start: Int) { _index = State(initialValue: start) }

    var body: some View {
        ZStack {
            AmbientBackground()
            if app.sortedPhotos.indices.contains(index) {
                let photo = app.sortedPhotos[index]
                VStack(spacing: 16) {
                    HStack {
                        Text("\(index + 1) / \(app.sortedPhotos.count)")
                            .font(.headline.weight(.bold)).foregroundStyle(Color.hstPrimary)
                        Spacer()
                        Button {
                            dismiss()
                        } label: {
                            Image(systemName: "xmark").font(.headline.weight(.bold))
                                .frame(width: 44, height: 44) // área táctil HIG
                        }
                        .buttonStyle(.glass)
                        .accessibilityLabel("Cerrar visor")
                    }
                    CachedRemoteImage(
                        url: app.assetURL(photo.url), maxPixelSize: 1600,
                        contentMode: .fit
                    ) {
                        ZStack {
                            Color.hstPrimary(0.08)
                            Image(systemName: "photo").foregroundStyle(Color.hstPrimary(0.5))
                        }
                    }
                    .clipShape(.rect(cornerRadius: 24))
                    Text("Ciclo \(photo.cycle) · Bloque \(photo.block + 1) · Sesión \(photo.session + 1)")
                        .font(.headline.weight(.bold)).foregroundStyle(Color.hstPrimary)
                    GlassEffectContainer(spacing: 12) {
                        HStack(spacing: 12) {
                            Button {
                                index = max(0, index - 1)
                            } label: {
                                Label("Anterior", systemImage: "chevron.left")
                                    .font(.subheadline.weight(.bold))
                                    .padding(.horizontal, 6).padding(.vertical, 4)
                            }
                            .buttonStyle(.glass)
                            .disabled(index == 0)
                            Button(role: .destructive) {
                                Task {
                                    await app.deleteProgressPhoto(id: photo.id)
                                    if app.sortedPhotos.isEmpty {
                                        dismiss()
                                    } else {
                                        index = min(index, app.sortedPhotos.count - 1)
                                    }
                                }
                            } label: {
                                Label("Borrar", systemImage: "trash")
                                    .font(.subheadline.weight(.bold))
                                    .padding(.horizontal, 6).padding(.vertical, 4)
                            }
                            .buttonStyle(.glass)
                            Button {
                                index = min(app.sortedPhotos.count - 1, index + 1)
                            } label: {
                                Label("Siguiente", systemImage: "chevron.right")
                                    .font(.subheadline.weight(.bold))
                                    .padding(.horizontal, 6).padding(.vertical, 4)
                            }
                            .buttonStyle(.glass)
                            .disabled(index >= app.sortedPhotos.count - 1)
                        }
                    }
                }
                .pageMargin()
                .padding(.vertical, 20)
            }
        }
    }
}
