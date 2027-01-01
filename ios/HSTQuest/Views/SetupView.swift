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
        Draft(
            name: String(localized: "Sentadilla", bundle: .hstLocalized, locale: .app), group: "lower",
            sets: 2, rm15: "", rm10: "", rm5: ""
        )
    ]
    @State private var saving = false

    /// Ejemplo en el idioma elegido, con su separador decimal: al
    /// cargarlo, los nombres quedan como datos del usuario.
    private static var example: [Draft] {
        [
            Draft(name: String(localized: "Sentadilla", bundle: .hstLocalized, locale: .app), group: "lower", sets: 2, rm15: "60", rm10: "75", rm5: "90"),
            Draft(name: String(localized: "Press banca", bundle: .hstLocalized, locale: .app), group: "upper", sets: 2, rm15: "40", rm10: "50", rm5: HSTLogic.fmt(62.5, locale: .app)),
            Draft(name: String(localized: "Remo con barra", bundle: .hstLocalized, locale: .app), group: "upper", sets: 2, rm15: "35", rm10: "45", rm5: "55"),
            Draft(name: String(localized: "Press militar", bundle: .hstLocalized, locale: .app), group: "upper", sets: 2, rm15: "25", rm10: HSTLogic.fmt(32.5, locale: .app), rm5: "40"),
            Draft(name: String(localized: "Peso muerto", bundle: .hstLocalized, locale: .app), group: "lower", sets: 1, rm15: "70", rm10: "90", rm5: "110"),
            Draft(name: String(localized: "Curl de bíceps", bundle: .hstLocalized, locale: .app), group: "upper", sets: 1, rm15: "15", rm10: "20", rm5: "25"),
        ]
    }

    var body: some View {
        ZStack {
            AmbientBackground()
            ScrollView {
                LazyVStack(alignment: .leading, spacing: 16) {
                    Eyebrow(text: String(localized: "02 · Tu héroe y tu ciclo", bundle: .hstLocalized, locale: .app))
                    Text("Prepara la aventura.")
                        .font(.system(size: displaySize, weight: .black)).foregroundStyle(Color.hstPrimary)
                    Text("Configura tus ejercicios con sus máximos 15RM, 10RM y 5RM. La app calcula los kilos de cada sesión.")
                        .foregroundStyle(Color.hstPrimary(0.78))
                    GlassCard {
                        VStack(alignment: .leading, spacing: 18) {
                            VStack(alignment: .leading, spacing: 8) {
                                label(String(localized: "Nombre del héroe", bundle: .hstLocalized, locale: .app))
                                TextField("Tu nombre de héroe", text: $heroName)
                                    .font(.headline).foregroundStyle(Color.hstPrimary)
                                    .padding(.horizontal, 16).padding(.vertical, 12)
                                    .glassEffect(.regular, in: .rect(cornerRadius: 18))
                            }
                            VStack(alignment: .leading, spacing: 8) {
                                label(String(localized: "Variante del ciclo", bundle: .hstLocalized, locale: .app))
                                Picker("Variante del ciclo", selection: $variant) {
                                    Text("Completo 15/10/5").tag("full")
                                    Text("Corto 10/5").tag("short")
                                }
                                .pickerStyle(.segmented)
                            }
                            VStack(alignment: .leading, spacing: 8) {
                                label(String(localized: "Modo", bundle: .hstLocalized, locale: .app))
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
                                    label(String(localized: "Bloque de negativas", bundle: .hstLocalized, locale: .app))
                                    Spacer()
                                    TagPill(text: negatives ? String(localized: "Activado", bundle: .hstLocalized, locale: .app) : String(localized: "Desactivado", bundle: .hstLocalized, locale: .app))
                                    Toggle("Bloque de negativas", isOn: $negatives).labelsHidden().tint(.orange)
                                }
                                Text(negatives
                                    ? "Al final del ciclo añades las semanas de 5 y negativas: excéntricas controladas tras el bloque de 5, antes de la regeneración."
                                    : "Sin bloque extra: el ciclo termina en el bloque de 5 y pasa a la regeneración.")
                                    .font(.subheadline).foregroundStyle(Color.hstPrimary(0.72))
                            }
                            VStack(alignment: .leading, spacing: 8) {
                                label(String(localized: "Desacondicionamiento (días de regeneración)", bundle: .hstLocalized, locale: .app))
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
                    SectionHead(title: String(localized: "Ejercicios", bundle: .hstLocalized, locale: .app), tag: "\(drafts.count)")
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
                                    rmField("15RM kg", $draft.rm15)
                                    if boostPercent == 0 {
                                        rmField("10RM kg", $draft.rm10)
                                        rmField("5RM kg", $draft.rm5)
                                    } else {
                                        let inferred = HSTLogic.inferredBoostRms(rm15: Double(draft.rm15.replacingOccurrences(of: ",", with: ".")) ?? 0)
                                        rmField("10RM kg · auto", .constant(inferred.rm10 > 0 ? HSTLogic.fmt(inferred.rm10, locale: .app) : ""))
                                            .disabled(true)
                                        rmField("5RM kg · auto", .constant(inferred.rm5 > 0 ? HSTLogic.fmt(inferred.rm5, locale: .app) : ""))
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
                        drafts = Self.example
                        if heroName.isEmpty { heroName = app.user?.name ?? String(localized: "Héroe", bundle: .hstLocalized, locale: .app) }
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
                .scenePadding(.horizontal)
                .padding(.top, 20)
                .padding(.bottom, 44)
            }
        }
        .onAppear { if heroName.isEmpty { heroName = app.user?.name ?? "" } }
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
        func kg(_ text: String) -> Double {
            Double(text.replacingOccurrences(of: ",", with: ".")) ?? 0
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
            app.errorMessage = String(localized: "Añade al menos un ejercicio con sus máximos 15RM, 10RM y 5RM en kg.", bundle: .hstLocalized, locale: .app)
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
