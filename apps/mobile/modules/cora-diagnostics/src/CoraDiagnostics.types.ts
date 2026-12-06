/** Tipos del puente nativo. Ningún tipo contiene coordenadas reales (A-04). */

export type ServiceState = 'DETENIDO' | 'INICIANDO' | 'ACTIVO' | 'DETENIENDO';
export type StopReason = 'USUARIO' | 'PERMISO_RETIRADO' | 'FALLO_AL_INICIAR' | 'SISTEMA';
export type PermissionLevel = 'PRECISA' | 'APROXIMADA' | 'NINGUNO';
export type ProviderCategory = 'FUSED' | 'GPS' | 'NETWORK' | 'OTHER';
export type SampleSource = 'REAL' | 'SIMULADA';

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
