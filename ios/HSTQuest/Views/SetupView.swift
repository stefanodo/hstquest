import SwiftUI

/// Configuración inicial cuando la cuenta aún no tiene quest, como la
/// web: héroe, variante, negativas, regeneración y ejercicios con sus
/// máximos, con ejemplo cargable.
struct SetupView: View {
    @ScaledMetric(relativeTo: .largeTitle) private var displaySize: CGFloat = 40
    @Environment(AppState.self) private var app

    struct Draft: Identifiable {
        var id = UUID().uuidString
        var name: String
        var group: String
        var sets: Int
        var rm15: String
        var rm10: String
        var rm5: String
    }

    @State private var heroName = ""
    @State private var variant = "full"
    @State private var negatives = false
    @State private var decond = 12.0
    @State private var boostPercent = 10
    @State private var drafts: [Draft] = [
        Draft(name: "", group: "lower", sets: 2, rm15: "", rm10: "", rm5: "")
    ]
    @State private var saving = false

    /// Ejemplo en el idioma y la unidad elegidos: los valores base
    /// son kg canónicos y se pintan convertidos; al cargarlo, los
    /// nombres quedan como datos del usuario.
    private var example: [Draft] {
        func draft(_ name: String, _ group: String, _ sets: Int, _ rm15: Double, _ rm10: Double, _ rm5: Double) -> Draft {
            Draft(
                name: name, group: group, sets: sets,
                rm15: app.weightUnit.formatInput(kg: rm15, locale: app.locale),
                rm10: app.weightUnit.formatInput(kg: rm10, locale: app.locale),
                rm5: app.weightUnit.formatInput(kg: rm5, locale: app.locale)
            )
        }
        return [
            draft(String(localized: "Sentadilla", bundle: app.localizedBundle, locale: app.locale), "lower", 2, 60, 75, 90),
            draft(String(localized: "Press banca", bundle: app.localizedBundle, locale: app.locale), "upper", 2, 40, 50, 62.5),
            draft(String(localized: "Remo con barra", bundle: app.localizedBundle, locale: app.locale), "upper", 2, 35, 45, 55),
            draft(String(localized: "Press militar", bundle: app.localizedBundle, locale: app.locale), "upper", 2, 25, 32.5, 40),
            draft(String(localized: "Peso muerto", bundle: app.localizedBundle, locale: app.locale), "lower", 1, 70, 90, 110),
            draft(String(localized: "Curl de bíceps", bundle: app.localizedBundle, locale: app.locale), "upper", 1, 15, 20, 25),
        ]
    }
    var body: some View {
        ZStack {
            AmbientBackground()
            ScrollView {
                LazyVStack(alignment: .leading, spacing: 16) {
                    Eyebrow(text: String(localized: "02 · Tu héroe y tu ciclo", bundle: app.localizedBundle, locale: app.locale))
                    Text("Prepara la aventura.")
                        .font(.system(size: displaySize, weight: .black)).foregroundStyle(Color.hstPrimary)
                    Text("Configura tus ejercicios con sus máximos 15RM, 10RM y 5RM. La app calcula los pesos de cada sesión.")
                        .foregroundStyle(Color.hstPrimary(0.78))
                    GlassCard {
                        VStack(alignment: .leading, spacing: 18) {
                            VStack(alignment: .leading, spacing: 8) {
                                label(String(localized: "Nombre del héroe", bundle: app.localizedBundle, locale: app.locale))
                                TextField("Tu nombre de héroe", text: $heroName)
                                    .font(.headline).foregroundStyle(Color.hstPrimary)
                                    .padding(.horizontal, 16).padding(.vertical, 12)
                                    .glassEffect(.regular, in: .rect(cornerRadius: 18))
                            }
                            VStack(alignment: .leading, spacing: 8) {
                                label(String(localized: "Variante del ciclo", bundle: app.localizedBundle, locale: app.locale))
                                Picker("Variante del ciclo", selection: $variant) {
                                    Text("Completo 15/10/5").tag("full")
                                    Text("Corto 10/5").tag("short")
                                }
                                .pickerStyle(.segmented)
                            }
                            VStack(alignment: .leading, spacing: 8) {
                                label(String(localized: "Modo", bundle: app.localizedBundle, locale: app.locale))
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
                                    label(String(localized: "Bloque de negativas", bundle: app.localizedBundle, locale: app.locale))
                                    Spacer()
                                    TagPill(text: negatives ? String(localized: "Activado", bundle: app.localizedBundle, locale: app.locale) : String(localized: "Desactivado", bundle: app.localizedBundle, locale: app.locale))
                                    Toggle("Bloque de negativas", isOn: $negatives).labelsHidden().tint(.orange)
                                }
                                Text(negatives
                                    ? "Al final del ciclo añades las semanas de 5 y negativas: excéntricas controladas tras el bloque de 5, antes de la regeneración."
                                    : "Sin bloque extra: el ciclo termina en el bloque de 5 y pasa a la regeneración.")
                                    .font(.subheadline).foregroundStyle(Color.hstPrimary(0.72))
                            }
                            VStack(alignment: .leading, spacing: 8) {
                                label(String(localized: "Desacondicionamiento (días de regeneración)", bundle: app.localizedBundle, locale: app.locale))
                                HStack(spacing: 14) {
                                    Slider(value: $decond, in: 9...14, step: 1).tint(.orange)
                                        .accessibilityLabel("Desacondicionamiento (días de regeneración)")
                                    Text("\(Int(decond))")
                                        .font(.title3.weight(.black)).foregroundStyle(Color.hstPrimary)
                                }
                                Text("días, entre 9 y 14 sin entrenar")
                                    .font(.caption).foregroundStyle(Color.hstPrimary(0.62))
                            }
                        }
                    }
                    weightUnitCard
                    SectionHead(title: String(localized: "Ejercicios", bundle: app.localizedBundle, locale: app.locale), tag: "\(drafts.count)")
                    ForEach($drafts) { $draft in
                        GlassCard {
                            VStack(alignment: .leading, spacing: 12) {
                                HStack {
                                    TextField("Ejercicio", text: $draft.name)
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
                                    Text("Tren Superior").tag("upper")
                                    Text("Tren Inferior").tag("lower")
                                }
                                .pickerStyle(.segmented)
                                Picker("Series", selection: $draft.sets) {
                                    Text("1 serie").tag(1)
                                    Text("2 series").tag(2)
                                    Text("3 series").tag(3)
                                }
                                .pickerStyle(.segmented)
                                HStack(spacing: 10) {
                                    rmField("15RM \(app.weightUnit.symbol)", $draft.rm15)
                                    if boostPercent == 0 {
                                        rmField("10RM \(app.weightUnit.symbol)", $draft.rm10)
                                        rmField("5RM \(app.weightUnit.symbol)", $draft.rm5)
                                    } else {
                                        let inferred = HSTLogic.inferredBoostRms(rm15: app.weightUnit.parseKg(draft.rm15) ?? 0)
                                        rmField("10RM \(app.weightUnit.symbol) · auto", .constant(inferred.rm10 > 0 ? app.weightUnit.formatInput(kg: inferred.rm10, locale: app.locale) : ""))
                                            .disabled(true)
                                        rmField("5RM \(app.weightUnit.symbol) · auto", .constant(inferred.rm5 > 0 ? app.weightUnit.formatInput(kg: inferred.rm5, locale: app.locale) : ""))
                                            .disabled(true)
                                    }
                                }
                            }
                        }
                    }
                    Button {
                        drafts.append(Draft(
                            name: "", group: "upper", sets: 2, rm15: "", rm10: "", rm5: ""
                        ))
                    } label: {
                        Label("Ejercicio propio", systemImage: "plus")
                            .font(.subheadline.weight(.bold))
                            .padding(.horizontal, 6).padding(.vertical, 4)
                    }
                    .buttonStyle(.glass)
                    Button {
                        start()
                    } label: {
                        Label(saving ? "Creando…" : "Empezar la aventura", systemImage: "bolt.fill")
                            .font(.headline.weight(.bold))
                            .frame(maxWidth: .infinity).padding(.vertical, 6)
                    }
                    .buttonStyle(.glassProminent)
                    .tint(.orange)
                    .controlSize(.large)
                    .disabled(saving)
                    Button {
                        drafts = example
                        if heroName.isEmpty { heroName = app.user?.name ?? String(localized: "Héroe", bundle: app.localizedBundle, locale: app.locale) }
                    } label: {
                        Text("Probar primero con el ejemplo")
                            .font(.headline.weight(.bold))
                            .frame(maxWidth: .infinity).padding(.vertical, 6)
                    }
                    .buttonStyle(.glass)
                    .controlSize(.large)
                    Text("Tu progreso se guarda en el servidor, en tu cuenta de Google.")
                        .font(.footnote).foregroundStyle(Color.hstPrimary(0.6))
                        .frame(maxWidth: .infinity)
                        .multilineTextAlignment(.center)
                }
                .pageMargin()
                .padding(.top, 20)
                .padding(.bottom, 44)
            }
        }
        .onAppear {
            if heroName.isEmpty { heroName = app.user?.name ?? "" }
            if drafts.count == 1, drafts[0].name.isEmpty {
                drafts[0].name = String(localized: "Sentadilla", bundle: app.localizedBundle, locale: app.locale)
            }
        }
    }

    /// Switch kg/libras con @Bindable (patrón Apple para
    /// Observation): un Binding(get:set:) a mano no compila, sus
    /// clausuras no están aisladas al actor principal y no pueden
    /// leer `app.weightUnit`.
    private var weightUnitCard: some View {
        @Bindable var app = app
        return GlassCard {
            VStack(alignment: .leading, spacing: 8) {
                label(String(localized: "Unidad de peso", bundle: app.localizedBundle, locale: app.locale))
                Picker("Unidad de peso", selection: $app.weightUnit) {
                    Text("kg").tag(WeightUnit.kg)
                    Text("lb").tag(WeightUnit.lb)
                }
                .pickerStyle(.segmented)
                .onChange(of: app.weightUnit) { oldUnit, newUnit in
                    if oldUnit != newUnit {
                        let locale = app.locale
                        drafts = drafts.map { draft in
                            var next = draft
                            for keyPath in [\Draft.rm15, \Draft.rm10, \Draft.rm5] {
                                if let kg = oldUnit.parseKg(draft[keyPath: keyPath]), kg > 0 {
                                    next[keyPath: keyPath] = newUnit.formatInput(kg: kg, locale: locale)
                                }
                            }
                            return next
                        }
                    }
                    app.setWeightUnit(newUnit)
                }
            }
        }
    }

    private func label(_ text: String) -> some View {
        Text(text).font(.subheadline.weight(.bold)).foregroundStyle(Color.hstPrimary(0.85))
    }

    private func rmField(_ label: String, _ text: Binding<String>) -> some View {
        VStack(spacing: 4) {
            TextField("0", text: text)
                .keyboardType(.decimalPad)
                .multilineTextAlignment(.center)
                .font(.headline.weight(.black)).foregroundStyle(Color.hstAccent)
                .padding(.vertical, 10)
                .glassEffect(.regular, in: .rect(cornerRadius: 16))
            Text(label).font(.caption2.weight(.heavy)).tracking(1)
                .foregroundStyle(Color.hstPrimary(0.55))
        }
        .frame(maxWidth: .infinity)
    }

    private func start() {
        // Unidad capturada antes de la clausura de compactMap:
        // no está aislada al actor principal.
        let unit = app.weightUnit
        func kg(_ text: String) -> Double {
            unit.parseKg(text) ?? 0
        }
        let exercises = drafts.compactMap { draft -> Exercise? in
            let name = draft.name.trimmingCharacters(in: .whitespaces)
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
            app.errorMessage = String(localized: "Añade al menos un ejercicio con sus máximos 15RM, 10RM y 5RM en \(app.weightUnit.symbol).", bundle: app.localizedBundle, locale: app.locale)
            return
        }
        Task {
            saving = true
            await app.createQuest(
                name: heroName, variant: variant, negatives: negatives,
                decond: Int(decond), boostPercent: boostPercent, exercises: exercises
            )
            saving = false
        }
    }
}
