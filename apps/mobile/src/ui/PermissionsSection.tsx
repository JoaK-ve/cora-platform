import { Linking } from 'react-native';
import {
  summarizePermissions,
  type PermissionSnapshot,
  type PermissionState,
} from '../domain/permissions';
import { requestLocationWhileInUse, requestNotifications } from '../platform/androidPermissions';
import { Button, Note, Row, Section, type Tone } from './components';

const stateTone = (s: PermissionState): Tone =>
  s === 'concedido' ? 'ok' : s === 'denegado' ? 'error' : 'muted';

const stateText = (s: PermissionState): string =>
  s === 'concedido' ? 'Concedido' : s === 'denegado' ? 'Denegado' : 'No aplica';

export function PermissionsSection({
  snapshot,
  onChanged,
}: {
  snapshot: PermissionSnapshot | null;
  onChanged: () => void;
}) {
  if (!snapshot) {
    return (
      <Section title="Permisos (modo A)">
        <Note>Leyendo permisos…</Note>
      </Section>
    );
  }
  const summary = summarizePermissions(snapshot);
  const locationText =
    summary.locationAccess === 'PRECISA'
      ? 'Precisa, mientras se usa'
      : summary.locationAccess === 'APROXIMADA'
        ? 'Solo aproximada'
        : 'Sin permiso';

  return (
    <Section title="Permisos (modo A)">
      <Row
        label="Ubicación"
        value={locationText}
        tone={
          summary.locationAccess === 'PRECISA'
            ? 'ok'
            : summary.locationAccess === 'APROXIMADA'
              ? 'warn'
              : 'error'
        }
      />
      <Row
        label="Ubicación precisa"
        value={stateText(snapshot.preciseLocation)}
        tone={stateTone(snapshot.preciseLocation)}
      />
      <Row
        label="Ubicación aproximada"
        value={stateText(snapshot.approximateLocation)}
        tone={stateTone(snapshot.approximateLocation)}
      />
      <Row
        label="Notificaciones"
        value={stateText(snapshot.notifications)}
        tone={stateTone(snapshot.notifications)}
      />
      <Row label="Ubicación en segundo plano" value="No se solicita (A-05)" tone="muted" />
      {summary.issues.map((issue) => (
        <Note key={issue} tone="warn">
          {issue}
        </Note>
      ))}
      <Button
        title="Pedir ubicación «mientras se usa»"
        onPress={() => void requestLocationWhileInUse().finally(onChanged)}
      />
      {snapshot.notifications !== 'no_aplica' && (
        <Button
          title="Pedir notificaciones"
          onPress={() => void requestNotifications().finally(onChanged)}
        />
      )}
      <Button
        title="Abrir ajustes de la app"
        variant="secondary"
        onPress={() => void Linking.openSettings()}
      />
      <Note>
        Si Android ya no muestra el diálogo (denegado dos veces), cambia el permiso desde los
        ajustes de la app. El estado se vuelve a leer al regresar.
      </Note>
    </Section>
  );
}
