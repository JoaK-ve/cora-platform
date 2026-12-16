import { NativeModule, requireNativeModule } from 'expo';
import type {
  CaptureStatus,
  CoraDiagnosticsEvents,
  NativeEnvironment,
  SosEvent,
  SosSummary,
  StoredSession,
} from './CoraDiagnostics.types';

declare class CoraDiagnosticsModule extends NativeModule<CoraDiagnosticsEvents> {
  getEnvironment(): NativeEnvironment;
  getCaptureStatus(): CaptureStatus;
  startCapture(intervalSeconds: number): Promise<CaptureStatus>;
  stopCapture(): Promise<CaptureStatus>;
  getRecentSessions(limit: number): Promise<StoredSession[]>;
  createTestSos(simulated: boolean): Promise<SosEvent>;
  listSosEvents(): Promise<SosEvent[]>;
  getSosSummary(): Promise<SosSummary>;
}

export default requireNativeModule<CoraDiagnosticsModule>('CoraDiagnostics');
