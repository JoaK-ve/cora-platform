import { useState } from 'react';
import { StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
import Svg, { Circle, G, Path, Rect } from 'react-native-svg';

import type { MapPoint, Member, Place } from '../data/mock';
import { classifyFreshness } from '../domain/presence';
import { colors, font, shadow, type } from '../theme/tokens';
import { Avatar } from './primitives';

/**
 * Mapa simulado dibujado en SVG: un plano urbano ficticio, sin teselas, sin claves y sin
 * coordenadas reales (A-04). Se sustituirá por un proveedor de mapas cuando se apruebe.
 */
export function FamilyMap({
  members,
  places,
  now,
  focusId,
}: {
  members: Member[];
  places: Place[];
  now: number;
  focusId?: string;
}) {
  const [size, setSize] = useState({ w: 0, h: 0 });
  const onLayout = (e: LayoutChangeEvent) =>
    setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height });
  const { w, h } = size;
  const at = (p: MapPoint) => ({ x: p.x * w, y: p.y * h });

  return (
    <View
      style={StyleSheet.absoluteFill}
      onLayout={onLayout}
      accessibilityLabel="Mapa familiar simulado"
    >
      {w > 0 && (
        <>
          <Svg width={w} height={h}>
            <Rect x={0} y={0} width={w} height={h} fill={colors.map.land} />
            <CityBlocks w={w} h={h} />
            {/* Parque */}
            <Path
              d={`M ${w * 0.06} ${h * 0.62} Q ${w * 0.2} ${h * 0.56} ${w * 0.32} ${h * 0.64} L ${w * 0.3} ${h * 0.8} Q ${w * 0.16} ${h * 0.84} ${w * 0.05} ${h * 0.78} Z`}
              fill={colors.map.park}
            />
            <Path
              d={`M ${w * 0.5} ${h * 0.02} L ${w * 0.6} ${h * 0.02} L ${w * 0.6} ${h * 0.1} L ${w * 0.5} ${h * 0.1} Z`}
              fill={colors.map.park}
            />
            {/* Río */}
            <Path
              d={`M ${-10} ${h * 0.9} C ${w * 0.25} ${h * 0.84}, ${w * 0.5} ${h * 0.98}, ${w * 0.75} ${h * 0.88} S ${w + 10} ${h * 0.82}, ${w + 10} ${h * 0.84}`}
              stroke={colors.map.water}
              strokeWidth={h * 0.05}
              fill="none"
            />
            <Roads w={w} h={h} />
            {places.map((pl) => {
              const c = at(pl.point);
              return (
                <G key={pl.id}>
                  <Circle
                    cx={c.x}
                    cy={c.y}
                    r={pl.radius * w}
                    fill={colors.turquoise}
                    fillOpacity={0.14}
                    stroke={colors.turquoise}
                    strokeOpacity={0.6}
                    strokeWidth={1.5}
                    strokeDasharray="5 5"
                  />
                </G>
              );
            })}
          </Svg>
          {places.map((pl) => {
            const c = at(pl.point);
            return (
              <View
                key={pl.id}
                style={[styles.placeChip, { left: c.x - 60, top: c.y + pl.radius * w + 4 }]}
                pointerEvents="none"
              >
                <View style={styles.placeChipInner}>
                  <Text style={styles.placeChipText}>{pl.name}</Text>
                </View>
              </View>
            );
          })}
          {members.map((m) => {
            if (!m.point) return null;
            const c = at(m.point);
            const fresh = classifyFreshness(m.location, now);
            const stale = fresh !== 'recent';
            const focused = m.id === focusId;
            return (
              <View
                key={m.id}
                style={[styles.marker, { left: c.x - 26, top: c.y - 62 }]}
                accessibilityLabel={`${m.name} en el mapa`}
              >
                {focused && <View style={styles.halo} />}
                <View style={[styles.markerBubble, shadow.floating]}>
                  <Avatar
                    initials={m.initials}
                    tint={m.tint}
                    size={44}
                    dimmed={stale && fresh !== 'stale'}
                  />
                  {stale && (
                    <View style={styles.staleBadge}>
                      <Text style={styles.staleBadgeText}>!</Text>
                    </View>
                  )}
                </View>
                <View style={styles.markerTail} />
                <View style={styles.markerPoint} />
              </View>
            );
          })}
        </>
      )}
    </View>
  );
}

function CityBlocks({ w, h }: { w: number; h: number }) {
  const cols = 6;
  const rows = 9;
  const cw = w / cols;
  const rh = h / rows;
  const gap = 10;
  const blocks = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const offset = r % 2 === 0 ? 0 : cw * 0.18;
      blocks.push(
        <Rect
          key={`${r}-${c}`}
          x={c * cw + gap / 2 - offset}
          y={r * rh + gap / 2}
          width={cw - gap}
          height={rh - gap}
          rx={6}
          fill={colors.map.block}
        />,
      );
    }
  }
  return <G>{blocks}</G>;
}

function Roads({ w, h }: { w: number; h: number }) {
  const road = (d: string, width: number, key: string) => (
    <G key={key}>
      <Path
        d={d}
        stroke={colors.map.roadEdge}
        strokeWidth={width + 2}
        fill="none"
        strokeLinecap="round"
      />
      <Path d={d} stroke={colors.map.road} strokeWidth={width} fill="none" strokeLinecap="round" />
    </G>
  );
  return (
    <G>
      {road(`M 0 ${h * 0.33} L ${w} ${h * 0.29}`, 14, 'av1')}
      {road(
        `M ${w * 0.52} 0 C ${w * 0.5} ${h * 0.3}, ${w * 0.56} ${h * 0.55}, ${w * 0.5} ${h}`,
        14,
        'av2',
      )}
      {road(`M 0 ${h * 0.52} L ${w} ${h * 0.5}`, 9, 'c1')}
      {road(`M ${w * 0.18} 0 L ${w * 0.22} ${h}`, 8, 'c2')}
      {road(`M ${w * 0.84} 0 L ${w * 0.86} ${h}`, 8, 'c3')}
      {road(`M 0 ${h * 0.12} L ${w} ${h * 0.14}`, 7, 'c4')}
      {road(`M ${w * 0.5} ${h * 0.72} L ${w} ${h * 0.7}`, 7, 'c5')}
    </G>
  );
}

const styles = StyleSheet.create({
  placeChip: { position: 'absolute', width: 120, alignItems: 'center' },
  placeChipInner: {
    backgroundColor: 'rgba(255,255,255,0.92)',
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  placeChipText: {
    ...type.caption,
    fontFamily: font.bold,
    color: colors.turquoiseText,
    fontSize: 12,
  },
  marker: { position: 'absolute', width: 52, alignItems: 'center' },
  halo: {
    position: 'absolute',
    top: -8,
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: colors.turquoise,
    opacity: 0.22,
  },
  markerBubble: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  markerTail: {
    width: 0,
    height: 0,
    borderLeftWidth: 7,
    borderRightWidth: 7,
    borderTopWidth: 8,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    borderTopColor: '#FFFFFF',
    marginTop: -1,
  },
  markerPoint: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.deepBlue,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    marginTop: 0,
  },
  staleBadge: {
    position: 'absolute',
    right: -2,
    top: -2,
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: colors.amber,
    borderWidth: 2,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  staleBadgeText: { fontFamily: font.extrabold, fontSize: 10, color: colors.deepBlue },
});
