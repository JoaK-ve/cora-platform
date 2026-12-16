/** Tipos del puente nativo. Ningún tipo contiene coordenadas reales (A-04). */

export type ServiceState = 'DETENIDO' | 'INICIANDO' | 'ACTIVO' | 'DETENIENDO';
export type StopReason = 'USUARIO' | 'PERMISO_RETIRADO' | 'FALLO_AL_INICIAR' | 'SISTEMA';
export type PermissionLevel = 'PRECISA' | 'APROXIMADA' | 'NINGUNO';
export type ProviderCategory = 'FUSED' | 'GPS' | 'NETWORK' | 'OTHER';
export type SampleSource = 'REAL' | 'SIMULADA';
/**
 * Hasta qué instante se cuentan las muestras esperadas de una sesión (P-2/P-3):
 * ahora (en marcha), la parada registrada, o la última muestra (fin real desconocido).
 */
export type SessionTimeBasis = 'HASTA_AHORA' | 'HASTA_FIN_REGISTRADO' | 'HASTA_ULTIMA_MUESTRA';

export interface LastSample {
  readonly agoMs: number;
  readonly accuracyBucketM: number | null;
  readonly provider: ProviderCategory;
  readonly source: SampleSource;
}

export interface CaptureSession {
  readonly id: string;
  readonly intervalMs: number;
  readonly elapsedMs: number;
  readonly timeBasis: SessionTimeBasis;
  readonly permissionLevelAtStart: PermissionLevel;
  readonly expectedSamples: number;
  readonly receivedSamples: number;
  readonly receivedPercent: number | null;
  readonly gapCount: number;
  readonly maxGapMs: number;
  readonly inGapNow: boolean;
  readonly simulatedSamples: number;
  readonly lastSample: LastSample | null;
}

export interface CaptureStatus {
  readonly state: ServiceState;
  readonly lastStopReason: StopReason | null;
  readonly lastError: string | null;
  readonly permissionLevel: PermissionLevel;
  readonly locationAvailable: boolean | null;
  readonly session: CaptureSession | null;
  readonly serviceRegisteredWithSystem: boolean;
  readonly locationServicesEnabled: boolean;
  readonly notificationsEnabled: boolean;
  readonly persistenceError: string | null;
}

export interface NativeEnvironment {
  readonly manufacturer: string;
  readonly brand: string;
  readonly model: string;
  readonly androidRelease: string;
  readonly sdkInt: number;
  readonly buildDisplay: string;
  readonly appVersion: string;
  readonly bootCount: number | null;
  readonly locationServicesEnabled: boolean;
  readonly notificationsEnabled: boolean;
  readonly ignoringBatteryOptimizations: boolean;
  readonly permissionLevel: PermissionLevel;
}

export interface CaptureChangeEvent {
  readonly kind: 'state' | 'sample';
}

export type CoraDiagnosticsEvents = {
  onCaptureChange: (event: CaptureChangeEvent) => void;
};

// --- Persistencia (Entrega 3) ---

export type SessionOutcome = 'EN_CURSO' | 'INTERRUMPIDA' | 'DESCONOCIDO' | StopReason;

export interface StoredSession {
  readonly id: string;
  readonly intervalMs: number;
  readonly permissionLevel: PermissionLevel;
  readonly outcome: SessionOutcome;
  readonly knownDurationMs: number;
  readonly timeBasis: SessionTimeBasis;
  /** Hace cuánto se detuvo (P-5); null si no se detuvo en este arranque de la app. */
  readonly stoppedAgoMs: number | null;
  readonly receivedSamples: number;
  readonly expectedSamples: number;
  readonly receivedPercent: number | null;
  readonly gapCount: number;
  readonly maxGapMs: number;
}

export type SosState = 'LOCAL' | 'PENDIENTE' | 'ENVIANDO' | 'RECIBIDO_SERVIDOR' | 'FALLIDO';

/** Solo puntos del conjunto ficticio (mar abierto). Nunca coordenadas reales. */
export interface SimulatedPoint {
  readonly id: string;
  readonly label: string;
  readonly latitude: number;
  readonly longitude: number;
}

export interface SosPayloadView {
  readonly hadPosition: boolean;
  readonly accuracyBucketM: number | null;
  readonly positionAgeMs: number | null;
  readonly simulated: SimulatedPoint | null;
}

export interface SosEvent {
  readonly id: string;
  readonly idempotencyKey: string;
  readonly state: SosState;
  readonly antiguo: boolean;
  readonly test: boolean;
  readonly createdAtDeviceMs: number;
  readonly ageMs: number | null;
  readonly createdBootCount: number | null;
  readonly attempts: number;
  readonly lastErrorCode: string | null;
  readonly serverReceivedAt: string | null;
  readonly stateChanges: number;
  readonly payloadReadable: boolean;
  readonly payload: SosPayloadView | null;
}

export interface SosSummary {
  readonly total: number;
  readonly byState: Record<SosState, number>;
  readonly antiguos: number;
  readonly transmissionEnabled: boolean;
  readonly transmissionBlockedReason: string | null;
  readonly keyProtection: string;
}
