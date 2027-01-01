import Foundation

/// Idioma de la app: español (idioma de desarrollo) e inglés, con
/// autodetección del sistema y selector manual en Ajustes.
///
/// Hay dos vías de localización y las dos deben obedecer al mismo
/// ajuste, o la mitad de la interfaz cambiaría y la otra no:
///
/// 1. Los literales SwiftUI (`Text("Mapa")`, `Button`, `Tab`…) se
///    resuelven con el `\.locale` del entorno, que ContentView fija
///    desde aquí en la raíz.
/// 2. Las cadenas `String` (mensajes de AppState, etiquetas de
///    HSTLogic, componentes que reciben `String`…) se resuelven con
///    `String(localized:bundle:locale:)`: el parámetro `locale` solo
///    formatea las interpolaciones y NO cambia el idioma de búsqueda,
///    así que el bundle que se pasa es el `.lproj` del idioma elegido
///    (`Bundle.hstLocalized`). Sin eso, `String(localized:)` seguiría
///    el idioma del sistema e ignoraría el selector manual.
///
/// «Automático» es la localización que el sistema ya eligió para el
/// bundle (idioma del iPhone y, si existe, el idioma por app de
/// Ajustes de iOS); si no es español ni inglés, manda el español,
/// que es el idioma de desarrollo.
enum AppLocale {
    /// Clave del selector manual: "auto" | "es" | "en".
    /// La escribe `AppState.setLanguage` (observable, para que el
    /// cambio se refleje al instante sin reiniciar); aquí se lee de
    /// UserDefaults para que también funcione fuera de SwiftUI.
    static let defaultsKey = "hst.language"

    static var stored: String {
        UserDefaults.standard.string(forKey: defaultsKey) ?? "auto"
    }

    /// Código de idioma resuelto: siempre "es" o "en".
    static var code: String { code(forStored: stored) }

    static func code(forStored stored: String) -> String {
        if stored == "es" || stored == "en" { return stored }
        // Automático: la primera localización del bundle que sea
        // español o inglés es la que el sistema eligió para la app.
        for preferred in Bundle.main.preferredLocalizations {
            if preferred.hasPrefix("es") { return "es" }
            if preferred.hasPrefix("en") { return "en" }
        }
        return "es"
    }

    /// Locale completo para formatos (fechas, decimales): el idioma
    /// elegido con la región del iPhone, para que un inglés en España
    /// siga viendo reloj de 24 h y fechas día/mes.
    static var current: Locale { locale(forStored: stored) }

    static func locale(forStored stored: String) -> Locale {
        let language = code(forStored: stored)
        let region = Locale.current.region?.identifier
            ?? (language == "en" ? "US" : "ES")
        return Locale(identifier: "\(language)_\(region)")
    }

    private static let bundleLock = NSLock()
    // Protegido por bundleLock en cada acceso.
    nonisolated(unsafe) private static var bundleCache: [String: Bundle] = [:]

    /// Bundle `.lproj` de un idioma, cacheado. Si no existiera (no
    /// debería: el catálogo compila es.lproj y en.lproj), se cae al
    /// bundle principal y las claves en español hacen de texto.
    static func bundle(forLanguage language: String) -> Bundle {
        bundleLock.lock()
        defer { bundleLock.unlock() }
        if let cached = bundleCache[language] { return cached }
        let bundle = Bundle.main.path(forResource: language, ofType: "lproj")
            .flatMap { Bundle(path: $0) } ?? .main
        bundleCache[language] = bundle
        return bundle
    }
}

extension Locale {
    /// Locale efectivo de la app según el selector de idioma.
    static var app: Locale { AppLocale.current }
}

extension Bundle {
    /// Bundle del idioma elegido en la app, para
    /// `String(localized:bundle:locale:)`.
    static var hstLocalized: Bundle {
        AppLocale.bundle(forLanguage: AppLocale.code)
    }

    /// Bundle de un locale concreto (HSTLogic recibe el locale por
    /// parámetro para seguir siendo lógica pura y testeable en
    /// español por defecto).
    static func hstLocalized(for locale: Locale) -> Bundle {
        AppLocale.bundle(
            forLanguage: locale.identifier.hasPrefix("en") ? "en" : "es"
        )
    }
}
