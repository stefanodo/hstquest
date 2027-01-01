import Foundation

/// Cliente de la misma API de Vercel que usa la web.
/// URLSession nativo: sin CORS (eso es cosa de navegadores) y con el
/// almacén de cookies compartido, así la sesión httpOnly del backend
/// persiste entre lanzamientos igual que en la web.
struct APIClient {
    static let productionBase = URL(string: "https://hst-quest.vercel.app")!
    var base: URL = APIClient.productionBase
    var session: URLSession = .shared

    // Codificadores reutilizados: crear JSONEncoder/Decoder por llamada
    // es trabajo repetido en cada guardado y cada respuesta.
    private static let encoder = JSONEncoder()
    private static let decoder = JSONDecoder()

    enum APIError: LocalizedError {
        case http(Int, String)
        case network(String)
        case invalidResponse(String)
        var errorDescription: String? {
            switch self {
            case .http(_, let message): return message
            case .network(let message): return message
            case .invalidResponse(let message): return message
            }
        }
    }

    /// Ejecuta la petición y devuelve cuerpo y estado. Solo un fallo
    /// de transporte es «sin conexión» (con su código URLError para
    /// poder diagnosticarlo); una cancelación no es un error de red
    /// y se propaga como CancellationError, sin alerta. Si el
    /// servidor responde, manda su estado y su mensaje.
    private func perform(_ req: URLRequest) async throws -> (Data, Int) {
        let data: Data
        let response: URLResponse
        do {
            (data, response) = try await session.data(for: req)
        } catch let error as URLError where error.code == .cancelled {
            throw CancellationError()
        } catch let error as URLError {
            throw APIError.network(
                String(localized: "Sin conexión con el servidor (código \(error.code.rawValue)). Revisa tu red e inténtalo otra vez.", bundle: .hstLocalized, locale: .app)
            )
        }
        let status = (response as? HTTPURLResponse)?.statusCode ?? 0
        guard (200..<300).contains(status) else {
            throw APIError.http(status, Self.errorMessage(status: status, data: data))
        }
        return (data, status)
    }

    /// Decodifica la respuesta: si el servidor respondió pero el
    /// cuerpo no encaja, se dice eso, no «sin conexión».
    private func decode<T: Decodable>(_ type: T.Type, from data: Data, status: Int) throws -> T {
        do {
            return try Self.decoder.decode(type, from: data)
        } catch {
            throw APIError.invalidResponse(
                String(localized: "El servidor respondió (\(status)), pero su respuesta no se pudo leer. Inténtalo otra vez.", bundle: .hstLocalized, locale: .app)
            )
        }
    }

    /// Mensaje de error legible: el 413 se explica como lo que es,
    /// foto demasiado grande, no como un genérico del servidor.
    private static func errorMessage(status: Int, data: Data) -> String {
        if status == 413 {
            return String(localized: "La foto es demasiado grande para subirla. Elige una más ligera.", bundle: .hstLocalized, locale: .app)
        }
        // El mensaje del servidor llega tal cual (hoy en español,
        // es del backend); el genérico sí va en el idioma elegido.
        return (try? decoder.decode(APIErrorBody.self, from: data))?.error.message
            ?? String(localized: "Error \(status) del servidor", bundle: .hstLocalized, locale: .app)
    }

    private func request<T: Decodable>(
        _ path: String,
        method: String = "GET",
        body: (some Encodable)? = nil as String?
    ) async throws -> T {
        var req = URLRequest(url: base.appendingPathComponent(path))
        req.httpMethod = method
        req.setValue("application/json", forHTTPHeaderField: "Content-Type")
        if let body {
            req.httpBody = try Self.encoder.encode(body)
        }
        let (data, status) = try await perform(req)
        return try decode(T.self, from: data, status: status)
    }

    func authConfig() async throws -> AuthConfig {
        try await request("api/auth/config")
    }

    func me() async throws -> User {
        // Sin sesión la API responde 200 con user null (visitante
        // sin error en consola web); aquí sigue siendo «sin sesión».
        struct MeResponse: Decodable { var user: User? }
        let res: MeResponse = try await request("api/auth/me")
        guard let user = res.user else { throw APIError.http(401, "Sin sesión") }
        return user
    }

    /// Envía el ID token de Google (web o app iOS) al mismo endpoint
    /// de la web; el backend verifica y emite la sesión httpOnly,
    /// que URLSession guarda en el almacén de cookies compartido.
    func loginGoogle(credential: String) async throws -> User {
        struct Body: Encodable { var credential: String }
        let res: UserResponse = try await request(
            "api/auth/google", method: "POST", body: Body(credential: credential)
        )
        return res.user
    }

    func logout() async throws {
        let _: OKResponse = try await request("api/auth/logout", method: "POST")
    }

    func state() async throws -> QuestState? {
        let res: StateResponse = try await request("api/state")
        return res.state
    }

