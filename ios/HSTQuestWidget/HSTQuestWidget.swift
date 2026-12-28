import SwiftUI
import WidgetKit

/// Widget de iPhone de HST Quest Plus: próxima sesión y anillos de
/// actividad en la pantalla de inicio. Lee el snapshot que la app
/// deja en el App Group compartido cada vez que cambia el estado;
/// sin red ni sesión. Sin Plus activo enseña solo el reclamo Plus:
/// el contenido es de Plus, como el resto de extras.
private let appGroup = "group.com.stefanodo.hstquest"
private let snapshotKey = "hst-quest:widget-snapshot"

struct WidgetSnapshot: Codable {
    var plus: Bool
    var heroName: String
    var cycle: Int
    var phase: String
    var nextLabel: String
    var nextDetail: String
    var regenLeft: Int
    var completed: Int
    var totalSessions: Int
    var level: Int
    var cycleFraction: Double
    var weekFraction: Double
    var levelFraction: Double

    static let placeholder = WidgetSnapshot(
        plus: true, heroName: "Héroe", cycle: 1, phase: "training",
        nextLabel: "15 repeticiones", nextDetail: "Sesión 4 de 18 · 88 % del RM",
        regenLeft: 0, completed: 3, totalSessions: 18, level: 2,
        cycleFraction: 0.2, weekFraction: 0.66, levelFraction: 0.4)

    static func load() -> WidgetSnapshot? {
        guard let data = UserDefaults(suiteName: appGroup)?
            .data(forKey: snapshotKey) else { return nil }
        return try? JSONDecoder().decode(WidgetSnapshot.self, from: data)
    }
}

struct HSTEntry: TimelineEntry {
    var date: Date
    var snapshot: WidgetSnapshot?
}

struct HSTProvider: TimelineProvider {
    func placeholder(in context: Context) -> HSTEntry {
        HSTEntry(date: Date(), snapshot: .placeholder)
    }

    func getSnapshot(in context: Context, completion: @escaping (HSTEntry) -> Void) {
        completion(HSTEntry(
            date: Date(),
            snapshot: context.isPreview ? .placeholder : WidgetSnapshot.load()))
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<HSTEntry>) -> Void) {
        // La app recarga el widget al cambiar el estado; además se
        // refresca cada hora por si el día cambia la semana.
        let next = Calendar.current.date(byAdding: .hour, value: 1, to: Date())
            ?? Date().addingTimeInterval(3600)
        completion(Timeline(
            entries: [HSTEntry(date: Date(), snapshot: WidgetSnapshot.load())],
            policy: .after(next)))
    }
}

struct HSTQuestWidgetView: View {
    @Environment(\.widgetFamily) private var family
    var entry: HSTEntry

    var body: some View {
        Group {
            if let snapshot = entry.snapshot, snapshot.plus {
                plusContent(snapshot)
            } else {
                lockedContent
            }
        }
        .containerBackground(for: .widget) {
            LinearGradient(
                colors: [Color(red: 0.07, green: 0.09, blue: 0.16),
                         Color(red: 0.13, green: 0.10, blue: 0.20)],
                startPoint: .topLeading, endPoint: .bottomTrailing)
        }
    }

    private var lockedContent: some View {
        VStack(alignment: .leading, spacing: 6) {
            Text("HST QUEST PLUS")
                .font(.caption2.weight(.heavy)).tracking(1.2)
                .foregroundStyle(.orange)
            Text("Tu próxima sesión y tus anillos, aquí.")
                .font(.headline.weight(.bold)).foregroundStyle(.white)
            Text("Activa Plus en Ajustes de la app.")
                .font(.caption).foregroundStyle(.white.opacity(0.7))
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
    }

    private func plusContent(_ snapshot: WidgetSnapshot) -> some View {
        HStack(spacing: 14) {
            rings(snapshot)
            VStack(alignment: .leading, spacing: 4) {
                Text("CICLO \(snapshot.cycle) · NIVEL \(snapshot.level)")
                    .font(.caption2.weight(.heavy)).tracking(1.2)
                    .foregroundStyle(.orange)
                if snapshot.phase == "regen" {
                    Text("Regeneración")
                        .font(.headline.weight(.bold)).foregroundStyle(.white)
                    Text(snapshot.regenLeft > 0
                        ? "Quedan \(snapshot.regenLeft) días de descanso"
                        : "Descanso completado: a por el ciclo \(snapshot.cycle + 1)")
                        .font(.caption).foregroundStyle(.white.opacity(0.75))
                } else {
                    Text(snapshot.nextLabel)
                        .font(.headline.weight(.bold)).foregroundStyle(.white)
                        .lineLimit(2)
                    Text(snapshot.nextDetail)
                        .font(.caption).foregroundStyle(.white.opacity(0.75))
                }
                Text("\(snapshot.completed) de \(snapshot.totalSessions) sesiones")
                    .font(.caption.weight(.bold))
                    .foregroundStyle(.white.opacity(0.9))
            }
            Spacer(minLength: 0)
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
    }

    private func rings(_ snapshot: WidgetSnapshot) -> some View {
        ZStack {
            ring(fraction: snapshot.cycleFraction, color: .orange, size: 74, width: 9)
            ring(fraction: snapshot.weekFraction, color: .green, size: 54, width: 9)
            ring(fraction: snapshot.levelFraction, color: .cyan, size: 34, width: 9)
        }
        .frame(width: 78, height: 78)
        .accessibilityLabel("Anillos de actividad: ciclo, semana y nivel")
    }

    private func ring(fraction: Double, color: Color, size: CGFloat, width: CGFloat) -> some View {
        ZStack {
            Circle()
                .stroke(color.opacity(0.22), lineWidth: width)
            Circle()
                .trim(from: 0, to: min(1, max(0, fraction)))
                .stroke(color, style: StrokeStyle(lineWidth: width, lineCap: .round))
                .rotationEffect(.degrees(-90))
        }
        .frame(width: size, height: size)
    }
}

struct HSTQuestWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "HSTQuestWidget", provider: HSTProvider()) { entry in
            HSTQuestWidgetView(entry: entry)
        }
        .configurationDisplayName("HST Quest")
        .description("Tu próxima sesión y los anillos de actividad. Extra de HST Quest Plus.")
        .supportedFamilies([.systemSmall, .systemMedium])
    }
}

@main
struct HSTQuestWidgetBundle: WidgetBundle {
    var body: some Widget {
        HSTQuestWidget()
    }
}
