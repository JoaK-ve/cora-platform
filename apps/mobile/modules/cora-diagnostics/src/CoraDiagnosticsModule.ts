import { NativeModule, requireNativeModule } from 'expo';
import type {
  CaptureStatus,
  CoraDiagnosticsEvents,
  NativeEnvironment,
} from './CoraDiagnostics.types';

declare class CoraDiagnosticsModule extends NativeModule<CoraDiagnosticsEvents> {
  getEnvironment(): NativeEnvironment;
  getCaptureStatus(): CaptureStatus;
  startCapture(intervalSeconds: number): Promise<CaptureStatus>;
  stopCapture(): Promise<CaptureStatus>;
}

export default requireNativeModule<CoraDiagnosticsModule>('CoraDiagnostics');
