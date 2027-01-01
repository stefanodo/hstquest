import SwiftUI

/// Ajustes con paridad web: cuenta con foto y Salir, nombre del héroe,
/// variante del ciclo, bloque de negativas con su explicación, días de
/// regeneración 9–14, apariencia Auto/Claro/Oscuro y ejercicios
/// editables debajo, con Guardar cambios.
struct AjustesView: View {
    @ScaledMetric(relativeTo: .largeTitle) private var displaySize: CGFloat = 40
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
    @State private var boostPercent = 0
    @State private var theme = "auto"
    @State private var drafts: [ExerciseDraft] = []
    @State private var saving = false
    private enum ResetConfirmation {
        case soft
        case hard
    }

    @State private var resetConfirmation: ResetConfirmation?
    @State private var confirmingDeleteAccount = false
    @State private var deleteWord = ""
    @State private var deletingAccount = false

    var body: some View {
        NavigationStack {
            ZStack {
                AmbientBackground()
                ScrollView {
                    LazyVStack(alignment: .leading, spacing: 16) {
                        Text("Tu ciclo")
                            .font(.system(size: displaySize, weight: .black)).foregroundStyle(Color.hstPrimary)
                        accountCard
                        languageCard
                        weightUnitCard
                        if app.quest != nil {
                            cycleForm
                            exercisesSection
                            ShareRoutineView()
                            saveButton
                        }
                        resetCard
                        healthCard
                        Text("HST Quest v\(appVersion) · Tu progreso vive en el servidor, asociado a tu cuenta. App SwiftUI nativa con Liquid Glass del sistema.")
                            .font(.caption).foregroundStyle(Color.hstPrimary(0.55))
                            .frame(maxWidth: .infinity)
                            .multilineTextAlignment(.center)
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .pageMargin()
                    .pageEntrance()
                    .padding(.top, 20)
                    .padding(.bottom, 44)
                }
            }
            .navigationTitle("Ajustes")
            .task { loadDraft() }
            // Diálogo de borrado en la raíz de la vista: lo abre
            // la sección de reinicios (abajo, sin fila agresiva en
            // la tarjeta de cuenta) y presenta aunque el
            // LazyVStack aún no haya creado esa tarjeta al final.
            .alert(
                "Eliminar mi cuenta y mis datos",
                isPresented: $confirmingDeleteAccount
            ) {
                TextField("BORRAR CUENTA", text: $deleteWord)
                    .textInputAutocapitalization(.characters)
                    .autocorrectionDisabled()
                Button(role: .destructive) {
                    deletingAccount = true
                    Task {
                        await app.deleteAccount()
                        deletingAccount = false
                        deleteWord = ""
                    }
                } label: {
                    Text(deletingAccount ? "Eliminando…" : "Sí, eliminar todo")
                }
                .disabled(
                    deletingAccount
                        || deleteWord.trimmingCharacters(in: .whitespaces)
                            != String(localized: "BORRAR CUENTA", bundle: app.localizedBundle, locale: app.locale)
                )
                Button("Cancelar", role: .cancel) { deleteWord = "" }
            } message: {
                Text("Tu cuenta se eliminará, junto con todos tus datos de nuestra base de datos. Esta acción no se puede deshacer. Para proceder, escribe BORRAR CUENTA.")
            }
        }
    }

    /// Versión de marketing del bundle (MARKETING_VERSION del
    /// proyecto, la misma que package.json en la web): el pie la
    /// lee de ahí y nunca lleva un número escrito a mano.
    private var appVersion: String {
        Bundle.main.infoDictionary?["CFBundleShortVersionString"] as? String ?? ""
    }

    /// Idioma de la app: Automático sigue al iPhone; Español y
    /// English fuerzan el suyo al instante, sin reiniciar. Los
    /// nombres de idioma van en su propio idioma, como en iOS.
    private var languageCard: some View {
        GlassCard {
            VStack(alignment: .leading, spacing: 12) {
                fieldLabel(String(
                    localized: "Idioma", bundle: app.localizedBundle, locale: app.locale
                ))
                languageRow(
                    value: "auto",
                    title: String(
                        localized: "Automático",
                        bundle: app.localizedBundle, locale: app.locale
                    )
                )
                languageRow(value: "es", title: "Español")
                languageRow(value: "en", title: "English")
                Text("Automático sigue el idioma de tu iPhone.")
                    .font(.caption).foregroundStyle(Color.hstPrimary(0.62))
            }
        }
    }

    /// Switch kg/libras: kg por defecto, independiente del idioma.
    /// Al cambiar, los borradores RM se repintan en la nueva unidad
    /// desde su valor actual, sin perder ediciones sin guardar.
    private var weightUnitCard: some View {
        // @Bindable (patrón Apple para Observation): el Picker enlaza
        // directo con la propiedad observable. Un Binding(get:set:)
        // a mano no compila: sus clausuras no están aisladas al
        // actor principal y no pueden leer `app.weightUnit`.
        @Bindable var app = app
        return GlassCard {
            VStack(alignment: .leading, spacing: 12) {
                fieldLabel(String(
                    localized: "Unidad de peso", bundle: app.localizedBundle, locale: app.locale
                ))
                Picker("Unidad de peso", selection: $app.weightUnit) {
                    Text("kg").tag(WeightUnit.kg)
                    Text("lb").tag(WeightUnit.lb)
                }
                .pickerStyle(.segmented)
                .onChange(of: app.weightUnit) { oldUnit, newUnit in
                    if oldUnit != newUnit {
                        // Locale capturado antes de la clausura de
                        // map: no está aislada al actor principal y
                        // no puede leer `app.locale`.
                        let locale = app.locale
                        drafts = drafts.map { draft in
                            var next = draft
                            next.rm15 = convertDraft(draft.rm15, from: oldUnit, to: newUnit, locale: locale)
                            next.rm10 = convertDraft(draft.rm10, from: oldUnit, to: newUnit, locale: locale)
                            next.rm5 = convertDraft(draft.rm5, from: oldUnit, to: newUnit, locale: locale)
                            return next
                        }
                    }
                    app.setWeightUnit(newUnit)
                }
            }
        }
    }

    private func convertDraft(_ text: String, from old: WeightUnit, to new: WeightUnit, locale: Locale) -> String {
        guard let kg = old.parseKg(text), kg > 0 else { return text }
        return new.formatInput(kg: kg, locale: locale)
    }

    private func languageRow(value: String, title: String) -> some View {
        Button {
            app.setLanguage(value)
        } label: {
            HStack {
                Text(title)
                    .font(.headline).foregroundStyle(Color.hstPrimary)
                Spacer()
                if app.language == value {
                    Image(systemName: "checkmark")
                        .font(.headline.weight(.bold))
                        .foregroundStyle(Color.hstAccent)
                }
            }
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityAddTraits(app.language == value ? .isSelected : [])
    }

    private func loadDraft() {
        guard !loaded, let quest = app.quest else { return }
        loaded = true
        heroName = quest.profile.name
        variant = quest.profile.variant
        negatives = quest.profile.negatives
        decond = Double(quest.profile.decond)
        boostPercent = quest.profile.boostPercent ?? 0
        // La apariencia efectiva: la preferencia local de este
        // iPhone manda sobre la copia de la cuenta.
        theme = app.effectiveTheme
        // Unidad y locale capturados antes de la clausura de map:
        // no está aislada al actor principal y no puede leer
        // propiedades de AppState.
        let unit = app.weightUnit
        let locale = app.locale
        drafts = orderedExercises(quest.exercises).map {
            ExerciseDraft(
                id: $0.id, name: $0.name, group: $0.group, sets: $0.sets,
                rm15: unit.formatInput(kg: $0.rm15, locale: locale),
                rm10: unit.formatInput(kg: $0.rm10, locale: locale),
                rm5: unit.formatInput(kg: $0.rm5, locale: locale)
            )
        }
    }

    private var accountCard: some View {
        GlassCard {
            VStack(alignment: .leading, spacing: 14) {
            HStack(spacing: 14) {
                AvatarView(user: app.user, url: app.avatarURL, size: 56)
                VStack(alignment: .leading, spacing: 3) {
                    Text(app.user?.name ?? String(localized: "Sin sesión", bundle: app.localizedBundle, locale: app.locale))
                        .font(.headline.weight(.bold)).foregroundStyle(Color.hstPrimary)
                    // Email con fuente fija menor (.caption, sin
                    // autoescalado): entra en una línea junto a
                    // Salir y solo parte en dos si es aún más largo.
                    Text(accountDetail)
                        .font(.caption).foregroundStyle(Color.hstPrimary(0.7))
                        .lineLimit(2)
                        .multilineTextAlignment(.leading)
                }
                Spacer()
                Button {
                    Task { await app.logout() }
                } label: {
                    Text("Salir").font(.subheadline.weight(.bold)).foregroundStyle(Color.hstAccent)
                        .padding(.horizontal, 8).padding(.vertical, 4)
                }
                .buttonStyle(.glass)
            }
            }
        }
    }

    private var accountDetail: String {
        guard let user = app.user else { return String(localized: "Sin sesión", bundle: app.localizedBundle, locale: app.locale) }
        if user.provider == "google" {
            return user.email ?? String(localized: "Cuenta de Google", bundle: app.localizedBundle, locale: app.locale)
        }
        return String(localized: "Cuenta demo (sin Google)", bundle: app.localizedBundle, locale: app.locale)
    }

    private var cycleForm: some View {
        GlassCard {
            VStack(alignment: .leading, spacing: 18) {
                VStack(alignment: .leading, spacing: 8) {
                    fieldLabel(String(localized: "Nombre del héroe", bundle: app.localizedBundle, locale: app.locale))
                    TextField("Tu nombre de héroe", text: $heroName)
                        .font(.headline).foregroundStyle(Color.hstPrimary)
                        .padding(.horizontal, 16).padding(.vertical, 12)
                        .glassEffect(.regular, in: .rect(cornerRadius: 18))
                }
                VStack(alignment: .leading, spacing: 8) {
                    fieldLabel(String(localized: "Variante del ciclo", bundle: app.localizedBundle, locale: app.locale))
                    Picker("Variante del ciclo", selection: $variant) {
                        Text("Completo 15/10/5").tag("full")
                        Text("Corto 10/5").tag("short")
                    }
                    .pickerStyle(.segmented)
                }
                VStack(alignment: .leading, spacing: 8) {
                    fieldLabel(String(localized: "Modo", bundle: app.localizedBundle, locale: app.locale))
                    Picker("Modo", selection: $boostPercent) {
                        Text("Boost +10%").tag(10)
                        Text("Boost +20%").tag(20)
                        Text("Pro").tag(0)
                    }
                    .pickerStyle(.segmented)
                    Text("Boost Performance (por defecto): solo tu 15RM habitual, 10/5RM calculados. Pro, para expertos: meta al inicio con 15/10/5RM personalizables.")
                        .font(.subheadline).foregroundStyle(Color.hstPrimary(0.72))
                }
                VStack(alignment: .leading, spacing: 8) {
                    HStack {
                        fieldLabel(String(localized: "Bloque de negativas", bundle: app.localizedBundle, locale: app.locale))
                        Spacer()
                        TagPill(text: negatives ? String(localized: "Activado", bundle: app.localizedBundle, locale: app.locale) : String(localized: "Desactivado", bundle: app.localizedBundle, locale: app.locale))
                        Toggle("Bloque de negativas", isOn: $negatives)
                            .labelsHidden()
                            .tint(.orange)
                    }
                    Text(negativesHelp)
                        .font(.subheadline).foregroundStyle(Color.hstPrimary(0.72))
                }
                VStack(alignment: .leading, spacing: 8) {
                    fieldLabel(String(localized: "Desacondicionamiento (días de regeneración)", bundle: app.localizedBundle, locale: app.locale))
                    HStack(spacing: 14) {
                        Slider(value: $decond, in: 9...14, step: 1)
                            .tint(.orange)
                            .accessibilityLabel("Desacondicionamiento (días de regeneración)")
                        Text("\(Int(decond))")
                            .font(.title3.weight(.black)).foregroundStyle(Color.hstPrimary)
                    }
                    Text("días, entre 9 y 14 sin entrenar")
                        .font(.caption).foregroundStyle(Color.hstPrimary(0.62))
                }
                VStack(alignment: .leading, spacing: 8) {
                    fieldLabel(String(localized: "Apariencia", bundle: app.localizedBundle, locale: app.locale))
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
        let weeks = variant == "full"
            ? String(localized: "semanas 7–8", bundle: app.localizedBundle, locale: app.locale)
            : String(localized: "semanas 5–6", bundle: app.localizedBundle, locale: app.locale)
        return negatives
            ? String(localized: "Al final del ciclo añades las \(weeks) de 5 y negativas: excéntricas controladas tras el bloque de 5, antes de la regeneración.", bundle: app.localizedBundle, locale: app.locale)
            : String(localized: "Sin bloque extra: el ciclo termina en el bloque de 5 y pasa a la regeneración. Actívalo para añadir las \(weeks) de excéntricas.", bundle: app.localizedBundle, locale: app.locale)
    }

    private func fieldLabel(_ text: String) -> some View {
        Text(text).font(.subheadline.weight(.bold)).foregroundStyle(Color.hstPrimary(0.85))
    }

    private var exercisesSection: some View {
        VStack(alignment: .leading, spacing: 10) {
            SectionHead(title: String(localized: "Ejercicios", bundle: app.localizedBundle, locale: app.locale), tag: "\(drafts.count)")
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
                                    Image(systemName: "trash").frame(width: 44, height: 44) // área táctil HIG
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
                                if boostPercent == 0 {
                                    rmField(label: "10RM", text: $draft.rm10)
                                    rmField(label: "5RM", text: $draft.rm5)
                                } else {
                                    let inferred = HSTLogic.inferredBoostRms(rm15: app.weightUnit.parseKg(draft.rm15) ?? 0)
                                    rmField(label: "10RM · auto", text: .constant(inferred.rm10 > 0 ? app.weightUnit.formatInput(kg: inferred.rm10, locale: app.locale) : ""))
                                        .disabled(true)
                                    rmField(label: "5RM · auto", text: .constant(inferred.rm5 > 0 ? app.weightUnit.formatInput(kg: inferred.rm5, locale: app.locale) : ""))
                                        .disabled(true)
                                }
                            }
                        }
                    }
                }
            }
            // Presets en el idioma elegido: al tocar uno, su nombre
            // queda guardado como dato del usuario en ese idioma.
            let presets = [
                String(localized: "Sentadilla", bundle: app.localizedBundle, locale: app.locale),
                String(localized: "Press banca", bundle: app.localizedBundle, locale: app.locale),
                String(localized: "Peso muerto", bundle: app.localizedBundle, locale: app.locale),
                String(localized: "Remo con barra", bundle: app.localizedBundle, locale: app.locale),
                String(localized: "Press militar", bundle: app.localizedBundle, locale: app.locale),
                String(localized: "Dominadas", bundle: app.localizedBundle, locale: app.locale),
                String(localized: "Curl de bíceps", bundle: app.localizedBundle, locale: app.locale),
                String(localized: "Prensa de piernas", bundle: app.localizedBundle, locale: app.locale),
                String(localized: "Fondos en paralelas", bundle: app.localizedBundle, locale: app.locale),
                String(localized: "Gemelos de pie", bundle: app.localizedBundle, locale: app.locale),
            ]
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
            Text("Los máximos suben solos al empezar el ciclo siguiente: +\(app.weightUnit.format(kg: 2.5, locale: app.locale)) \(app.weightUnit.symbol) tren superior, +\(app.weightUnit.format(kg: 5, locale: app.locale)) \(app.weightUnit.symbol) tren inferior.")
                .font(.footnote).foregroundStyle(Color.hstPrimary(0.58))
        }
    }

