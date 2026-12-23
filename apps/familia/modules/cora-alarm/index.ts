/**
 * SOS a pantalla completa (módulo nativo propio, solo Android). En la web o si el módulo no está
 * en la compilación, todo es un no-op y queda el aviso push normal.
 */
import { requireOptionalNativeModule } from 'expo';

type Native = {
  show(alertId: string, title: string, body: string, personId: string | null): void;
  saveAvatar(personId: string, base64: string | null): void;
  openMiuiPermissions(): boolean;
  openAppSettings(): void;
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
  setSignedOut(value: boolean): void;
  testAlarm(seconds: number, personId: string | null): void;
  widgetDiag(): string;
  medSetAll(json: string): void;
  medAnswer(slot: string): void;
  medAnswers(): string;
  medAnswerDone(slot: string, recorded: boolean): void;
  medClear(): void;
  medDiag(): string;
};

const native = requireOptionalNativeModule<Native>('CoraAlarm');

export const CoraAlarm = {
  available: native !== null,
  show: (alertId: string, title: string, body: string, personId?: string | null) =>
    native?.show(alertId, title, body, personId ?? null),
  saveAvatar: (personId: string, base64: string | null) => native?.saveAvatar(personId, base64),
  openMiuiPermissions: () => native?.openMiuiPermissions() ?? false,
  openAppSettings: () => native?.openAppSettings(),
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
  /** Con la sesión cerrada, el código nativo descarta los avisos que aún lleguen (0.10.0). */
  setSignedOut: (value: boolean) => native?.setSignedOut(value),
  testAlarm: (seconds: number, personId?: string | null) =>
    native?.testAlarm(seconds, personId ?? null),
  widgetDiag: () => native?.widgetDiag() ?? 'módulo nativo no disponible',
  /** Medicación (0.9.0): pautas del servidor → alarmas del propio móvil. */
  medSetAll: (json: string) => native?.medSetAll(json),
  medAnswer: (slot: string) => native?.medAnswer(slot),
  /** Confirmaciones sin enviar: {"YYYY-MM-DD HH:MM": ms}. */
  medAnswers: () => native?.medAnswers() ?? '{}',
  medAnswerDone: (slot: string, recorded: boolean) => native?.medAnswerDone(slot, recorded),
  medClear: () => native?.medClear(),
  medDiag: () => native?.medDiag() ?? 'módulo nativo no disponible',
};
