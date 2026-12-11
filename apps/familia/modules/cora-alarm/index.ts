/**
 * SOS a pantalla completa (módulo nativo propio, solo Android). En la web o si el módulo no está
 * en la compilación, todo es un no-op y queda el aviso push normal.
 */
import { requireOptionalNativeModule } from 'expo';

type Native = {
  show(alertId: string, title: string, body: string): void;
  dismiss(alertId: string): void;
  canFullScreen(): boolean;
  openFullScreenSettings(): void;
  ignoresBatteryOptimizations(): boolean;
  requestIgnoreBatteryOptimizations(): void;
  manufacturer(): string;
  widgetCount(): number;
  widgetPin(): boolean;
  widgetSetStatus(status: string): void;
  openAutostartSettings(): boolean;
  canOverlay(): boolean;
  openOverlaySettings(): void;
  alarmLog(): string;
  note(msg: string): void;
  testAlarm(seconds: number): void;
  widgetDiag(): string;
};

const native = requireOptionalNativeModule<Native>('CoraAlarm');

export const CoraAlarm = {
  available: native !== null,
  show: (alertId: string, title: string, body: string) => native?.show(alertId, title, body),
  dismiss: (alertId: string) => native?.dismiss(alertId),
  canFullScreen: () => native?.canFullScreen() ?? true,
  openFullScreenSettings: () => native?.openFullScreenSettings(),
  ignoresBatteryOptimizations: () => native?.ignoresBatteryOptimizations() ?? true,
  requestIgnoreBatteryOptimizations: () => native?.requestIgnoreBatteryOptimizations(),
  manufacturer: () => native?.manufacturer() ?? '',
  widgetCount: () => native?.widgetCount() ?? 0,
  widgetPin: () => native?.widgetPin() ?? false,
  widgetSetStatus: (status: string) => native?.widgetSetStatus(status),
  openAutostartSettings: () => native?.openAutostartSettings() ?? false,
  canOverlay: () => native?.canOverlay() ?? true,
  openOverlaySettings: () => native?.openOverlaySettings(),
  alarmLog: () => native?.alarmLog() ?? 'módulo nativo no disponible',
  note: (msg: string) => native?.note(msg),
  testAlarm: (seconds: number) => native?.testAlarm(seconds),
  widgetDiag: () => native?.widgetDiag() ?? 'módulo nativo no disponible',
};
