import AuthenticationServices
import SwiftUI

struct LoginView: View {
    @ScaledMetric(relativeTo: .largeTitle) private var displaySize: CGFloat = 44
    @Environment(AppState.self) private var app
    @Environment(\.colorScheme) private var colorScheme
    @State private var notice: String?
    @State private var signingIn = false

    var body: some View {
        ZStack {
            AmbientBackground()
            ScrollView {
                VStack(alignment: .leading, spacing: 18) {
                    Eyebrow(text: String(localized: "01 · Método HST de Bryan Haycock", bundle: app.localizedBundle, locale: app.locale))
                    Text("Tu ciclo,\ncomo aventura.")
                        .font(.system(size: displaySize, weight: .black))
                        .foregroundStyle(Color.hstPrimary)
                    Text("Full-body tres veces por semana. Bloques de dos semanas que suben la escalera del 70% al 100% hasta el jefe RM, y una fase de regeneración que casi nadie respeta. Aquí sí.")
                        .foregroundStyle(Color.hstPrimary(0.75))
                    GlassCard {
                        VStack(alignment: .leading, spacing: 14) {
                            Text("Entra en tu cuenta").font(.headline).foregroundStyle(Color.hstPrimary)
                            Text("Tu progreso se guarda en el servidor, asociado a tu cuenta. La misma cuenta que en la web.")
                                .font(.subheadline).foregroundStyle(Color.hstPrimary(0.7))
                            SignInWithAppleButton(.continue) { request in
                                request.requestedScopes = [.fullName, .email]
                            } onCompletion: { _ in
                                notice = String(localized: "Sign in with Apple se activa con la cuenta de pago de Apple Developer.", bundle: app.localizedBundle, locale: app.locale)
                            }
                            .signInWithAppleButtonStyle(colorScheme == .dark ? .white : .black)
                            .frame(height: 52)
                            .clipShape(.rect(cornerRadius: 999))
                            Button {
                                notice = nil
                                signingIn = true
                                Task {
                                    defer { signingIn = false }
                                    do {
                                        try await app.signInWithGoogle()
                                    } catch {
                                        notice = error.localizedDescription
                                    }
                                }
                            } label: {
                                if signingIn {
                                    ProgressView().tint(.white)
                                        .frame(maxWidth: .infinity)
                                } else {
                                    Text("Continuar con Google")
                                        .frame(maxWidth: .infinity)
                                }
                            }
                            .buttonStyle(.glass)
                            .controlSize(.large)
                            .disabled(signingIn)
                            if let notice {
                                Text(notice).font(.footnote).foregroundStyle(Color.hstAccent)
                            }
                        }
                    }
                    Text("Sin sesión no se accede a la aventura ni a tus datos.")
                        .font(.caption).foregroundStyle(Color.hstPrimary(0.55))
                        .frame(maxWidth: .infinity)
                }
                .pageMargin()
                .padding(.vertical, 20)
            }
        }
    }
}
