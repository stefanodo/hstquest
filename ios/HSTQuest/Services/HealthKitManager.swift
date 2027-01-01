import Foundation
import Observation
#if canImport(HealthKit)
import HealthKit
#endif

/// Conexión real con Apple Health (HealthKit): peso corporal y
/// entrenamiento completado.
///
/// - El permiso se pide solo cuando el usuario toca «Conectar con
///   Apple Health» en Ajustes, nunca al abrir la app. Si lo deniega,
///   la app funciona igual con el registro manual.
/// - La capability de HealthKit sí puede firmarse con el Personal Team
///   gratuito (entitlement en `HSTQuest.entitlements`), así que se
///   prueba en el iPhone sin pagar la membresía.
/// - Privacidad: los datos de salud se leen y escriben solo en el
///   dispositivo, contra la app Salud. Nada de salud sale a la API de
///   Vercel ni a terceros, y no se usa para publicidad ni minería de
///   datos. El peso que el usuario registra en HST Quest ya vivía en
///   su cuenta como hasta ahora; Health es una copia local suya.
/// - Sin duplicados: cada muestra lleva `HKMetadataKeySyncIdentifier`
///   determinista (HealthKit deduplica por ese identificador) y el
///   peso no se reescribe si Salud ya tiene el mismo valor reciente.
@MainActor
@Observable
final class HealthKitManager {
    /// Interruptor propio de la app. Desconectar aquí detiene todo uso
    /// de Health; el permiso del sistema solo puede revocarse en
    /// Ajustes de iOS → Salud → HST Quest (Apple no permite hacerlo
    /// desde la app).
    private(set) var isConnected: Bool {
        didSet { UserDefaults.standard.set(isConnected, forKey: Self.connectedKey) }
    }
    /// Último peso leído de Salud, para precargar el registro.
    private(set) var latestWeightKg: Double?
    private(set) var latestWeightDate: Date?
    /// Mensaje honesto para Ajustes/Héroe: conectado, denegado o error.
    private(set) var statusMessage: String?
    /// Último éxito confirmado en Salud (conexión, peso o
    /// entrenamiento), visible en Ajustes y Héroe: el éxito se ve,
    /// no se da por hecho.
    private(set) var lastSuccessMessage: String?
    private(set) var isRequesting = false

    /// Resultado de escribir en Salud, para confirmarlo en pantalla.
    enum WriteResult: Equatable {
        case saved
        case alreadyPresent
        case notConnected
        case denied
        case failed(String)

        var isSuccess: Bool { self == .saved || self == .alreadyPresent }
    }

    private static let connectedKey = "healthkit.connected"

    #if canImport(HealthKit)
    private let store = HKHealthStore()
    var isAvailable: Bool { HKHealthStore.isHealthDataAvailable() }

    private var bodyMassType: HKQuantityType {
        HKQuantityType.quantityType(forIdentifier: .bodyMass)!
    }
    private var workoutType: HKWorkoutType { HKObjectType.workoutType() }
    #else
    var isAvailable: Bool { false }
    #endif

    init() {
        isConnected = UserDefaults.standard.bool(forKey: Self.connectedKey)
    }

    /// Estado legible para Ajustes sin pedir permiso: Apple no revela
    /// si la lectura fue denegada, así que se informa del interruptor
    /// propio y, si consta, del permiso de escritura.
    var statusText: String {
        guard isAvailable else {
            return String(localized: "No disponible en este dispositivo.", bundle: .hstLocalized, locale: .app)
        }
        if let statusMessage { return statusMessage }
        return isConnected
            ? String(localized: "Conectado: peso y entrenamientos se guardan en Salud.", bundle: .hstLocalized, locale: .app)
            : String(localized: "Sin conectar. Tu peso se registra a mano, como en la web.", bundle: .hstLocalized, locale: .app)
    }

    /// Pide el permiso al sistema. Solo desde el botón de Ajustes.
    func connect() async {
        #if canImport(HealthKit)
        guard isAvailable, !isRequesting else { return }
        isRequesting = true
        defer { isRequesting = false }
        do {
            try await store.requestAuthorization(
                toShare: [bodyMassType, workoutType],
                read: [bodyMassType]
            )
            // requestAuthorization no falla si el usuario deniega: el
            // estado de escritura sí es visible y se comprueba.
            let weightWrite = store.authorizationStatus(for: bodyMassType)
            let workoutWrite = store.authorizationStatus(for: workoutType)
            if weightWrite == .sharingDenied && workoutWrite == .sharingDenied {
                isConnected = false
                lastSuccessMessage = nil
                statusMessage = String(localized: "Permiso denegado. Puedes activarlo en Ajustes de iOS → Salud → HST Quest; la app sigue funcionando con registro manual.", bundle: .hstLocalized, locale: .app)
                return
            }
            isConnected = true
            await refreshLatestWeight()
            if weightWrite == .sharingAuthorized && workoutWrite == .sharingAuthorized {
                statusMessage = nil
                lastSuccessMessage = String(localized: "Apple Health conectado: peso y entrenamientos se guardarán en Salud.", bundle: .hstLocalized, locale: .app)
            } else {
                // Permiso parcial: se dice qué falta, no un genérico.
                let missing = weightWrite != .sharingAuthorized
                    ? String(localized: "el peso", bundle: .hstLocalized, locale: .app)
                    : String(localized: "los entrenamientos", bundle: .hstLocalized, locale: .app)
                statusMessage = String(localized: "Conectado a medias: falta permiso para guardar \(missing). Actívalo en Ajustes de iOS → Salud → HST Quest.", bundle: .hstLocalized, locale: .app)
                lastSuccessMessage = nil
            }
        } catch {
            isConnected = false
            statusMessage = String(localized: "No se pudo conectar con Salud: \(error.localizedDescription)", bundle: .hstLocalized, locale: .app)
        }
        #endif
    }

