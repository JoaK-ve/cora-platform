/**
 * Vista previa web: sin ubicación real (la versión de Android está en tracking.native.ts).
 */
export type TrackingStatus = {
  permission: 'none' | 'foreground' | 'background';
  running: boolean;
  lastSentAt: string | null;
};

export const LOCATION_TASK = 'cora-location';

// Solo para capturas de la vista previa web: simula el estado que se ve en Android.
const mock = process.env.EXPO_PUBLIC_CORA_MOCK_TRACKING === '1';

export async function getTrackingStatus(): Promise<TrackingStatus> {
  return mock
    ? { permission: 'background', running: true, lastSentAt: new Date().toISOString() }
    : { permission: 'none', running: false, lastSentAt: null };
}
export async function startTracking(): Promise<TrackingStatus> {
  return getTrackingStatus();
}
export async function stopTracking(): Promise<void> {}
// Firmas iguales a tracking.native.ts (sin efecto en la web).
export async function reportNow(sos = false): Promise<void> {
  void sos;
}
export async function setSosMode(on: boolean): Promise<void> {
  void on;
}
export async function flushLocations(): Promise<boolean> {
  return true;
}
