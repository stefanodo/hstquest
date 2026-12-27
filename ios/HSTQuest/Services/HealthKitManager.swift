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
    private(set) var isRequesting = false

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
        guard isAvailable else { return "No disponible en este dispositivo." }
        if let statusMessage { return statusMessage }
        return isConnected
            ? "Conectado: peso y entrenamientos se guardan en Salud."
            : "Sin conectar. Tu peso se registra a mano, como en la web."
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
                statusMessage = "Permiso denegado. Puedes activarlo en Ajustes de iOS → Salud → HST Quest; la app sigue funcionando con registro manual."
                return
            }
            isConnected = true
            statusMessage = nil
            await refreshLatestWeight()
        } catch {
            isConnected = false
            statusMessage = "No se pudo conectar con Salud: \(error.localizedDescription)"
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
    }

    /// Lee el último peso de Salud para precargar el campo de Héroe.
    /// Sin conexión no lee nada; si la lectura fue denegada, Salud
    /// devuelve vacío y la app sigue con el registro manual.
    func refreshLatestWeight() async {
        #if canImport(HealthKit)
        guard isAvailable, isConnected else { return }
        let sort = NSSortDescriptor(key: HKSampleSortIdentifierEndDate, ascending: false)
        let query = HKSampleQuery(
            sampleType: bodyMassType, predicate: nil, limit: 1,
            sortDescriptors: [sort]
        ) { [weak self] _, samples, _ in
            let sample = samples?.first as? HKQuantitySample
            Task { @MainActor in
                self?.latestWeightKg = sample?.quantity.doubleValue(for: .gramUnit(with: .kilo))
                self?.latestWeightDate = sample?.endDate
            }
        }
        store.execute(query)
        #endif
    }

    /// Escribe el peso registrado en la app, sin duplicar: si Salud ya
    /// tiene el mismo valor en las últimas 12 horas (báscula u otra
    /// app), no se añade otra muestra.
    func saveWeight(kg: Double, date: Date = Date()) async {
        #if canImport(HealthKit)
        guard isAvailable, isConnected, kg > 0 else { return }
        guard store.authorizationStatus(for: bodyMassType) == .sharingAuthorized else { return }
        await refreshLatestWeight()
        if !Self.shouldWriteWeight(
            existingKg: latestWeightKg, existingDate: latestWeightDate,
            newKg: kg, now: date
        ) { return }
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
        } catch {
            statusMessage = "No se pudo guardar el peso en Salud: \(error.localizedDescription)"
        }
        #endif
    }

    /// Escribe el entrenamiento al completar una sesión: fuerza
    /// tradicional en interior, con duración estimada por series (la
    /// app no cronometra la sesión) e identificador de sincronización
    /// por ciclo y sesión, para no duplicarlo si se reintenta.
    func saveWorkout(cycle: Int, sessionIndex: Int, totalSets: Int, end: Date = Date()) async {
        #if canImport(HealthKit)
        guard isAvailable, isConnected else { return }
        guard store.authorizationStatus(for: workoutType) == .sharingAuthorized else { return }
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
                HKMetadataKeySyncIdentifier: Self.workoutSyncID(cycle: cycle, sessionIndex: sessionIndex),
                HKMetadataKeySyncVersion: 1,
            ])
            try await builder.endCollection(at: end)
            _ = try await builder.finishWorkout()
        } catch {
            statusMessage = "No se pudo guardar el entrenamiento en Salud: \(error.localizedDescription)"
        }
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

    nonisolated static func workoutSyncID(cycle: Int, sessionIndex: Int) -> String {
        "hstquest-workout-c\(cycle)-s\(sessionIndex)"
    }
}