    /// Desconecta el uso en la app. El permiso del sistema se revoca
    /// en Ajustes de iOS → Salud → HST Quest.
    func disconnect() {
        isConnected = false
        latestWeightKg = nil
        latestWeightDate = nil
        statusMessage = nil
        lastSuccessMessage = nil
    }

    /// Lee el último peso de Salud para precargar el campo de Héroe.
    /// Sin conexión no lee nada; si la lectura fue denegada, Salud
    /// devuelve vacío y la app sigue con el registro manual.
    /// La función espera a que la query responda: antes devolvía el
    /// control al instante y quien la esperaba (guardar peso) leía
    /// un valor viejo al decidir si duplicaba.
    func refreshLatestWeight() async {
        #if canImport(HealthKit)
        guard isAvailable, isConnected else { return }
        let sort = NSSortDescriptor(key: HKSampleSortIdentifierEndDate, ascending: false)
        let sample: HKQuantitySample? = await withCheckedContinuation { continuation in
            let query = HKSampleQuery(
                sampleType: bodyMassType, predicate: nil, limit: 1,
                sortDescriptors: [sort]
            ) { _, samples, _ in
                continuation.resume(returning: samples?.first as? HKQuantitySample)
            }
            store.execute(query)
        }
        latestWeightKg = sample?.quantity.doubleValue(for: .gramUnit(with: .kilo))
        latestWeightDate = sample?.endDate
        #endif
    }

    /// ¿Ya existe en Salud una muestra con este identificador de
    /// sincronización? Comprobación previa para no duplicar peso ni
    /// entrenamiento aunque se reintente.
    private func exists(syncID: String, type: HKSampleType) async -> Bool {
        #if canImport(HealthKit)
        let predicate = HKQuery.predicateForObjects(
            withMetadataKey: HKMetadataKeySyncIdentifier,
            allowedValues: [syncID]
        )
        return await withCheckedContinuation { continuation in
            let query = HKSampleQuery(
                sampleType: type, predicate: predicate, limit: 1,
                sortDescriptors: nil
            ) { _, samples, _ in
                continuation.resume(returning: !(samples?.isEmpty ?? true))
            }
            store.execute(query)
        }
        #else
        return false
        #endif
    }

    /// Escribe el peso registrado en la app, sin duplicar: si Salud ya
    /// tiene el mismo valor en las últimas 12 horas (báscula u otra
    /// app) o ya existe la muestra de hoy con ese valor, no se añade
    /// otra. Devuelve el resultado para confirmarlo en pantalla.
    @discardableResult
    func saveWeight(kg: Double, date: Date = Date()) async -> WriteResult {
        #if canImport(HealthKit)
        guard isAvailable, isConnected, kg > 0 else { return .notConnected }
        guard store.authorizationStatus(for: bodyMassType) == .sharingAuthorized else {
            statusMessage = String(localized: "Sin permiso para guardar el peso en Salud. Actívalo en Ajustes de iOS → Salud → HST Quest.", bundle: .hstLocalized, locale: .app)
            return .denied
        }
        await refreshLatestWeight()
        if !Self.shouldWriteWeight(
            existingKg: latestWeightKg, existingDate: latestWeightDate,
            newKg: kg, now: date
        ) {
            lastSuccessMessage = String(localized: "Peso ya presente en Apple Health: \(Self.fmt(kg)) \(Self.unitSymbol), sin duplicar.", bundle: .hstLocalized, locale: .app)
            return .alreadyPresent
        }
        if await exists(syncID: Self.weightSyncID(kg: kg, date: date), type: bodyMassType) {
            lastSuccessMessage = String(localized: "Peso ya presente en Apple Health: \(Self.fmt(kg)) \(Self.unitSymbol), sin duplicar.", bundle: .hstLocalized, locale: .app)
            return .alreadyPresent
        }
        let sample = HKQuantitySample(
            type: bodyMassType,
            quantity: HKQuantity(unit: .gramUnit(with: .kilo), doubleValue: kg),
            start: date, end: date,
            metadata: [
                HKMetadataKeySyncIdentifier: Self.weightSyncID(kg: kg, date: date),
                HKMetadataKeySyncVersion: 1,
            ]
        )
        do {
            try await store.save(sample)
            latestWeightKg = kg
            latestWeightDate = date
            statusMessage = nil
            lastSuccessMessage = String(localized: "Peso guardado en Apple Health: \(Self.fmt(kg)) \(Self.unitSymbol).", bundle: .hstLocalized, locale: .app)
            return .saved
        } catch {
            statusMessage = String(localized: "No se pudo guardar el peso en Salud: \(error.localizedDescription)", bundle: .hstLocalized, locale: .app)
            return .failed(error.localizedDescription)
        }
        #else
        return .notConnected
        #endif
    }