    func saveState(_ state: QuestState) async throws -> QuestState? {
        let res: StateResponse = try await request("api/state", method: "PUT", body: state)
        return res.state
    }

    /// Crea el enlace para compartir mi rutina (sin pesos).
    func createRoutineShare() async throws -> RoutineShare {
        struct Body: Encodable {}
        let res: RoutineShareResponse = try await request(
            "api/routine-shares", method: "POST", body: Body()
        )
        return res.share
    }

    func deleteState() async throws {
        let _: OKResponse = try await request("api/state", method: "DELETE")
    }

    /// Supresión de la cuenta y todos sus datos en el servidor
    /// (usuario, estado, foto del héroe y fotos de progreso).
    func deleteAccount() async throws {
        let lang = Locale.app.language.languageCode?.identifier == "en" ? "en" : "es"
        let _: OKResponse = try await request("api/account?lang=\(lang)", method: "DELETE")
    }

    /// Sube la foto propia del héroe al mismo endpoint securizado de
    /// la web (multipart, campo «avatar»): el servidor valida por magic
    /// bytes, re-codifica a WebP 512×512 sin EXIF y la guarda privada.
    func uploadAvatar(imageData: Data) async throws -> String {
        struct Avatar: Decodable { var url: String }
        struct Response: Decodable { var avatar: Avatar }
        let boundary = "hstquest-\(UUID().uuidString)"
        var req = URLRequest(url: base.appendingPathComponent("api/avatar"))
        req.httpMethod = "POST"
        req.setValue(
            "multipart/form-data; boundary=\(boundary)",
            forHTTPHeaderField: "Content-Type"
        )
        var body = Data()
        body.append(Data("--\(boundary)\r\n".utf8))
        body.append(Data(
            "Content-Disposition: form-data; name=\"avatar\"; filename=\"avatar.jpg\"\r\n".utf8
        ))
        body.append(Data("Content-Type: image/jpeg\r\n\r\n".utf8))
        body.append(imageData)
        body.append(Data("\r\n--\(boundary)--\r\n".utf8))
        req.httpBody = body
        let (data, status) = try await perform(req)
        return try decode(Response.self, from: data, status: status).avatar.url
    }

    /// Quita la foto propia; si hay foto de Google, vuelve a ser la visible.
    func deleteAvatar() async throws {
        struct Response: Decodable { var ok: Bool }
        let _: Response = try await request("api/avatar", method: "DELETE")
    }

    func progressPhotos() async throws -> [ProgressPhoto] {
        let res: ProgressPhotosResponse = try await request("api/progress-photos")
        return res.photos
    }

    /// Sube la foto de progreso de una sesión (multipart, campo
    /// «photo» + cycle/block/session), mismo endpoint que la web.
    // El parámetro se llama sessionIndex, no session: `session` es la
    // URLSession del cliente y el entero la sombreaba, rompiendo
    // session.data(for:) («Int has no member 'data'» en Xcode).
    func uploadProgressPhoto(
        imageData: Data, cycle: Int, block: Int, sessionIndex: Int
    ) async throws -> ProgressPhoto {
        struct Response: Decodable { var photo: ProgressPhoto }
        let boundary = "hstquest-\(UUID().uuidString)"
        var req = URLRequest(url: base.appendingPathComponent("api/progress-photos"))
        req.httpMethod = "POST"
        req.setValue(
            "multipart/form-data; boundary=\(boundary)",
            forHTTPHeaderField: "Content-Type"
        )
        var body = Data()
        for (name, value) in [("cycle", cycle), ("block", block), ("session", sessionIndex)] {
            body.append(Data("--\(boundary)\r\n".utf8))
            body.append(Data("Content-Disposition: form-data; name=\"\(name)\"\r\n\r\n".utf8))
            body.append(Data("\(value)\r\n".utf8))
        }
        body.append(Data("--\(boundary)\r\n".utf8))
        body.append(Data(
            "Content-Disposition: form-data; name=\"photo\"; filename=\"progreso.jpg\"\r\n".utf8
        ))
        body.append(Data("Content-Type: image/jpeg\r\n\r\n".utf8))
        body.append(imageData)
        body.append(Data("\r\n--\(boundary)--\r\n".utf8))
        req.httpBody = body
        let (data, status) = try await perform(req)
        return try decode(Response.self, from: data, status: status).photo
    }

    func deleteProgressPhoto(id: String) async throws {
        struct Response: Decodable { var ok: Bool }
        let _: Response = try await request("api/progress-photos/\(id)", method: "DELETE")
    }

    /// URL absoluta de un asset servido por la API (avatar, fotos).
    func assetURL(_ path: String?) -> URL? {
        guard let path, path.hasPrefix("/") else { return path.flatMap(URL.init(string:)) }
        return URL(string: path, relativeTo: base)?.absoluteURL
    }
}
