import type { Member } from '../data/mock';
import { classifyFreshness, formatAgo, freshnessLabel, type Freshness } from '../domain/presence';
import type { Tone } from './primitives';

export function toneForFreshness(f: Freshness): Tone {
  if (f === 'recent') return 'ok';
  if (f === 'stale' || f === 'old') return 'attention';
  return 'neutral';
}

/** Línea de estado de un miembro: lugar (si lo hay) + antigüedad o motivo de no tener posición. */
export function describeMember(m: Member, now: number) {
  const freshness = classifyFreshness(m.location, now);
  const tone = toneForFreshness(freshness);
  const when = m.location.kind === 'shared' ? formatAgo(m.location.updatedAt, now) : undefined;
  const where =
    freshness === 'recent'
      ? m.placeLabel
      : m.placeLabel?.replace(/^(En|Cerca de) /, 'Última vez: ');
  const line = when ? [where, when].filter(Boolean).join(' · ') : freshnessLabel(freshness);
  return { freshness, tone, line, label: freshnessLabel(freshness) };
}
