import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Line, Polyline } from 'react-native-svg';

import { Text } from '@/components/ui/text';
import { Colors } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { formatScore } from '@/utils/format';

const HEIGHT = 170;
const PAD = 10;
const AXIS = 34;

/** Courbe des notes, du plus ancien scan au plus recent. */
export function ScoreChart({ points }: { points: { score: number; label: string }[] }) {
  const colors = Colors[useColorScheme() ?? 'light'];
  const [width, setWidth] = useState(0);

  const scores = points.map((p) => p.score);
  // Echelle serree autour des notes, sur des nombres entiers, avec au moins 2 points d'ecart.
  let low = Math.max(0, Math.floor(Math.min(...scores)));
  let high = Math.min(10, Math.ceil(Math.max(...scores)));
  if (high - low < 2) {
    if (high < 10) high += 1;
    else low -= 1;
  }
  if (high - low < 2) low = Math.max(0, low - 1);

  const x = (i: number) => PAD + (i * (width - AXIS - PAD * 2)) / Math.max(1, points.length - 1);
  const y = (score: number) => PAD + ((high - score) / (high - low)) * (HEIGHT - PAD * 2);
  const ticks = [high, (high + low) / 2, low];
  const last = points.length - 1;

  return (
    <View
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      accessible
      accessibilityLabel={`Notes de ${formatScore(scores[0])} à ${formatScore(scores[last])} sur ${points.length} scans`}
    >
      <View style={{ height: HEIGHT }}>
        {width > 0 && (
          <Svg width={width} height={HEIGHT}>
            {ticks.map((tick) => (
              <Line key={tick} x1={0} x2={width - AXIS} y1={y(tick)} y2={y(tick)} stroke={colors.border} strokeWidth={1} />
            ))}
            <Polyline
              points={points.map((p, i) => `${x(i)},${y(p.score)}`).join(' ')}
              fill="none"
              stroke={colors.tint}
              strokeWidth={2.5}
              strokeLinejoin="round"
              strokeLinecap="round"
            />
            <Circle cx={x(last)} cy={y(points[last].score)} r={6} fill={colors.tint} stroke={colors.card} strokeWidth={2.5} />
          </Svg>
        )}
        {ticks.map((tick) => (
          <Text key={tick} style={[styles.tick, { top: y(tick) - 9, color: colors.textSecondary }]}>
            {Number.isInteger(tick) ? tick : formatScore(tick)}
          </Text>
        ))}
      </View>
      <View style={styles.dates}>
        <Text style={[styles.date, { color: colors.textSecondary }]}>{points[0].label}</Text>
        <Text style={[styles.date, { color: colors.textSecondary }]}>{points[last].label}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  tick: {
    position: 'absolute',
    right: 0,
    width: AXIS - 8,
    fontSize: 13,
    lineHeight: 18,
    textAlign: 'right',
  },
  dates: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 6,
    paddingRight: AXIS,
  },
  date: {
    fontSize: 13,
    lineHeight: 18,
  },
});
