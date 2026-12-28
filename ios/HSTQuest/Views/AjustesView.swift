import SwiftUI

/// Ajustes con paridad web: cuenta con foto y Salir, nombre del héroe,
/// variante del ciclo, bloque de negativas con su explicación, días de
/// regeneración 9–14, apariencia Auto/Claro/Oscuro y ejercicios
/// editables debajo, con Guardar cambios.
struct AjustesView: View {
    @Environment(AppState.self) private var app

    struct ExerciseDraft: Identifiable {
        var id: String
        var name: String
        var group: String
        var sets: Int
        var rm15: String
        var rm10: String
        var rm5: String
    }

    @State private var loaded = false
    @State private var heroName = ""
    @State private var variant = "full"
    @State private var negatives = false
    @State private var decond = 12.0
    @State private var theme = "auto"
    @State private var drafts: [ExerciseDraft] = []
    @State private var saving = false
    private enum ResetConfirmation {
        case soft
        case hard
    }

    @State private var resetConfirmation: ResetConfirmation?

    var body: some View {
        NavigationStack {
            ZStack {
                AmbientBackground()
                ScrollView {
                    LazyVStack(alignment: .leading, spacing: 16) {
                        Eyebrow(text: "Ajustes")
                        Text("Tu ciclo")
                            .font(.system(size: 40, weight: .black)).foregroundStyle(Color.hstPrimary)
                        accountCard
                        if app.quest != nil {
                            cycleForm
                            exercisesSection
                            saveButton
                        }
                        PlusSettingsCard()
                        resetCard
                        healthCard
                        Text("HST Quest v1.2.0 · Tu progreso vive en el servidor, asociado a tu cuenta. App SwiftUI nativa con Liquid Glass del sistema.")
                            .font(.caption).foregroundStyle(Color.hstPrimary(0.55))
                            .frame(maxWidth: .infinity)
                            .multilineTextAlignment(.center)
                    }
                    .padding(20)
                    .padding(.bottom, 24)
                }
            }
            .navigationTitle("Ajustes")
            .task { loadDraft() }
        }
    }

    private func loadDraft() {
        guard !loaded, let quest = app.quest else { return }
        loaded = true
        heroName = quest.profile.name
        variant = quest.profile.variant
        negatives = quest.profile.negatives
        decond = Double(quest.profile.decond)
        // La apariencia efectiva: la preferencia local de este
        // iPhone manda sobre la copia de la cuenta.
        theme = app.effectiveTheme
        drafts = quest.exercises.map {
            ExerciseDraft(
                id: $0.id, name: $0.name, group: $0.group, sets: $0.sets,
                rm15: HSTLogic.fmt($0.rm15), rm10: HSTLogic.fmt($0.rm10),
                rm5: HSTLogic.fmt($0.rm5)
            )
        }
    }

    private var accountCard: some View {
        GlassCard {
            HStack(spacing: 14) {
                AvatarView(user: app.user, url: app.avatarURL, size: 56, showsPlusBadge: HSTLogic.isPlusMember(mode: app.freemiumMode))
                VStack(alignment: .leading, spacing: 3) {
                    Text(app.user?.name ?? "Sin sesión")
                        .font(.headline.weight(.bold)).foregroundStyle(Color.hstPrimary)
                    Text(accountDetail)
                        .font(.subheadline).foregroundStyle(Color.hstPrimary(0.7))
                }
                Spacer()
                Button {
                    Task { await app.logout() }
                } label: {
                    Text("Salir").font(.subheadline.weight(.bold))
                        .padding(.horizontal, 8).padding(.vertical, 4)
                }
                .buttonStyle(.glass)
            }
        }
    }

    private var accountDetail: String {
        guard let user = app.user else { return "Sin sesión" }
        if user.provider == "google" { return user.email ?? "Cuenta de Google" }
        return "Cuenta demo (sin Google)"
    }

