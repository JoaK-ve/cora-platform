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
export async function reportNow(): Promise<void> {}
export async function flushLocations(): Promise<boolean> {
  return true;
}