    /// Escribe el entrenamiento al completar una sesión: fuerza
    /// tradicional en interior, con duración estimada por series (la
    /// app no cronometra la sesión) e identificador de sincronización
    /// por ciclo y sesión. Antes de escribir comprueba si ya existe
    /// ese entrenamiento en Salud, para no duplicarlo al reintentar.
    /// Devuelve el resultado para confirmarlo en la celebración.
    @discardableResult
    func saveWorkout(
        cycle: Int, sessionIndex: Int, totalSets: Int, end: Date = Date()
    ) async -> WriteResult {
        #if canImport(HealthKit)
        guard isAvailable, isConnected else { return .notConnected }
        guard store.authorizationStatus(for: workoutType) == .sharingAuthorized else {
            statusMessage = String(localized: "Sin permiso para guardar entrenamientos en Salud. Actívalo en Ajustes de iOS → Salud → HST Quest.", bundle: .hstLocalized, locale: .app)
            return .denied
        }
        let syncID = Self.workoutSyncID(cycle: cycle, sessionIndex: sessionIndex)
        if await exists(syncID: syncID, type: workoutType) {
            lastSuccessMessage = String(localized: "Entrenamiento ya presente en Apple Health, sin duplicar.", bundle: .hstLocalized, locale: .app)
            return .alreadyPresent
        }
        let duration = Self.estimatedDuration(totalSets: totalSets)
        let start = end.addingTimeInterval(-duration)
        let configuration = HKWorkoutConfiguration()
        configuration.activityType = .traditionalStrengthTraining
        configuration.locationType = .indoor
        let builder = HKWorkoutBuilder(
            healthStore: store, configuration: configuration, device: nil
        )
        do {
            try await builder.beginCollection(at: start)
            try await builder.addMetadata([
                HKMetadataKeyIndoorWorkout: true,
                HKMetadataKeySyncIdentifier: syncID,
                HKMetadataKeySyncVersion: 1,
            ])
            try await builder.endCollection(at: end)
            _ = try await builder.finishWorkout()
            statusMessage = nil
            lastSuccessMessage = String(localized: "Entrenamiento guardado en Apple Health.", bundle: .hstLocalized, locale: .app)
            return .saved
        } catch {
            statusMessage = String(localized: "No se pudo guardar el entrenamiento en Salud: \(error.localizedDescription)", bundle: .hstLocalized, locale: .app)
            return .failed(error.localizedDescription)
        }
        #else
        return .notConnected
        #endif
    }

    // MARK: - Lógica pura (con tests Swift)

    /// No reescribir el peso si Salud ya tiene el mismo valor
    /// (±0,05 kg) en las últimas 12 horas.
    nonisolated static func shouldWriteWeight(
        existingKg: Double?, existingDate: Date?, newKg: Double, now: Date
    ) -> Bool {
        guard let existingKg, let existingDate else { return true }
        let sameValue = abs(existingKg - newKg) < 0.05
        let recent = now.timeIntervalSince(existingDate) < 12 * 3600
            && existingDate <= now
        return !(sameValue && recent)
    }

    /// Duración estimada de la sesión: 4 minutos por serie (trabajo y
    /// descanso), entre 30 y 75 minutos.
    nonisolated static func estimatedDuration(totalSets: Int) -> TimeInterval {
        let minutes = min(75, max(30, totalSets * 4))
        return TimeInterval(minutes * 60)
    }

    nonisolated static func weightSyncID(kg: Double, date: Date) -> String {
        let day = ISO8601DateFormatter().string(from: date).prefix(10)
        return "hstquest-weight-\(day)-\(String(format: "%.1f", kg))"
    }

    /// Unidad elegida en Ajustes (caché local); el guardado en
    /// Salud sigue en kg, solo cambia el mensaje.
    nonisolated static var unit: WeightUnit {
        WeightUnit(rawValue: UserDefaults.standard.string(forKey: "hst-quest:weight-unit") ?? "kg") ?? .kg
    }

    nonisolated static var unitSymbol: String { unit.symbol }

    nonisolated static func fmt(_ kg: Double) -> String {
        let separator = AppLocale.code == "en" ? "." : ","
        return String(format: "%.1f", unit.displayValue(kg: kg))
            .replacingOccurrences(of: ".", with: separator)
    }

    nonisolated static func workoutSyncID(cycle: Int, sessionIndex: Int) -> String {
        "hstquest-workout-c\(cycle)-s\(sessionIndex)"
    }
}
