/**
 * Widget SOS en Android: registra el manejador (Android lo despierta para dibujarlo) y ofrece
 * `updateWidget` para que la app refresque la línea de estado.
 */
import {
  getWidgetInfo,
  registerWidgetTaskHandler,
  requestPinWidget,
  requestWidgetUpdate,
} from 'react-native-android-widget';

import { readJson, writeJson } from '../backend/storage';
import { SosWidget } from './SosWidget';
import { WIDGET_NAME, WIDGET_STATE_KEY, type WidgetState } from './sos';

const current = () => readJson<WidgetState>(WIDGET_STATE_KEY);

if (process.env.EXPO_PUBLIC_CORA_APP === 'protegido') {
  registerWidgetTaskHandler(async ({ widgetAction, renderWidget }) => {
    if (widgetAction === 'WIDGET_DELETED') return;
    renderWidget(<SosWidget state={current()} />);
  });
}

export async function updateWidget(patch: Partial<WidgetState>): Promise<void> {
  if (process.env.EXPO_PUBLIC_CORA_APP !== 'protegido') return;
  const prev = current();
  const next: WidgetState = {
    location: patch.location ?? prev?.location ?? 'off',
    lastSosAt: patch.lastSosAt !== undefined ? patch.lastSosAt : (prev?.lastSosAt ?? null),
  };
  if (prev && prev.location === next.location && prev.lastSosAt === next.lastSosAt) return;
  writeJson(WIDGET_STATE_KEY, next);
  try {
    await requestWidgetUpdate({
      widgetName: WIDGET_NAME,
      renderWidget: () => <SosWidget state={next} />,
    });
  } catch {
    // Sin widget en la pantalla de inicio: no hay nada que refrescar.
  }
}

/** ¿Hay ya un widget SOS en la pantalla de inicio? */
export async function hasWidget(): Promise<boolean> {
  try {
    return (await getWidgetInfo(WIDGET_NAME)).length > 0;
  } catch {
    return false;
  }
}

/** Pide al launcher que coloque el widget (Android 8+). `false` si el launcher no lo permite. */
export async function pinWidget(): Promise<boolean> {
  try {
    return await requestPinWidget({ widgetName: WIDGET_NAME });
  } catch {
    return false;
  }
}