    private var cycleForm: some View {
        GlassCard {
            VStack(alignment: .leading, spacing: 18) {
                VStack(alignment: .leading, spacing: 8) {
                    fieldLabel("Nombre del héroe")
                    TextField("Tu nombre de héroe", text: $heroName)
                        .font(.headline).foregroundStyle(Color.hstPrimary)
                        .padding(.horizontal, 16).padding(.vertical, 12)
                        .glassEffect(.regular, in: .rect(cornerRadius: 18))
                }
                VStack(alignment: .leading, spacing: 8) {
                    fieldLabel("Variante del ciclo")
                    Picker("Variante del ciclo", selection: $variant) {
                        Text("Completo 15/10/5").tag("full")
                        Text("Corto 10/5").tag("short")
                    }
                    .pickerStyle(.segmented)
                }
                VStack(alignment: .leading, spacing: 8) {
                    HStack {
                        fieldLabel("Bloque de negativas")
                        Spacer()
                        TagPill(text: negatives ? "Activado" : "Desactivado")
                        Toggle("", isOn: $negatives)
                            .labelsHidden()
                            .tint(.orange)
                    }
                    Text(negativesHelp)
                        .font(.subheadline).foregroundStyle(Color.hstPrimary(0.72))
                }
                VStack(alignment: .leading, spacing: 8) {
                    fieldLabel("Desacondicionamiento (días de regeneración)")
                    HStack(spacing: 14) {
                        Slider(value: $decond, in: 9...14, step: 1)
                            .tint(.orange)
                        Text("\(Int(decond))")
                            .font(.title3.weight(.black)).foregroundStyle(Color.hstPrimary)
                    }
                    Text("días, entre 9 y 14 sin entrenar")
                        .font(.caption).foregroundStyle(Color.hstPrimary(0.62))
                }
                VStack(alignment: .leading, spacing: 8) {
                    fieldLabel("Apariencia")
                    Picker("Apariencia", selection: $theme) {
                        Text("Auto").tag("auto")
                        Text("Claro").tag("light")
                        Text("Oscuro").tag("dark")
                    }
                    .pickerStyle(.segmented)
                    .onChange(of: theme) { _, newTheme in
                        // Al instante, sin esperar a Guardar cambios:
                        // Auto sigue el iPhone, Claro/Oscuro fuerzan.
                        app.previewTheme(newTheme)
                    }
                    Text("Auto sigue el modo claro u oscuro de tu iPhone.")
                        .font(.caption).foregroundStyle(Color.hstPrimary(0.62))
                }
            }
        }
    }

    private var negativesHelp: String {
        let weeks = variant == "full" ? "semanas 7–8" : "semanas 5–6"
        return negatives
            ? "Al final del ciclo añades las \(weeks) de 5 y negativas: excéntricas controladas tras el bloque de 5, antes de la regeneración."
            : "Sin bloque extra: el ciclo termina en el bloque de 5 y pasa a la regeneración. Actívalo para añadir las \(weeks) de excéntricas."
    }

    private func fieldLabel(_ text: String) -> some View {
        Text(text).font(.subheadline.weight(.bold)).foregroundStyle(Color.hstPrimary(0.85))
    }

    private var exercisesSection: some View {
        VStack(alignment: .leading, spacing: 10) {
            SectionHead(title: "Ejercicios", tag: "\(drafts.count)")
            VStack(spacing: 10) {
                ForEach($drafts) { $draft in
                    GlassCard {
                        VStack(alignment: .leading, spacing: 12) {
                            HStack {
                                TextField("Nombre del ejercicio", text: $draft.name)
                                    .font(.headline.weight(.bold)).foregroundStyle(Color.hstPrimary)
                                Button(role: .destructive) {
                                    drafts.removeAll { $0.id == draft.id }
                                } label: {
                                    Image(systemName: "trash")
                                }
                                .buttonStyle(.glass)
                                .accessibilityLabel("Quitar ejercicio")
                            }
                            Picker("Tren", selection: $draft.group) {
                                Text("Tren superior").tag("upper")
                                Text("Tren inferior").tag("lower")
                            }
                            .pickerStyle(.segmented)
                            HStack {
                                Text("Series").font(.subheadline)
                                    .foregroundStyle(Color.hstPrimary(0.72))
                                Spacer()
                                Picker("Series", selection: $draft.sets) {
                                    Text("1").tag(1)
                                    Text("2").tag(2)
                                    Text("3").tag(3)
                                }
                                .pickerStyle(.segmented)
                                .frame(width: 150)
                            }
                            HStack(spacing: 10) {
                                rmField(label: "15RM", text: $draft.rm15)
                                rmField(label: "10RM", text: $draft.rm10)
                                rmField(label: "5RM", text: $draft.rm5)
                            }
                        }
                    }
                }
            }
            let presets = ["Sentadilla", "Press banca", "Peso muerto", "Remo con barra",
                           "Press militar", "Dominadas", "Curl de bíceps",
                           "Prensa de piernas", "Fondos en paralelas", "Gemelos de pie"]
            ScrollView(.horizontal, showsIndicators: false) {
                HStack(spacing: 8) {
                    ForEach(presets.filter { preset in !drafts.contains { $0.name == preset } }, id: \.self) { preset in
                        Button {
                            drafts.append(ExerciseDraft(
                                id: UUID().uuidString, name: preset, group: "upper",
                                sets: 2, rm15: "", rm10: "", rm5: ""
                            ))
                        } label: {
                            Text("+ \(preset)").font(.subheadline.weight(.bold))
                                .padding(.horizontal, 6).padding(.vertical, 4)
                        }
                        .buttonStyle(.glass)
                    }
                    Button {
                        drafts.append(ExerciseDraft(
                            id: UUID().uuidString, name: "", group: "upper",
                            sets: 2, rm15: "", rm10: "", rm5: ""
                        ))
                    } label: {
                        Text("+ Ejercicio propio").font(.subheadline.weight(.bold))
                            .padding(.horizontal, 6).padding(.vertical, 4)
                    }
                    .buttonStyle(.glassProminent)
                    .tint(.orange)
                }
            }
            Text("Los máximos suben solos al empezar el ciclo siguiente: +2,5 kg tren superior, +5 kg tren inferior.")
                .font(.footnote).foregroundStyle(Color.hstPrimary(0.58))
        }
    }

