import SwiftUI

/// Configuración inicial cuando la cuenta aún no tiene quest, como la
/// web: héroe, variante, negativas, regeneración y ejercicios con sus
/// máximos, con ejemplo cargable.
struct SetupView: View {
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
    @State private var drafts: [Draft] = [
        Draft(name: "Sentadilla", group: "lower", sets: 2, rm15: "", rm10: "", rm5: "")
    ]
    @State private var saving = false

    private static let example: [Draft] = [
        Draft(name: "Sentadilla", group: "lower", sets: 2, rm15: "60", rm10: "75", rm5: "90"),
        Draft(name: "Press banca", group: "upper", sets: 2, rm15: "40", rm10: "50", rm5: "62,5"),
        Draft(name: "Remo con barra", group: "upper", sets: 2, rm15: "35", rm10: "45", rm5: "55"),
        Draft(name: "Press militar", group: "upper", sets: 2, rm15: "25", rm10: "32,5", rm5: "40"),
        Draft(name: "Peso muerto", group: "lower", sets: 1, rm15: "70", rm10: "90", rm5: "110"),
        Draft(name: "Curl de bíceps", group: "upper", sets: 1, rm15: "15", rm10: "20", rm5: "25"),
    ]

    var body: some View {
        ZStack {
            AmbientBackground()
            ScrollView {
                LazyVStack(alignment: .leading, spacing: 16) {
                    Eyebrow(text: "02 · Tu héroe y tu ciclo")
                    Text("Prepara la aventura.")
                        .font(.system(size: 40, weight: .black)).foregroundStyle(Color.hstPrimary)
                    Text("Configura tus ejercicios con sus máximos 15RM, 10RM y 5RM. La app calcula los kilos de cada sesión.")
                        .foregroundStyle(Color.hstPrimary(0.78))
                    GlassCard {
                        VStack(alignment: .leading, spacing: 18) {
                            VStack(alignment: .leading, spacing: 8) {
                                label("Nombre del héroe")
                                TextField("Tu nombre de héroe", text: $heroName)
                                    .font(.headline).foregroundStyle(Color.hstPrimary)
                                    .padding(.horizontal, 16).padding(.vertical, 12)
                                    .glassEffect(.regular, in: .rect(cornerRadius: 18))
                            }
                            VStack(alignment: .leading, spacing: 8) {
                                label("Variante del ciclo")
                                Picker("Variante del ciclo", selection: $variant) {
                                    Text("Completo 15/10/5").tag("full")
                                    Text("Corto 10/5").tag("short")
                                }
                                .pickerStyle(.segmented)
                            }
                            VStack(alignment: .leading, spacing: 8) {
                                HStack {
                                    label("Bloque de negativas")
                                    Spacer()
                                    TagPill(text: negatives ? "Activado" : "Desactivado")
                                    Toggle("", isOn: $negatives).labelsHidden().tint(.orange)
                                }
                                Text(negatives
                                    ? "Al final del ciclo añades las semanas de 5 y negativas: excéntricas controladas tras el bloque de 5, antes de la regeneración."
                                    : "Sin bloque extra: el ciclo termina en el bloque de 5 y pasa a la regeneración.")
                                    .font(.subheadline).foregroundStyle(Color.hstPrimary(0.72))
                            }
                            VStack(alignment: .leading, spacing: 8) {
                                label("Desacondicionamiento (días de regeneración)")
                                HStack(spacing: 14) {
                                    Slider(value: $decond, in: 9...14, step: 1).tint(.orange)
                                    Text("\(Int(decond))")
                                        .font(.title3.weight(.black)).foregroundStyle(Color.hstPrimary)
                                }
                                Text("días, entre 9 y 14 sin entrenar")
                                    .font(.caption).foregroundStyle(Color.hstPrimary(0.62))
                            }
                        }
                    }
                    SectionHead(title: "Ejercicios", tag: "\(drafts.count)")
                    ForEach($drafts) { $draft in
                        GlassCard {
                            VStack(alignment: .leading, spacing: 12) {
                                HStack {
                                    TextField("Ejercicio", text: $draft.name)
                                        .font(.headline.weight(.bold)).foregroundStyle(Color.hstPrimary)
                                    Button(role: .destructive) {
                                        drafts.removeAll { $0.id == draft.id }
                                    } label: {
                                        Image(systemName: "trash")
                                    }
                                    .buttonStyle(.glass)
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
                                    rmField("10RM kg", $draft.rm10)
                                    rmField("5RM kg", $draft.rm5)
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
                        if heroName.isEmpty { heroName = app.user?.name ?? "Héroe" }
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
                .padding(20)
                .padding(.bottom, 24)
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
                .font(.headline.weight(.black)).foregroundStyle(.orange)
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
            guard !name.isEmpty, kg(draft.rm15) > 0, kg(draft.rm10) > 0, kg(draft.rm5) > 0
            else { return nil }
            return Exercise(
                id: draft.id, name: name, group: draft.group, sets: draft.sets,
                rm15: kg(draft.rm15), rm10: kg(draft.rm10), rm5: kg(draft.rm5)
            )
        }
        guard !exercises.isEmpty else {
            app.errorMessage = "Añade al menos un ejercicio con sus máximos 15RM, 10RM y 5RM en kg."
            return
        }
        Task {
            saving = true
            await app.createQuest(
                name: heroName, variant: variant, negatives: negatives,
                decond: Int(decond), exercises: exercises
            )
            saving = false
        }
    }
}