    private func rmField(label: String, text: Binding<String>) -> some View {
        VStack(spacing: 4) {
            TextField("0", text: text)
                .keyboardType(.decimalPad)
                .multilineTextAlignment(.center)
                .font(.headline.weight(.black)).foregroundStyle(Color.hstAccent)
                .padding(.vertical, 10)
                .glassEffect(.regular, in: .rect(cornerRadius: 16))
            Text("\(label) \(app.weightUnit.symbol)").font(.caption2.weight(.heavy)).tracking(1)
                .foregroundStyle(Color.hstPrimary(0.55))
        }
        .frame(maxWidth: .infinity)
    }

    private var saveButton: some View {
        Button {
            // Unidad capturada antes de la clausura de compactMap:
            // no está aislada al actor principal y la función
            // anidada no puede leer `app.weightUnit`.
            let unit = app.weightUnit
            let exercises = drafts.compactMap { draft -> Exercise? in
                let name = draft.name.trimmingCharacters(in: .whitespaces)
                func kg(_ text: String) -> Double {
                    unit.parseKg(text) ?? 0
                }
                let boost = boostPercent == 10 || boostPercent == 20
                guard !name.isEmpty, kg(draft.rm15) > 0, boost || (kg(draft.rm10) > 0 && kg(draft.rm5) > 0)
                else { return nil }
                let inferred = HSTLogic.inferredBoostRms(rm15: kg(draft.rm15))
                return Exercise(
                    id: draft.id, name: name, group: draft.group, sets: draft.sets,
                    rm15: kg(draft.rm15),
                    rm10: boost ? inferred.rm10 : kg(draft.rm10),
                    rm5: boost ? inferred.rm5 : kg(draft.rm5)
                )
            }
            guard !exercises.isEmpty else {
                app.errorMessage = String(localized: "Deja al menos un ejercicio con sus máximos 15RM, 10RM y 5RM.", bundle: app.localizedBundle, locale: app.locale)
                return
            }
            Task {
                saving = true
                await app.saveSettings(
                    name: heroName, variant: variant, negatives: negatives,
                    decond: Int(decond), boostPercent: boostPercent, theme: theme, exercises: exercises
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
                deleteAccountSection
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
            ? String(localized: "¿Hard reset a día 0? Se borra todo: ejercicios, máximos, configuración, sesiones, XP, medallas, peso e historial y fotos de progreso. Volverás a la configuración inicial. Tu cuenta y tu foto de perfil se conservan. No hay vuelta atrás.", bundle: app.localizedBundle, locale: app.locale)
            : String(localized: "¿Soft reset al bloque 1? Se conservan tu héroe, la configuración, tus ejercicios y máximos, la apariencia y tu foto de perfil. Se borran sesiones, XP, nivel, medallas, racha, peso e historial y fotos de progreso. No hay vuelta atrás.", bundle: app.localizedBundle, locale: app.locale)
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

    /// Supresión de la cuenta y todos sus datos en el servidor,
    /// igual que en la web: botón en la sección de reinicios y
    /// diálogo con input: el usuario tiene que introducir
    /// BORRAR CUENTA en mayúsculas y se valida tal cual, sin
    /// normalizar, sin vuelta atrás.
    private var deleteAccountSection: some View {
        VStack(alignment: .leading, spacing: 10) {
            Text("Eliminar mi cuenta y mis datos")
                .font(.subheadline.weight(.bold)).foregroundStyle(Color.hstPrimary)
            Text("Borra del servidor tu cuenta y todo lo asociado: tu usuario, tu ciclo y progreso, tu foto del héroe y tus fotos de progreso. Cierra tu sesión y no hay vuelta atrás. Si vuelves a entrar con Google empezarás de cero, como una cuenta nueva.")
                .font(.subheadline).foregroundStyle(Color.hstPrimary(0.72))
            if app.config?.emailConfirmation == true {
                Text("Al terminar te enviaremos una confirmación por correo.")
                    .font(.subheadline).foregroundStyle(Color.hstPrimary(0.72))
            }
            Button(role: .destructive) {
                deleteWord = ""
                confirmingDeleteAccount = true
            } label: {
                Text("Eliminar mi cuenta y mis datos")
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
                    TagPill(text: app.health.isConnected ? String(localized: "Conectado", bundle: app.localizedBundle, locale: app.locale) : String(localized: "Sin conectar", bundle: app.localizedBundle, locale: app.locale))
                }
                if app.health.isConnected, let kg = app.health.latestWeightKg {
                    Text("Último peso en Salud: \(app.weightUnit.format(kg: kg, locale: app.locale)) \(app.weightUnit.symbol). Al completar una sesión se guarda el entrenamiento en Salud.")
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

            // Soporte oficial: correo del dominio, sin contacto personal.
            Link(destination: URL(string: "mailto:support@hstquest.com")!) {
                Label("Soporte: support@hstquest.com", systemImage: "envelope")
                    .font(.headline.weight(.bold))
                    .frame(maxWidth: .infinity).padding(.vertical, 4)
            }
            .buttonStyle(.glass)
            .controlSize(.large)
        }
    }
}
