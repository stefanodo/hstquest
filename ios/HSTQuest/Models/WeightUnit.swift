import Foundation

/// Unidad de peso del switch de Ajustes: kg por defecto,
/// independiente del idioma (en inglés NO se fuerzan libras).
/// Internamente todo sigue en kg —cálculos HST, redondeo a discos
/// de 0,5 kg, máximos y peso corporal guardados, Apple Health—;
/// la conversión es solo de presentación y de entrada.
/// Espejo de WeightUnit en src/lib/hst.ts.
enum WeightUnit: String, Codable, CaseIterable {
    case kg
    case lb

    /// 1 kg = 2,20462 lb.
    static let lbPerKg = 2.20462

    var symbol: String { rawValue }

    func displayValue(kg: Double) -> Double {
        self == .lb ? kg * Self.lbPerKg : kg
    }

    func kg(fromDisplay value: Double) -> Double {
        self == .lb ? value / Self.lbPerKg : value
    }

    /// Peso listo para pintar (sin unidad): en libras redondeado a
    /// la media libra, como los discos; en kg, el formato de siempre.
    func format(kg: Double, locale: Locale) -> String {
        let value = displayValue(kg: kg)
        return HSTLogic.fmt(self == .lb ? (value * 2).rounded() / 2 : value, locale: locale)
    }

    /// Peso para un campo editable: un decimal exacto, sin
    /// redondeo a discos; cero se pinta vacío.
    func formatInput(kg: Double, locale: Locale) -> String {
        kg == 0 ? "" : HSTLogic.fmt(displayValue(kg: kg), locale: locale)
    }

    /// Texto tecleado en esta unidad -> kg canónicos (2 decimales,
    /// sin ruido de coma flotante en el estado). nil si no es número.
    func parseKg(_ text: String) -> Double? {
        guard let value = Double(text.replacingOccurrences(of: ",", with: ".")) else {
            return nil
        }
        return (kg(fromDisplay: value) * 100).rounded() / 100
    }
}
