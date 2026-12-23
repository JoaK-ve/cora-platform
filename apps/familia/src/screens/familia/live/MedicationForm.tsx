import { useCallback, useEffect, useState } from 'react';
import { BackHandler, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import type { Client } from '../../../backend/api';
import { errorMessage } from '../../../backend/labels';
import {
  addDays,
  buttonDate,
  daySpan,
  foreverText,
  isPaused,
  lastDose,
  longDate,
  MAX_TIMES,
  shortTime,
  type Medication,
} from '../../../domain/medication';
import { ALL_DAYS, DAY_LONG, DAY_SHORT, hasDay, toggleDay } from '../../../domain/wellbeing';
import { colors, font, radius, space, touch } from '../../../theme/tokens';
import { Chips } from '../../../ui/Chips';
import { DateSheet } from '../../../ui/DateSheet';
import { Button, ErrorText } from '../../../ui/forms';
import { Icon } from '../../../ui/Icon';
import { AppText } from '../../../ui/primitives';
import { TimeSheet } from '../../../ui/TimeSheet';

/** Qué abre el formulario: medicina nueva (med null), cambiar una o repetir un tratamiento. */
export type MedFormRequest = { med: Medication | null; repeat: boolean; today: string };

const LENGTHS = [5, 7, 10, 14];
const MAX_ITEMS = 10;
type Item = { name: string; dose: string };
type SheetState = { kind: 'time'; index: number | null } | { kind: 'start' | 'end' } | null;

/**
 * Formulario de medicación a pantalla completa (0.10.0, mockups aprobados el 23/12): varias
 * medicinas a la misma hora, horas con reloj y «De por vida» o «Tratamiento» con fecha de fin.
 */
export function MedicationForm({
  client,
  personId,
  request,
  onClose,
}: {
  client: Client;
  personId: string;
  request: MedFormRequest;
  /** `changed`: algo se guardó y la lista tiene que volver a leerse. */
  onClose: (changed: boolean) => void;
}) {
  const { med, repeat, today } = request;
  const span = med?.starts_on && med.ends_on ? daySpan(med.starts_on, med.ends_on) : null;
  const [items, setItems] = useState<Item[]>([{ name: med?.name ?? '', dose: med?.dose ?? '' }]);
  const [times, setTimes] = useState<string[]>(med?.times.map((t) => t.slice(0, 5)) ?? []);
  const [days, setDays] = useState(med?.days ?? ALL_DAYS);
  const [treatment, setTreatment] = useState(span !== null);
  const [starts, setStarts] = useState(repeat ? today : (med?.starts_on ?? today));
  const [ends, setEnds] = useState(
    repeat ? addDays(today, (span ?? 7) - 1) : (med?.ends_on ?? addDays(today, 6)),
  );
  const [sheet, setSheet] = useState<SheetState>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const closeSheet = useCallback(() => setSheet(null), []);
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      onClose(false);
      return true;
    });
    return () => sub.remove();
  }, [onClose]);

  const total = daySpan(starts, ends);
  const last = lastDose(days, times, starts, ends);
  const filled = items.filter((i) => i.name.trim() || i.dose.trim());
  const count = Math.max(1, filled.length);

  const setItem = (k: number, patch: Partial<Item>) => {
    setError(null);
    setItems((list) => list.map((it, i) => (i === k ? { ...it, ...patch } : it)));
  };
  const run = async (fn: () => Promise<unknown>) => {
    setError(null);
    setBusy(true);
    try {
      await fn();
      onClose(true);
    } catch (e) {
      setError(errorMessage(e));
      setBusy(false);
    }
  };
  const save = () => {
    if (filled.length === 0 || filled.some((i) => !i.name.trim()))
      return setError('Escribe el nombre de la medicina.');
    if (times.length === 0) return setError('Añade al menos una hora.');
    if (days === 0) return setError('Elige al menos un día.');
    if (treatment && ends < today) return setError('La fecha en que termina ya ha pasado.');
    if (treatment && !last)
      return setError('Ninguno de los días elegidos cae dentro del tratamiento.');
    void run(() =>
      client.rpc('save_medications', {
        p_protected_person_id: personId,
        p_id: med?.id ?? null,
        p_items: filled.map((i) => ({ name: i.name.trim(), dose: i.dose.trim() })),
        p_times: times,
        p_days: days,
        p_starts_on: treatment ? starts : null,
        p_ends_on: treatment ? ends : null,
        // Al cambiar se queda como estaba; al repetir, encendida.
        p_enabled: med && !repeat ? null : true,
      }),
    );
  };
  const act = (action: 'pause' | 'delete', until: string | null = null) =>
    med &&
    void run(() =>
      client.rpc('set_medication_state', { p_id: med.id, p_action: action, p_until: until }),
    );
  const paused = med ? isPaused(med, today) : false;
  const title = repeat ? 'Repetir tratamiento' : med ? 'Cambiar medicación' : 'Nueva medicación';

  return (
    <View style={styles.root} testID="med-form">
      <SafeAreaView
        style={{ flex: 1 }}
        edges={['top', 'bottom']}
        // Con el reloj abierto, lo de detrás no existe para el lector de pantalla.
        importantForAccessibility={sheet ? 'no-hide-descendants' : 'auto'}
      >
        <View style={styles.header}>
          <Pressable
            onPress={() => onClose(false)}
            style={styles.back}
            accessibilityRole="button"
            accessibilityLabel="Volver"
            testID="med-back"
          >
            <Icon name="chevron-left" size={26} strokeWidth={2.6} />
          </Pressable>
          <AppText variant="title">{title}</AppText>
        </View>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Section label="¿Qué toma? (nombre y cuánta)">
            {items.map((it, k) => (
              <View key={k} style={styles.item}>
                <TextInput
                  value={it.name}
                  onChangeText={(v) => setItem(k, { name: v.slice(0, 60) })}
                  placeholder="Tensión"
                  placeholderTextColor={colors.textSubtle}
                  autoCapitalize="sentences"
                  autoCorrect={false}
                  accessibilityLabel="Nombre de la medicina"
                  testID={`med-name-${k}`}
                  style={[styles.input, { flex: 1.35 }]}
                />
                <View style={styles.sep} />
                <TextInput
                  value={it.dose}
                  onChangeText={(v) => setItem(k, { dose: v.slice(0, 60) })}
                  placeholder="1 pastilla"
                  placeholderTextColor={colors.textSubtle}
                  autoCorrect={false}
                  accessibilityLabel="Cuánta"
                  testID={`med-dose-${k}`}
                  style={[styles.input, { flex: 1 }]}
                />
                {items.length > 1 && (
                  <Pressable
                    onPress={() => setItems((l) => l.filter((_, i) => i !== k))}
                    style={styles.x}
                    accessibilityRole="button"
                    accessibilityLabel={`Quitar ${it.name || 'esta medicina'}`}
                    testID={`med-remove-${k}`}
                  >
                    <Icon name="close" size={16} color={colors.textMuted} />
                  </Pressable>
                )}
              </View>
            ))}
            {!med && items.length < MAX_ITEMS && (
              <SoftButton
                label="+ Otra a la misma hora"
                testID="med-more"
                onPress={() => setItems((l) => [...l, { name: '', dose: '' }])}
              />
            )}
          </Section>

          <Section label={items.length > 1 ? 'Horas (para todas)' : 'Horas'}>
            <View style={styles.wrap}>
              {times.map((t, k) => (
                <View key={t} style={styles.time}>
                  <Pressable
                    onPress={() => setSheet({ kind: 'time', index: k })}
                    style={styles.timeMain}
                    accessibilityRole="button"
                    accessibilityLabel={`${shortTime(t)}, cambiar la hora`}
                    testID={`med-time-${t}`}
                  >
                    <Icon name="clock" size={18} color={colors.turquoiseText} />
                    <AppText variant="heading">{shortTime(t)}</AppText>
                  </Pressable>
                  <Pressable
                    onPress={() => setTimes((l) => l.filter((x) => x !== t))}
                    style={styles.x}
                    accessibilityRole="button"
                    accessibilityLabel={`Quitar ${shortTime(t)}`}
                    testID={`med-time-remove-${t}`}
                  >
                    <Icon name="close" size={16} color={colors.textMuted} />
                  </Pressable>
                </View>
              ))}
              {times.length < MAX_TIMES && (
                <SoftButton
                  label="+ Añadir hora"
                  testID="med-add-time"
                  onPress={() => setSheet({ kind: 'time', index: null })}
                />
              )}
            </View>
          </Section>

          <Section label="Días">
            <Chips
              equal
              items={DAY_SHORT.map((d, i) => ({ key: i, label: d, a11y: DAY_LONG[i] }))}
              selected={(i) => hasDay(days, i)}
              onPick={(i) => setDays((d) => toggleDay(d, i))}
              testPrefix="med-day"
            />
          </Section>

          <Section label="¿Hasta cuándo?">
            <View style={styles.segment}>
              {[false, true].map((v) => (
                <Pressable
                  key={String(v)}
                  onPress={() => setTreatment(v)}
                  style={[styles.option, treatment === v && styles.optionOn]}
                  accessibilityRole="button"
                  accessibilityState={{ selected: treatment === v }}
                  testID={v ? 'med-treatment' : 'med-forever'}
                >
                  <AppText
                    variant="heading"
                    color={treatment === v ? colors.text : colors.textMuted}
                  >
                    {v ? 'Tratamiento' : 'De por vida'}
                  </AppText>
                </Pressable>
              ))}
            </View>
          </Section>

          {treatment ? (
            <>
              <Section label="¿Cuántos días?">
                <View style={styles.wrap}>
                  {LENGTHS.map((n) => (
                    <LengthChip
                      key={n}
                      label={String(n)}
                      on={total === n}
                      onPress={() => setEnds(addDays(starts, n - 1))}
                    />
                  ))}
                  <LengthChip
                    label="Otro"
                    on={!LENGTHS.includes(total)}
                    onPress={() => setSheet({ kind: 'end' })}
                  />
                </View>
              </Section>
              <View style={styles.dates}>
                <DateButton
                  label="Empieza"
                  value={buttonDate(starts, today)}
                  testID="med-start"
                  onPress={() => setSheet({ kind: 'start' })}
                />
                <DateButton
                  label="Termina"
                  value={buttonDate(ends, today)}
                  testID="med-end"
                  onPress={() => setSheet({ kind: 'end' })}
                />
              </View>
              {last && (
                <View style={styles.note} testID="med-last-dose">
                  <AppText variant="body">
                    Última toma: {longDate(last.date)} a las {shortTime(last.time)}.{' '}
                    <AppText style={{ fontFamily: font.extrabold }}>Después se apaga sola.</AppText>
                  </AppText>
                </View>
              )}
            </>
          ) : (
            count === 1 &&
            days > 0 && (
              <AppText variant="body" color={colors.textMuted}>
                {foreverText(days)}
              </AppText>
            )
          )}
          {count > 1 && (
            <AppText variant="body" color={colors.textMuted}>
              {`Sonará un solo aviso con ${count === 2 ? 'las dos' : 'todas'}. Después puedes cambiar o apagar cada una por separado.`}
            </AppText>
          )}
          <AppText variant="caption" color={colors.textMuted}>
            Copia la pauta de su receta. CORA solo recuerda; no aconseja dosis.
          </AppText>
          {med && !repeat && (
            <Button
              label={paused ? 'Quitar pausa' : 'Pausar hasta mañana'}
              kind="secondary"
              testID="med-pause"
              disabled={busy}
              onPress={() => act('pause', paused ? null : addDays(today, 1))}
            />
          )}
          {med && (
            <Button
              label={confirmDelete ? 'Sí, borrar esta medicina' : 'Borrar'}
              kind={confirmDelete ? 'urgent' : 'secondary'}
              testID="med-delete"
              disabled={busy}
              onPress={() => (confirmDelete ? act('delete') : setConfirmDelete(true))}
            />
          )}
        </ScrollView>
        <View style={styles.footer}>
          <ErrorText>{error}</ErrorText>
          <Button
            label={count > 1 ? `Guardar ${count} medicinas` : 'Guardar'}
            testID="med-save"
            disabled={busy}
            onPress={save}
          />
        </View>
      </SafeAreaView>
      {sheet?.kind === 'time' && (
        <TimeSheet
          initial={
            (sheet.index === null ? undefined : times[sheet.index]) ??
            (times.includes('09:00') ? '21:00' : '09:00')
          }
          confirmLabel={sheet.index === null ? 'Añadir' : 'Cambiar'}
          onClose={closeSheet}
          onPick={(t) => {
            setError(null);
            setTimes((l) => [...new Set([...l.filter((_, i) => i !== sheet.index), t])].sort());
            closeSheet();
          }}
        />
      )}
      {sheet?.kind === 'start' && (
        <DateSheet
          title="¿Cuándo empieza?"
          value={starts}
          min={starts < today ? starts : today}
          max={addDays(today, 60)}
          onClose={closeSheet}
          onPick={(d) => {
            // Se mantiene la duración elegida.
            setStarts(d);
            setEnds(addDays(d, total - 1));
            closeSheet();
          }}
        />
      )}
      {sheet?.kind === 'end' && (
        <DateSheet
          title="¿Cuándo termina?"
          value={ends}
          min={starts > today ? starts : today}
          max={addDays(starts, 365)}
          onClose={closeSheet}
          onPick={(d) => {
            setEnds(d);
            closeSheet();
          }}
        />
      )}
    </View>
  );
}

