import SwiftUI

/// HST Quest Plus en simulación (sin cobro real), espejo de la web.
/// El método HST completo es gratis para siempre; Plus guarda la
/// historia: archivo multiciclo, planificador, Foto Lab y
/// estadísticas históricas. La simulación vive en este iPhone,
/// apagada por defecto: apagada, la app es la de siempre.

private let plusFeatures: [(name: String, desc: String)] = [
    ("Archivo multiciclo",
     "Tu historia ciclo a ciclo, con comparativa de kilos y sesiones entre ciclos."),
    ("Planificador de sesiones",
     "Las próximas sesiones del ciclo en tu calendario, con sus kilos ya calculados."),
    ("Foto Lab",
     "Fotos de progreso lado a lado, primera contra última, para ver el cambio."),
    ("Estadísticas históricas",
     "Tonelaje, peso y medallas de toda tu trayectoria, no solo del ciclo en curso."),
]

private let freeForeverText =
    "El método HST completo es gratis para siempre: ciclo 15/10/5, negativas, " +
    "regeneración, kilos calculados, misiones, XP, niveles, las doce medallas, " +
    "Apple Health y las fotos del ciclo en curso. Nadie paga por entrenar."

/// Tarjeta de Ajustes: encender la simulación, simular Plus, apagarla.
struct PlusSettingsCard: View {
    @Environment(AppState.self) private var app

    var body: some View {
        GlassCard {
            VStack(alignment: .leading, spacing: 12) {
                Eyebrow(text: "HST Quest Plus · Simulación")
                Text("Probar el límite freemium")
                    .font(.headline.weight(.bold)).foregroundStyle(Color.hstPrimary)
                Text("Sin cobro real: es una simulación local para probar dónde corta el freemium. Apagada, la app se comporta como siempre. Encendida, ves la experiencia gratuita y el paywall en Héroe, «Tu historia».")
                    .font(.subheadline).foregroundStyle(Color.hstPrimary(0.72))
                Text(freeForeverText)
                    .font(.subheadline).foregroundStyle(Color.hstPrimary(0.72))
                if app.freemiumMode == "off" {
                    Button {
                        app.freemiumMode = "free"
                    } label: {
                        Text("Encender la simulación freemium")
                            .font(.headline.weight(.bold))
                            .frame(maxWidth: .infinity).padding(.vertical, 4)
                    }
                    .buttonStyle(.glassProminent)
                    .tint(.orange)
                    .controlSize(.large)
                } else {
                    Text(app.freemiumMode == "plus"
                        ? "Plus simulado activo: tu historia está desbloqueada, sin pagar nada."
                        : "Estás probando como usuario gratuito: tu historia se corta tras el primer ciclo.")
                        .font(.subheadline).foregroundStyle(Color.hstPrimary(0.72))
                    if app.freemiumMode == "free" {
                        Button {
                            app.freemiumMode = "plus"
                        } label: {
                            Text("Simular Plus (sin cobro)")
                                .font(.headline.weight(.bold))
                                .frame(maxWidth: .infinity).padding(.vertical, 4)
                        }
                        .buttonStyle(.glassProminent)
                        .tint(.orange)
                        .controlSize(.large)
                    }
                    Button {
                        app.freemiumMode = "off"
                    } label: {
                        Text("Apagar la simulación")
                            .font(.headline.weight(.bold))
                            .frame(maxWidth: .infinity).padding(.vertical, 4)
                    }
                    .buttonStyle(.glass)
                    .controlSize(.large)
                }
            }
        }
    }
}

/// Sección «Tu historia» de Héroe: el corte freemium, solo en simulación.
struct PlusHistorySection: View {
    @Environment(AppState.self) private var app

    var body: some View {
        if let quest = app.quest {
            let history = HSTLogic.hasPlusHistory(
                cycle: quest.profile.cycle,
                completed: quest.progress.completed.count,
                totalSessions: app.sessions.count,
                phase: quest.phase
            )
            let access = HSTLogic.plusAccess(mode: app.freemiumMode, history: history)
            if access != "hidden" {
                VStack(alignment: .leading, spacing: 16) {
                    SectionHead(
                        title: "Tu historia",
                        tag: access == "locked" ? "Plus"
                            : app.freemiumMode == "plus" ? "Plus simulado" : "Adelanto"
                    )
                    GlassCard {
                        if access == "locked" {
                            lockedContent
                        } else {
                            unlockedContent(quest: quest)
                        }
                    }
                }
            }
        }
    }

    private var lockedContent: some View {
        VStack(alignment: .leading, spacing: 12) {
            Eyebrow(text: "HST Quest Plus")
            Text("Tu primer ciclo ya es historia. Guárdala.")
                .font(.headline.weight(.bold)).foregroundStyle(Color.hstPrimary)
            Text("Puedes seguir entrenando gratis el ciclo siguiente, con todo el método. Plus guarda lo que ya construiste:")
                .font(.subheadline).foregroundStyle(Color.hstPrimary(0.72))
            featureList
            Text("\(HSTLogic.fmt(HSTLogic.plusMonthlyEur)) €/mes o \(HSTLogic.fmt(HSTLogic.plusYearlyEur)) €/año, con \(HSTLogic.plusTrialDays) días de prueba que cubren el primer bloque.")
                .font(.subheadline).foregroundStyle(Color.hstPrimary(0.72))
            Button {
                app.freemiumMode = "plus"
            } label: {
                Text("Simular Plus (sin cobro)")
                    .font(.headline.weight(.bold))
                    .frame(maxWidth: .infinity).padding(.vertical, 4)
            }
            .buttonStyle(.glassProminent)
            .tint(.orange)
            .controlSize(.large)
            Text("Simulación local: no se cobra nada ni se pide tarjeta. El cobro real llegará con la compra de Apple en iOS y Paddle en web.")
                .font(.footnote).foregroundStyle(Color.hstPrimary(0.58))
        }
    }

    private func unlockedContent(quest: QuestState) -> some View {
        VStack(alignment: .leading, spacing: 12) {
            Text(app.freemiumMode == "plus"
                ? "Plus simulado activo: esto es lo que desbloquea, con tus datos reales."
                : "Adelanto de Plus: el corte llega al terminar tu primer ciclo. Esto es lo que guardará.")
                .font(.subheadline).foregroundStyle(Color.hstPrimary(0.72))
            HStack(spacing: 10) {
                statTile(value: "\(quest.profile.cycle)", label: "Ciclo actual")
                statTile(value: HSTLogic.fmt(quest.stats.tonnageKg), label: "Kg movidos")
                statTile(value: "\(app.photos.count)", label: "Fotos archivo")
            }
            featureList
        }
    }

    private var featureList: some View {
        VStack(alignment: .leading, spacing: 8) {
            ForEach(plusFeatures, id: \.name) { feature in
                Text("**\(feature.name).** \(feature.desc)")
                    .font(.subheadline).foregroundStyle(Color.hstPrimary(0.72))
            }
        }
    }

    private func statTile(value: String, label: String) -> some View {
        VStack(spacing: 3) {
            Text(value)
                .font(.title3.weight(.black)).foregroundStyle(Color.hstPrimary)
            Text(label)
                .font(.caption).foregroundStyle(Color.hstPrimary(0.62))
        }
        .frame(maxWidth: .infinity)
        .padding(.vertical, 12)
        .glassEffect(.regular, in: .rect(cornerRadius: 18))
    }
}
