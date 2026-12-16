/**
 * Widget SOS nativo de CORA Protegido (plugins/withSosWidget.cjs). Desde JS solo se refresca la
 * línea de estado, se comprueba si está colocado y se pide al lanzador que lo coloque.
 */
import { CoraAlarm } from '../../modules/cora-alarm';
import { readJson, writeJson } from '../backend/storage';
import { WIDGET_STATE_KEY, widgetStatus, type WidgetState } from './sos';

const isProtegido = process.env.EXPO_PUBLIC_CORA_APP === 'protegido';
const current = () => readJson<WidgetState>(WIDGET_STATE_KEY);

export async function updateWidget(patch: Partial<WidgetState>): Promise<void> {
  if (!isProtegido) return;
  const prev = current();
  const next: WidgetState = {
    location: patch.location ?? prev?.location ?? 'off',
    lastSosAt: patch.lastSosAt !== undefined ? patch.lastSosAt : (prev?.lastSosAt ?? null),
  };
  // Se envía siempre al widget aunque no haya cambiado: si se colocó después del último cambio,
  // solo así recibe su línea de estado (antes se quedaba con el texto por defecto).
  writeJson(WIDGET_STATE_KEY, next);
  try {
    CoraAlarm.widgetSetStatus(widgetStatus(next));
  } catch {
    // Sin módulo nativo (otra app): nada que refrescar.
  }
}

/** ¿Hay ya un widget SOS en la pantalla de inicio? */
export async function hasWidget(): Promise<boolean> {
  if (!isProtegido) return true;
  try {
    return CoraAlarm.widgetCount() > 0;
  } catch {
    return false;
  }
}

/** Pide al lanzador que coloque el widget (Android 8+). `false` si el lanzador no lo permite. */
export async function pinWidget(): Promise<boolean> {
  try {
    return CoraAlarm.widgetPin();
  } catch {
    return false;
  }
}

/** Diagnóstico visible: lo que Android dice del widget (ids, marca propia y último dibujo). */
export function widgetDiag(): string {
  try {
    return CoraAlarm.widgetDiag();
  } catch {
    return 'sin módulo nativo';
  }
}
