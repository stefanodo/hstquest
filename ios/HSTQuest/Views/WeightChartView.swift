import Charts
import SwiftUI

/// Curva de peso compartida por Mapa y Héroe: línea y área
/// turquesa con puntos, la misma en ambas pantallas. Solo cambia
/// la altura y el texto cuando aún no hay registros suficientes.
struct WeightChartView: View {
    let logs: [WeightLog]
    let unit: WeightUnit
    let emptyText: LocalizedStringKey
    var height: CGFloat = 96
    var emptyVerticalPadding: CGFloat = 22

    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var chartAnimated = false

    var body: some View {
        let recentLogs = Array(logs.suffix(14))
        if recentLogs.count < 2 {
            Text(emptyText)
                .font(.subheadline).foregroundStyle(Color.hstPrimary(0.7))
                .frame(maxWidth: .infinity).padding(.vertical, emptyVerticalPadding)
        } else {
            let values = recentLogs.map { unit.displayValue(kg: $0.kg) }
            let minValue = (values.min() ?? 0) - 0.5
            let maxValue = (values.max() ?? 1) + 0.5
            Chart {
                ForEach(Array(recentLogs.enumerated()), id: \.offset) { index, log in
                    AreaMark(
                        x: .value("Registro", index),
                        yStart: .value("Base", minValue),
                        yEnd: .value("Peso", chartAnimated ? unit.displayValue(kg: log.kg) : minValue)
                    )
                    .foregroundStyle(LinearGradient(
                        colors: [.teal.opacity(0.45), .blue.opacity(0.05)],
                        startPoint: .top, endPoint: .bottom
                    ))
                    .interpolationMethod(.catmullRom)
                    LineMark(
                        x: .value("Registro", index),
                        y: .value("Peso", chartAnimated ? unit.displayValue(kg: log.kg) : minValue)
                    )
                    .foregroundStyle(.teal)
                    .lineStyle(StrokeStyle(lineWidth: 3, lineCap: .round))
                    .interpolationMethod(.catmullRom)
                    PointMark(
                        x: .value("Registro", index),
                        y: .value("Peso", chartAnimated ? unit.displayValue(kg: log.kg) : minValue)
                    )
                    .foregroundStyle(Color.hstPrimary)
                    .symbolSize(36)
                }
            }
            .chartYScale(domain: minValue...maxValue)
            .chartXAxis(.hidden)
            .chartYAxis(.hidden)
            .frame(height: height)
            // La curva crece con spring acotado a las marcas; el
            // layout de la tarjeta de cristal no se anima.
            .animation(AppMotion.chart(reduceMotion: reduceMotion), value: chartAnimated)
            .onAppear {
                guard !chartAnimated else { return }
                withAnimation(AppMotion.chart(reduceMotion: reduceMotion)) {
                    chartAnimated = true
                }
            }
            .accessibilityLabel("Curva de peso corporal")
        }
    }
}
