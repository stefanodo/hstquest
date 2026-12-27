import Foundation
#if canImport(HealthKit)
import HealthKit
#endif

/// Apple Health previsto en la arquitectura: peso corporal y
/// entrenamiento completado. A diferencia de Sign in with Apple, la
/// capability de HealthKit sí puede firmarse con cuenta gratuita, así
/// que se podrá probar en el iPhone antes de pagar: basta añadirla en
/// Signing & Capabilities y declarar los textos de uso en Info.plist.
/// Nada se pide al usuario hasta que la función se active en la UI, y la
/// app funciona igual si deniega el permiso.
@MainActor
final class HealthKitManager {
    #if canImport(HealthKit)
    private let store = HKHealthStore()
    var isAvailable: Bool { HKHealthStore.isHealthDataAvailable() }
    #else
    var isAvailable: Bool { false }
    #endif
}
