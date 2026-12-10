/**
 * Widget SOS de CORA Protegido (pantalla de inicio de Android).
 *
 * Un toque en el widget abre la app con este enlace; la app muestra una cuenta atrás de 5 s con
 * «Cancelar» y, si nadie cancela, envía el SOS por la misma cola que el botón grande.
 */
export const SOS_SCHEME = 'cora-protegido';
export const SOS_URI = `${SOS_SCHEME}://sos`;
export const WIDGET_NAME = 'CoraSos';
export const WIDGET_STATE_KEY = 'cora.widget';
/** 5 s en los APK reales; la CI puede alargarla (EXPO_PUBLIC_CORA_COUNTDOWN) para el emulador. */
export const COUNTDOWN_SECONDS = Number(process.env.EXPO_PUBLIC_CORA_COUNTDOWN) || 5;

/** Lo que el widget enseña debajo de «SOS». Lo guarda la app y lo lee el widget. */
export type WidgetState = { location: 'on' | 'partial' | 'off'; lastSosAt: string | null };

export function isSosLink(url: string | null | undefined): boolean {
  if (!url) return false;
  return /^cora-protegido:\/\/sos\/?(\?.*)?$/i.test(url.trim());
}

/** Texto de estado del widget, corto (cabe en un widget de 2×2). */
export function widgetStatus(state: WidgetState | null, now = new Date()): string {
  if (!state) return 'Abre CORA una vez';
  const loc =
    state.location === 'on'
      ? 'Ubicación activa'
      : state.location === 'partial'
        ? 'Ubicación solo con CORA abierta'
        : 'Ubicación desactivada';
  if (!state.lastSosAt) return loc;
  const at = new Date(state.lastSosAt);
  if (Number.isNaN(at.getTime())) return loc;
  const sameDay = at.toDateString() === now.toDateString();
  const hhmm = at.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
  const when = sameDay
    ? hhmm
    : `${at.toLocaleDateString('es-ES', { day: 'numeric', month: 'short' })} ${hhmm}`;
  return `${loc} · último SOS ${when}`;
}