function Section({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View style={{ gap: space.sm }}>
      <AppText variant="caption" color={colors.textMuted}>
        {label}
      </AppText>
      {children}
    </View>
  );
}

function SoftButton({
  label,
  testID,
  onPress,
}: {
  label: string;
  testID: string;
  onPress: () => void;
}) {
  return (
    <Pressable onPress={onPress} style={styles.soft} accessibilityRole="button" testID={testID}>
      <AppText variant="heading" color={colors.turquoiseText}>
        {label}
      </AppText>
    </Pressable>
  );
}

function LengthChip({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      style={[styles.length, on && styles.lengthOn]}
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      testID={`med-length-${label}`}
    >
      <AppText variant="heading" color={on ? colors.surface : colors.text}>
        {label}
      </AppText>
    </Pressable>
  );
}

function DateButton({
  label,
  value,
  testID,
  onPress,
}: {
  label: string;
  value: string;
  testID: string;
  onPress: () => void;
}) {
  return (
    <View style={{ flex: 1, gap: space.sm }}>
      <AppText variant="caption" color={colors.textMuted}>
        {label}
      </AppText>
      <Pressable
        onPress={onPress}
        style={styles.date}
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${value}`}
        testID={testID}
      >
        <AppText variant="body" style={{ flex: 1 }} numberOfLines={1}>
          {value}
        </AppText>
        <Icon name="calendar" size={20} color={colors.turquoiseText} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { ...StyleSheet.absoluteFill, backgroundColor: colors.ivory },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: space.sm,
    minHeight: 56,
  },
  back: { width: 44, height: 48, alignItems: 'center', justifyContent: 'center' },
  content: { paddingHorizontal: space.xl, paddingBottom: space.xl, gap: space.lg },
  footer: {
    paddingHorizontal: space.xl,
    paddingVertical: space.md,
    gap: space.sm,
    backgroundColor: colors.ivory,
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 52,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  input: {
    minWidth: 0,
    minHeight: 50,
    paddingHorizontal: space.md,
    fontFamily: font.semibold,
    fontSize: 16,
    color: colors.text,
  },
  sep: { width: 1, alignSelf: 'stretch', backgroundColor: colors.border },
  x: { width: 40, height: 46, alignItems: 'center', justifyContent: 'center' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  time: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  timeMain: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    minHeight: 46,
    paddingLeft: space.md,
  },
  soft: {
    minHeight: touch.min,
    paddingHorizontal: space.lg,
    borderRadius: radius.pill,
    backgroundColor: colors.turquoiseSoft,
    justifyContent: 'center',
    alignSelf: 'flex-start',
  },
  segment: {
    flexDirection: 'row',
    padding: 4,
    borderRadius: radius.md,
    backgroundColor: '#E8E3D7',
  },
  option: {
    flex: 1,
    minHeight: 46,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionOn: { backgroundColor: colors.surface },
  length: {
    flexGrow: 1,
    minWidth: 44,
    minHeight: 46,
    paddingHorizontal: space.sm,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  lengthOn: { backgroundColor: colors.deepBlue, borderColor: colors.deepBlue },
  dates: { flexDirection: 'row', gap: space.sm },
  date: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 50,
    paddingHorizontal: space.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  note: { backgroundColor: colors.turquoiseSoft, borderRadius: radius.md, padding: space.md },
});
