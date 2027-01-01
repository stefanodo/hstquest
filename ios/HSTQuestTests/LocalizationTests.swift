import Foundation
import Testing
@testable import HSTQuest

/// Localización ES/EN: selector manual, autodetección y catálogo.
/// Las búsquedas fuerzan bundle e idioma explícitos para que el
/// resultado no dependa del idioma del simulador o del iPhone.
struct LocalizationTests {
    @Test func selectorManualMandaYAutomaticoResuelveEsOEn() {
        #expect(AppLocale.code(forStored: "es") == "es")
        #expect(AppLocale.code(forStored: "en") == "en")
        #expect(["es", "en"].contains(AppLocale.code(forStored: "auto")))
        #expect(AppLocale.locale(forStored: "en").identifier.hasPrefix("en"))
        #expect(AppLocale.locale(forStored: "es").identifier.hasPrefix("es"))
    }

    @Test func catalogoCompilaEnAmbosIdiomas() {
        // Si faltara un .lproj en el bundle, la búsqueda devolvería
        // la clave en español y este test lo delataría.
        let english = String(
            localized: "Mapa",
            bundle: AppLocale.bundle(forLanguage: "en"),
            locale: Locale(identifier: "en_US")
        )
        #expect(english == "Map")
        let spanish = String(
            localized: "Mapa",
            bundle: AppLocale.bundle(forLanguage: "es"),
            locale: Locale(identifier: "es_ES")
        )
        #expect(spanish == "Mapa")
    }

    @Test func pieDeAjustesInterpolaLaVersionDelBundle() {
        let version = Bundle.main.infoDictionary?["CFBundleShortVersionString"]
            as? String
        #expect(version?.isEmpty == false)
        let footer = String(
            localized: "HST Quest v\(version ?? "") · Tu progreso vive en el servidor, asociado a tu cuenta. App SwiftUI nativa con Liquid Glass del sistema.",
            bundle: AppLocale.bundle(forLanguage: "en"),
            locale: Locale(identifier: "en_US")
        )
        #expect(footer.hasPrefix("HST Quest v\(version ?? "") · Your progress"))
    }

    @Test func logicaLocalizaEtiquetasYDecimales() {
        let profile = Profile(
            name: "Hero", variant: "full", negatives: true, decond: 12, cycle: 1
        )
        let english = HSTLogic.sessions(
            profile: profile, locale: Locale(identifier: "en_US")
        )
        #expect(english[0].label == "15 reps")
        #expect(english[5].boss == "15RM boss")
        #expect(english[23].boss == "Negatives boss")
        // Sin locale, la lógica sigue en español como hasta ahora.
        #expect(HSTLogic.sessions(profile: profile)[5].boss == "Jefe 15RM")
        #expect(HSTLogic.fmt(62.5, locale: Locale(identifier: "en_US")) == "62.5")
        #expect(HSTLogic.fmt(62.5) == "62,5")
        let medals = HSTLogic.medals(
            profile: profile, completed: [:], streak: 0,
            locale: Locale(identifier: "en_US")
        )
        #expect(medals[0].name == "First mission")
    }

    @Test func subtituloSesionInterpolaPorcentajeComoTexto() {
        // HSTLogic.fmt devuelve String: la clave lleva %@ para el
        // porcentaje. Con %lld en el catálogo nunca casaba y el
        // subtítulo salía en español en modo EN.
        let pct = HSTLogic.fmt(10.9, locale: Locale(identifier: "en_US"))
        let english = String(
            localized: "\(15) repeticiones por serie · escalera al \(pct)% de tu \(15)RM",
            bundle: AppLocale.bundle(forLanguage: "en"),
            locale: Locale(identifier: "en_US")
        )
        #expect(english == "15 reps per set · ladder at 10.9% of your 15RM")
    }
}
