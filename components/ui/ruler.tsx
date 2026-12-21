import { useState } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { Colors } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { SCORE_GREEN } from '@/utils/score-color';

/** Ecart entre deux graduations. */
const STEP = 5;
const TICK = 1.6;

function useRuler(height: number) {
  const [width, setWidth] = useState(0);
  const count = Math.max(0, Math.floor((width - TICK) / STEP) + 1);
  /** Trace les graduations dont la position (0 a 1) passe le filtre. Une sur dix est plus haute. */
  const path = (keep: (position: number) => boolean) => {
    let d = '';
    for (let i = 0; i < count; i++) {
      if (!keep(count > 1 ? i / (count - 1) : 0)) continue;
      const top = i % 10 === 0 ? 0 : height * 0.36;
      d += `M${(i * STEP + TICK / 2).toFixed(1)} ${top.toFixed(1)}V${height}`;
    }
    return d;
  };
  return { width, setWidth, path };
}

/**
 * La Regle : signature de BeautyScore. Des graduations remplies jusqu'a la valeur,
 * et en vert jusqu'au potentiel s'il est donne. Remplace les barres de progression.
 */
export function Ruler({
  value,
  max = 100,
  potential,
  color,
  height = 14,
  style,
}: {
  value: number;
  max?: number;
  potential?: number;
  color?: string;
  height?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const colors = Colors[useColorScheme() ?? 'light'];
  const { width, setWidth, path } = useRuler(height);
  const filled = Math.max(0, Math.min(1, value / max));
  const reach = Math.max(filled, Math.min(1, (potential ?? 0) / max));

  return (
    <View style={[{ height }, style]} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      {width > 0 && (
        <Svg width={width} height={height}>
          <Path d={path((p) => p > reach)} stroke={colors.rule} strokeWidth={TICK} />
          {reach > filled && (
            <Path d={path((p) => p > filled && p <= reach)} stroke={SCORE_GREEN} strokeOpacity={0.45} strokeWidth={TICK} />
          )}
          <Path d={path((p) => p <= filled && filled > 0)} stroke={color ?? colors.tint} strokeWidth={TICK} />
        </Svg>
      )}
    </View>
  );
}

/**
 * Meme regle, pour situer une mesure : les graduations indigo marquent la zone de reference,
 * le repere montre ou se trouve la personne.
 */
export function ReferenceRuler({
  position,
  from,
  to,
  color,
  height = 14,
  style,
}: {
  /** Tout est entre 0 et 1. */
  position: number;
  from: number;
  to: number;
  color: string;
  height?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const colors = Colors[useColorScheme() ?? 'light'];
  const { width, setWidth, path } = useRuler(height);
  const left = Math.max(0, Math.min(1, position)) * Math.max(0, width - MARKER);

  return (
    <View style={[{ height: height + 10, justifyContent: 'center' }, style]} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      {width > 0 && (
        <>
          <Svg width={width} height={height}>
            <Path d={path((p) => p < from || p > to)} stroke={colors.rule} strokeWidth={TICK} />
            <Path d={path((p) => p >= from && p <= to)} stroke={colors.tint} strokeWidth={TICK} />
          </Svg>
          <View style={[styles.marker, { left, height: height + 10, backgroundColor: color, borderColor: colors.card }]} />
        </>
      )}
    </View>
  );
}

const MARKER = 9;

const styles = StyleSheet.create({
  marker: {
    position: 'absolute',
    top: 0,
    width: MARKER,
    borderRadius: MARKER / 2,
    borderWidth: 2,
  },
});
