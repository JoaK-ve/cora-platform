import { Platform } from 'react-native';
import appConfig from '../../app.json';

/** Datos del dispositivo para el registro de pruebas. Sin identificadores del participante. */
export interface DeviceInfo {
  readonly manufacturer: string;
  readonly brand: string;
  readonly model: string;
  readonly androidRelease: string;
  readonly apiLevel: number | null;
  readonly appVersion: string;
}

export function readDeviceInfo(): DeviceInfo {
  const constants = Platform.OS === 'android' ? Platform.constants : undefined;
  return {
    manufacturer: constants?.Manufacturer ?? 'desconocido',
    brand: constants?.Brand ?? 'desconocido',
    model: constants?.Model ?? 'desconocido',
    androidRelease: constants?.Release ?? 'desconocido',
    apiLevel: typeof Platform.Version === 'number' ? Platform.Version : null,
    appVersion: appConfig.expo.version,
  };
}