    private func rmField(label: String, text: Binding<String>) -> some View {
        VStack(spacing: 4) {
            TextField("0", text: text)
                .keyboardType(.decimalPad)
                .multilineTextAlignment(.center)
                .font(.headline.weight(.black)).foregroundStyle(.orange)
                .padding(.vertical, 10)
                .glassEffect(.regular, in: .rect(cornerRadius: 16))
            Text("\(label) kg").font(.caption2.weight(.heavy)).tracking(1)
                .foregroundStyle(Color.hstPrimary(0.55))
        }
        .frame(maxWidth: .infinity)
    }

    private var saveButton: some View {
        Button {
            let exercises = drafts.compactMap { draft -> Exercise? in
                let name = draft.name.trimmingCharacters(in: .whitespaces)
                func kg(_ text: String) -> Double {
                    Double(text.replacingOccurrences(of: ",", with: ".")) ?? 0
                }
                guard !name.isEmpty, kg(draft.rm15) > 0, kg(draft.rm10) > 0, kg(draft.rm5) > 0
                else { return nil }
                return Exercise(
                    id: draft.id, name: name, group: draft.group, sets: draft.sets,
                    rm15: kg(draft.rm15), rm10: kg(draft.rm10), rm5: kg(draft.rm5)
                )
            }
            guard !exercises.isEmpty else {
                app.errorMessage = "Deja al menos un ejercicio con sus máximos 15RM, 10RM y 5RM."
                return
            }
            Task {
                saving = true
                await app.saveSettings(
                    name: heroName, variant: variant, negatives: negatives,
                    decond: Int(decond), theme: theme, exercises: exercises
                )
                saving = false
            }
        } label: {
            Label(saving ? "Guardando…" : "Guardar cambios", systemImage: "checkmark")
                .font(.headline.weight(.bold))
                .frame(maxWidth: .infinity).padding(.vertical, 6)
        }
        .buttonStyle(.glassProminent)
        .tint(.orange)
        .controlSize(.large)
        .disabled(saving)
    }

    private var resetCard: some View {
        GlassCard {
            VStack(alignment: .leading, spacing: 18) {
                Text("Reiniciar la aventura")
                    .font(.headline.weight(.bold)).foregroundStyle(Color.hstPrimary)
                softResetSection
                hardResetSection
            }
        }
        // Un solo diálogo para ambos reinicios: encadenar dos
        // confirmationDialog sobre la misma vista puede tapar uno.
        .confirmationDialog(
            resetConfirmationTitle,
            isPresented: Binding(
                get: { resetConfirmation != nil },
                set: { if !$0 { resetConfirmation = nil } }
            ),
            titleVisibility: .visible
        ) {
            if resetConfirmation == .hard {
                Button("Hard reset a día 0", role: .destructive) {
                    Task { await app.hardResetQuest() }
                }
            } else {
                Button("Soft reset al bloque 1", role: .destructive) {
                    Task { await app.softResetQuest() }
                }
            }
            Button("Cancelar", role: .cancel) { resetConfirmation = nil }
        }
    }

    private var resetConfirmationTitle: String {
        resetConfirmation == .hard
            ? "¿Hard reset a día 0? Se borra todo: ejercicios, máximos, configuración, sesiones, XP, medallas, peso e historial y fotos de progreso. Volverás a la configuración inicial. Tu cuenta y tu foto de perfil se conservan. No hay vuelta atrás."
            : "¿Soft reset al bloque 1? Se conservan tu héroe, la configuración, tus ejercicios y máximos, la apariencia y tu foto de perfil. Se borran sesiones, XP, nivel, medallas, racha, peso e historial y fotos de progreso. No hay vuelta atrás."
    }

