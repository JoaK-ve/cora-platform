import { useCallback, useEffect, useState } from 'react';
import { AppState, StyleSheet, View } from 'react-native';

import { CoraAlarm } from '../../../../modules/cora-alarm';
import type { Client } from '../../../backend/api';
import { shortTime, takenLabel, type MedsForDevice } from '../../../domain/medication';
import { confirmDose, syncMedications } from '../../../meds/medSync';
import { colors, radius, shadow, space, type } from '../../../theme/tokens';
import { Button } from '../../../ui/forms';
import { AppText } from '../../../ui/primitives';

export const medDiag = () => CoraAlarm.medDiag();

/**
 * Medicación en la pantalla de inicio de Protegido (0.9.0): solo aparece si hay una toma sin
 * confirmar (por si se cerró la pantalla grande). De paso pone al día las alarmas del móvil.
 */
export function MedicationCard({ client, deviceId }: { client: Client; deviceId: string }) {
  const [pending, setPending] = useState<MedsForDevice['pending']>([]);
  const [sending, setSending] = useState(false);
  const [failed, setFailed] = useState(false);
  const check = useCallback(async () => {
    setPending((await syncMedications(client, deviceId)).pending);
  }, [client, deviceId]);
  useEffect(() => {
    const run = () => void check().catch(() => undefined);
    run();
    const id = setInterval(run, 30_000);
    const app = AppState.addEventListener('change', (st) => st === 'active' && run());
    return () => {
      clearInterval(id);
      app.remove();
    };
  }, [check]);

  const dose = pending[0];
  if (!dose) return null;
  const confirm = async () => {
    setSending(true);
    setFailed(false);
    try {
      await confirmDose(client, deviceId, dose.slot);
      setPending((p) => p.filter((x) => x.slot !== dose.slot));
      await check().catch(() => undefined);
    } catch {
      setFailed(true);
    }
    setSending(false);
  };
  return (
    <View style={[styles.card, shadow.card]} testID="med-card">
      <AppText style={type.large.title}>
        {`Tu medicación de las ${shortTime(dose.slot.slice(11))}`}
      </AppText>
      {dose.items.map((i, k) => (
        <AppText key={k} style={type.large.body}>
          {i.dose ? `${i.name} · ${i.dose}` : i.name}
        </AppText>
      ))}
      <Button
        label={takenLabel(dose.items.length)}
        kind="ok"
        testID="med-taken"
        disabled={sending}
        onPress={() => void confirm()}
      />
      {failed && (
        <AppText variant="body" color={colors.amberText}>
          Apuntado en este móvil. Se lo diremos a tu familia cuando haya conexión.
        </AppText>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    marginVertical: space.lg,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: space.lg,
    gap: space.md,
  },
});
