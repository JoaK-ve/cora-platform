/** Vista previa web: no hay widget de pantalla de inicio. */
import type { WidgetState } from './sos';

export async function updateWidget(patch: Partial<WidgetState>): Promise<void> {
  void patch;
}

export async function hasWidget(): Promise<boolean> {
  return false;
}

export async function pinWidget(): Promise<boolean> {
  return false;
}

export function widgetDiag(): string {
  return 'solo en Android';
}
