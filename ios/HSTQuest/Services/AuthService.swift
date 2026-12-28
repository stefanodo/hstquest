import Foundation
import GoogleSignIn
import UIKit

/// Acceso nativo de la app.
///
/// Google: SDK oficial de Google Sign-In (SPM, paquete
/// `GoogleSignIn-iOS`), hoja nativa del sistema, nunca un WebView.
/// Se configura con el cliente OAuth de tipo iOS (bundle ID
/// `com.stefanodo.hstquest`) y `serverClientID` = cliente web que ya
/// usa la web, así el ID token lleva audiencia = cliente web y el
/// backend lo verifica en el mismo endpoint `/api/auth/google`,
/// emitiendo la misma sesión httpOnly y la misma cuenta.
///
/// El Client ID iOS llega por dos vías, en este orden:
/// 1. `googleIosClientId` de `/api/auth/config` (variable
///    `GOOGLE_IOS_CLIENT_ID` en Vercel).
/// 2. `GIDClientID` en Info.plist (con su esquema URL invertido en
///    `CFBundleURLTypes`, como pide el SDK).
/// Sin un Client ID real el botón explica el paso que falta en vez
/// de fingir un acceso.
///
/// Sign in with Apple: el botón vive en LoginView, pero la capability
/// exige la cuenta de pago de Apple Developer incluso para probarla;
/// el Personal Team gratuito no puede firmarla, así que el proyecto
/// no incluye todavía el entitlement. Al pagar: Signing &
/// Capabilities → + Capability → Sign in with Apple, y el identity
/// token se verificará en el backend contra las claves públicas de
/// Apple (audiencia = bundle ID), igual que hoy el de Google.
///
/// Convivencia: una sola cuenta HST Quest con proveedores enlazados.
/// Al entrar con Apple, si el correo verificado coincide con una
/// cuenta Google existente se enlaza a ella y se conserva el
/// progreso; con correo relay privado no habrá coincidencia
/// automática y se ofrecerá enlazar entrando también con Google.
@MainActor
final class AuthService {
    enum AuthError: LocalizedError {
        case notConfigured(String)
        case cancelled
        case noPresenter
        case noToken
        var errorDescription: String? {
            switch self {
            case .notConfigured(let message): return message
            case .cancelled: return String(localized: "Inicio de sesión cancelado.", bundle: .hstLocalized, locale: .app)
            case .noPresenter: return String(localized: "No se pudo abrir la hoja de Google. Inténtalo otra vez.", bundle: .hstLocalized, locale: .app)
            case .noToken: return String(localized: "Google no devolvió un token válido. Inténtalo otra vez.", bundle: .hstLocalized, locale: .app)
            }
        }
    }

    /// Marcador en Info.plist hasta crear el cliente OAuth iOS.
    static let placeholderClientId = "REEMPLAZAR-CLIENT-ID-IOS.apps.googleusercontent.com"

    static func isRealClientId(_ value: String?) -> Bool {
        guard let value, !value.isEmpty else { return false }
        return value != placeholderClientId
            && value.hasSuffix(".apps.googleusercontent.com")
    }

    private var plistClientId: String? {
        Bundle.main.object(forInfoDictionaryKey: "GIDClientID") as? String
    }

    /// Abre la hoja nativa de Google y devuelve el ID token para el
    /// backend. `config` es la respuesta de `/api/auth/config`.
    func signInWithGoogle(config: AuthConfig?) async throws -> String {
        // Tipo explícito [String]: sin él, la inferencia de
        // compactMap { $0 } deja un opcional anidado (String??) y
        // guard let solo desempaqueta un nivel, así que clientId
        // seguía siendo String? al construir GIDConfiguration.
        let candidates: [String] = [config?.googleIosClientId, plistClientId]
            .compactMap { $0 }
        guard let clientId = candidates.first(where: { Self.isRealClientId($0) }) else {
            throw AuthError.notConfigured(
                String(localized: "Falta el cliente OAuth iOS de Google: créalo en Google Cloud con el bundle ID com.stefanodo.hstquest y pega su Client ID en Info.plist (GIDClientID y esquema URL invertido) o en la variable GOOGLE_IOS_CLIENT_ID de Vercel.", bundle: .hstLocalized, locale: .app)
            )
        }
        guard let serverClientId = config?.googleClientId,
              Self.isRealClientId(serverClientId) else {
            throw AuthError.notConfigured(
                String(localized: "El servidor no devolvió el Client ID web de Google. Revisa la conexión e inténtalo otra vez.", bundle: .hstLocalized, locale: .app)
            )
        }
        guard let presenter = Self.presentingViewController() else {
            throw AuthError.noPresenter
        }
        GIDSignIn.sharedInstance.configuration = GIDConfiguration(
            clientID: clientId,
            serverClientID: serverClientId
        )
        do {
            let result = try await GIDSignIn.sharedInstance.signIn(
                withPresenting: presenter
            )
            guard let token = result.user.idToken?.tokenString else {
                throw AuthError.noToken
            }
            return token
        } catch let error as NSError
            where error.domain == kGIDSignInErrorDomain
                && error.code == GIDSignInError.canceled.rawValue {
            throw AuthError.cancelled
        }
    }

    /// URL de retorno del flujo de Google (esquema invertido).
    func handle(url: URL) -> Bool {
        GIDSignIn.sharedInstance.handle(url)
    }

    /// Cierra también la sesión del SDK de Google, para que el
    /// siguiente acceso pueda elegir otra cuenta.
    func signOutGoogle() {
        GIDSignIn.sharedInstance.signOut()
    }

    func signInWithApple() async throws -> String {
        throw AuthError.notConfigured(
            String(localized: "Sign in with Apple se activa con la cuenta de pago de Apple Developer.", bundle: .hstLocalized, locale: .app)
        )
    }

    private static func presentingViewController() -> UIViewController? {
        let scenes = UIApplication.shared.connectedScenes
            .compactMap { $0 as? UIWindowScene }
        let window = scenes.flatMap(\.windows).first(where: \.isKeyWindow)
            ?? scenes.flatMap(\.windows).first
        var top = window?.rootViewController
        while let presented = top?.presentedViewController {
            top = presented
        }
        return top
    }
}
