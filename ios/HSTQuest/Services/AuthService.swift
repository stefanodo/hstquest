import AuthenticationServices
import Foundation

/// Acceso nativo previsto en la arquitectura.
///
/// Sign in with Apple: el código de autorización vive aquí, pero la
/// capability NO está añadida al proyecto a propósito. Con la cuenta
/// gratuita (Personal Team) Xcode no puede firmar builds que pidan esa
/// capability; se añade en Signing & Capabilities al pagar la membresía
/// del Apple Developer Program, y entonces el identity token se envía al
/// backend para verificarlo contra las claves públicas de Apple
/// (audiencia = bundle ID), igual que hoy se verifica el de Google.
///
/// Google nativo: se integrará con el SDK oficial de Google Sign-In
/// (paquete SPM) presentando la hoja nativa, nunca un WebView. El ID
/// token irá al mismo endpoint /api/auth/google de la web.
///
/// Convivencia: una sola cuenta HST Quest con proveedores enlazados.
/// Al entrar con Apple, si el correo verificado coincide con una cuenta
/// Google existente se enlaza a ella y se conserva el progreso; con
/// correo relay privado de Apple no hay coincidencia automática y se
/// ofrecerá enlazar entrando también con Google.
@MainActor
final class AuthService: NSObject, ASAuthorizationControllerDelegate {
    enum AuthError: LocalizedError {
        case notConfigured(String)
        var errorDescription: String? {
            switch self { case .notConfigured(let m): return m }
        }
    }

    /// Pide la autorización de Apple. Requiere la capability activa
    /// (cuenta de pago); sin ella el sistema devuelve error y la UI lo
    /// explica en vez de fingir un acceso.
    func signInWithApple() async throws -> String {
        throw AuthError.notConfigured(
            "Sign in with Apple se activa con la cuenta de pago de Apple Developer."
        )
    }

    func signInWithGoogle() async throws -> String {
        throw AuthError.notConfigured(
            "Google nativo se integra en la siguiente fase con el SDK oficial."
        )
    }
}