    private var softResetSection: some View {
        VStack(alignment: .leading, spacing: 10) {
            Text("Soft reset · volver al bloque 1")
                .font(.subheadline.weight(.bold)).foregroundStyle(Color.hstPrimary)
            Text("Conserva tu héroe, la configuración del ciclo, tus ejercicios con sus series y máximos, la apariencia y tu foto de perfil. Borra sesiones y series marcadas, XP, nivel, medallas, racha, peso corporal e historial y las fotos de progreso. Empiezas el ciclo 1, sesión 1, prístino. No hay vuelta atrás.")
                .font(.subheadline).foregroundStyle(Color.hstPrimary(0.72))
            Button {
                resetConfirmation = .soft
            } label: {
                Text(app.isResetting ? "Reiniciando…" : "Soft reset al bloque 1")
                    .font(.headline.weight(.bold))
                    .frame(maxWidth: .infinity).padding(.vertical, 4)
            }
            .buttonStyle(.glass)
            .controlSize(.large)
            .disabled(app.isResetting)
        }
    }

    private var hardResetSection: some View {
        VStack(alignment: .leading, spacing: 10) {
            Text("Hard reset · día 0")
                .font(.subheadline.weight(.bold)).foregroundStyle(Color.hstPrimary)
            Text("Borra todo lo anterior y también tus ejercicios, máximos y la configuración del ciclo: vuelves a la configuración inicial, como el primer día. Tu cuenta y tu foto de perfil se conservan. No hay vuelta atrás.")
                .font(.subheadline).foregroundStyle(Color.hstPrimary(0.72))
            Button(role: .destructive) {
                resetConfirmation = .hard
            } label: {
                Text(app.isResetting ? "Reiniciando…" : "Hard reset a día 0")
                    .font(.headline.weight(.bold))
                    .frame(maxWidth: .infinity).padding(.vertical, 4)
            }
            .buttonStyle(.glass)
            .controlSize(.large)
            .disabled(app.isResetting)
        }
    }

    /// Apple Health: estado, conectar y desconectar. El permiso del
    /// sistema se pide solo al tocar Conectar; si se deniega, la app
    /// sigue con el registro manual. Nada de salud sale del iPhone.
    private var healthCard: some View {
        GlassCard {
            VStack(alignment: .leading, spacing: 12) {
                HStack(spacing: 14) {
                    ZStack {
                        Circle().fill(.pink.opacity(0.85))
                        Image(systemName: "heart.fill").foregroundStyle(.white)
                    }
                    .frame(width: 48, height: 48)
                    VStack(alignment: .leading, spacing: 3) {
                        Text("Apple Health").font(.headline.weight(.bold)).foregroundStyle(Color.hstPrimary)
                        Text(app.health.statusText)
                            .font(.subheadline).foregroundStyle(Color.hstPrimary(0.72))
                    }
                    Spacer()
                    TagPill(text: app.health.isConnected ? "Conectado" : "Sin conectar")
                }
                if app.health.isConnected, let kg = app.health.latestWeightKg {
                    Text("Último peso en Salud: \(HSTLogic.fmt(kg)) kg. Al completar una sesión se guarda el entrenamiento en Salud.")
                        .font(.subheadline).foregroundStyle(Color.hstPrimary(0.72))
                }
                if let success = app.health.lastSuccessMessage {
                    Label(success, systemImage: "checkmark.circle.fill")
                        .font(.subheadline.weight(.bold))
                        .foregroundStyle(.green)
                }
                Text("Solo peso corporal y entrenamiento, solo en tu iPhone: sin publicidad, sin minería de datos y sin enviar datos de salud a ningún servidor.")
                    .font(.footnote).foregroundStyle(Color.hstPrimary(0.58))
                if app.health.isAvailable {
                    if app.health.isConnected {
                        Button {
                            app.health.disconnect()
                        } label: {
                            Text("Desconectar Apple Health").font(.headline.weight(.bold))
                                .frame(maxWidth: .infinity).padding(.vertical, 4)
                        }
                        .buttonStyle(.glass)
                        .controlSize(.large)
                        Text("Desconectar detiene el uso en la app. Para revocar el permiso del sistema: Ajustes de iOS → Salud → HST Quest.")
                            .font(.footnote).foregroundStyle(Color.hstPrimary(0.58))
                    } else {
                        Button {
                            Task { await app.health.connect() }
                        } label: {
                            Label(
                                app.health.isRequesting ? "Conectando…" : "Conectar con Apple Health",
                                systemImage: "heart.fill"
                            )
                            .font(.headline.weight(.bold))
                            .frame(maxWidth: .infinity).padding(.vertical, 4)
                        }
                        .buttonStyle(.glassProminent)
                        .tint(.pink)
                        .controlSize(.large)
                        .disabled(app.health.isRequesting)
                    }
                }
            }
        }
    }
}
