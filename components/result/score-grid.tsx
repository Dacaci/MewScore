import React from 'react';
import { View, StyleSheet, Pressable, Platform } from 'react-native';
import { BlurView } from 'expo-blur';

import { Card } from '@/components/ui/card';
import { HiddenText } from '@/components/ui/hidden-text';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { Text } from '@/components/ui/text';
import { Colors } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { DetailedScores } from '@/types/firebase';
import { formatScore } from '@/utils/format';
import { SCORE_GREEN, scoreColor, softColor } from '@/utils/score-color';

interface ScoreGridProps {
  scores: DetailedScores;
  /** Gratuit : seules les zones les plus faibles sont lisibles, le reste est floute. */
  locked?: boolean;
  onUnlockPress?: () => void;
}

const ZONES: { key: keyof DetailedScores; label: string; improvable: boolean }[] = [
  { key: 'skin', label: 'Peau', improvable: true },
  { key: 'eyeArea', label: 'Yeux', improvable: true },
  { key: 'jawline', label: 'Mâchoire', improvable: false },
  { key: 'symmetry', label: 'Symétrie', improvable: false },
  { key: 'cheekbones', label: 'Pommettes', improvable: false },
  { key: 'eyebrows', label: 'Sourcils', improvable: true },
  { key: 'glow', label: 'Éclat', improvable: true },
  { key: 'hair', label: 'Cheveux', improvable: true },
  { key: 'harmony', label: 'Harmonie', improvable: false },
];

/** Zones lisibles sans abonnement (les plus faibles, pour montrer ou ca coince). */
const FREE_VISIBLE = 2;

/**
 * Potentiel d'une zone : ce qui se travaille (peau, regard, sourcils, cheveux, eclat) peut beaucoup monter,
 * la structure (machoire, symetrie...) un peu.
 */
export function zonePotential(value: number, improvable: boolean): number {
  const gain = (100 - value) * (improvable ? 0.5 : 0.22);
  return Math.min(100, Math.round(value + gain));
}

export function ScoreGrid({ scores, locked = false, onUnlockPress }: ScoreGridProps) {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? 'light'];

  const rows = ZONES.filter((z) => typeof scores[z.key] === 'number')
    .map((z) => {
      const value = Math.max(0, Math.min(100, scores[z.key]));
      return { ...z, value, potential: zonePotential(value, z.improvable) };
    })
    .sort((a, b) => a.value - b.value);

  /** Ligne verrouillee : ni nom ni note reels, seulement des formes grises (rien a lire sous le flou). */
  const renderHiddenRow = (index: number) => (
    <View
      key={`hidden-${index}`}
      style={[styles.row, index > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border }]}
    >
      <View style={styles.rowHeader}>
        <HiddenText text={index % 2 ? 'Pommettes' : 'Harmonie du visage'} />
        <HiddenText text="0,0" />
      </View>
      <View style={[styles.track, { backgroundColor: colors.backgroundSecondary }]}>
        <View style={[styles.fill, { width: `${45 + ((index * 17) % 35)}%`, backgroundColor: colors.border }]} />
      </View>
    </View>
  );

  const renderRow = (row: (typeof rows)[number], index: number) => {
    const color = scoreColor(row.value, 100);
    return (
      <View
        key={row.key}
        style={[styles.row, index > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border }]}
      >
        <View style={styles.rowHeader}>
          <Text style={[styles.label, { color: colors.text }]}>{row.label}</Text>
          <View style={styles.values}>
            <Text style={[styles.value, { color }]}>{formatScore(row.value / 10)}</Text>
            {row.potential > row.value && (
              <Text style={styles.potential}>
                {'  →  '}
                {formatScore(row.potential / 10)}
              </Text>
            )}
          </View>
        </View>
        <View style={[styles.track, { backgroundColor: colors.backgroundSecondary }]}>
          <View style={[styles.potentialFill, { width: `${row.potential}%`, backgroundColor: softColor(SCORE_GREEN, 0.28) }]} />
          <View style={[styles.fill, { width: `${row.value}%`, backgroundColor: color }]} />
        </View>
      </View>
    );
  };

  const header = (
    <View style={styles.header}>
      <Text style={[styles.title, { color: colors.text }]}>Tes notes par zone</Text>
      <View style={styles.legend}>
        <View style={[styles.legendDot, { backgroundColor: SCORE_GREEN }]} />
        <Text style={[styles.legendText, { color: colors.textSecondary }]}>Potentiel</Text>
      </View>
    </View>
  );

  if (!locked) {
    return (
      <Card style={styles.container}>
        {header}
        {rows.map(renderRow)}
      </Card>
    );
  }

  const visible = rows.slice(0, FREE_VISIBLE);
  const hidden = rows.slice(FREE_VISIBLE);

  return (
    <Card style={styles.container}>
      {header}
      {visible.map(renderRow)}
      {hidden.length > 0 && (
        <Pressable onPress={onUnlockPress} accessibilityRole="button" accessibilityLabel="Débloquer toutes les zones">
          <View style={styles.lockedArea}>
            {hidden.map((_, i) => renderHiddenRow(i + FREE_VISIBLE))}
            <BlurView
              intensity={Platform.OS === 'android' ? 24 : 30}
              tint={colorScheme === 'dark' ? 'dark' : 'light'}
              experimentalBlurMethod="dimezisBlurView"
              style={StyleSheet.absoluteFill}
            />
            <View style={[StyleSheet.absoluteFill, styles.unlockCenter]}>
              <View style={[styles.unlockPill, { backgroundColor: colors.card }]}>
                <IconSymbol name="lock.fill" size={13} color={colors.tint} />
                <Text style={[styles.unlockText, { color: colors.text }]}>{hidden.length} zones de plus</Text>
              </View>
            </View>
          </View>
        </Pressable>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: 12,
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 8,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  title: {
    fontSize: 17,
    fontWeight: '600',
    letterSpacing: -0.3,
  },
  legend: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  legendDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  legendText: {
    fontSize: 13,
  },
  row: {
    paddingVertical: 12,
  },
  rowHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    marginBottom: 8,
  },
  label: {
    fontSize: 15,
    fontWeight: '500',
  },
  values: {
    flexDirection: 'row',
    alignItems: 'baseline',
  },
  value: {
    fontSize: 17,
    fontWeight: '700',
    letterSpacing: -0.3,
  },
  potential: {
    fontSize: 14,
    fontWeight: '600',
    color: SCORE_GREEN,
  },
  track: {
    height: 8,
    borderRadius: 4,
    overflow: 'hidden',
  },
  potentialFill: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    borderRadius: 4,
  },
  fill: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    borderRadius: 4,
  },
  lockedArea: {
    borderRadius: 12,
    overflow: 'hidden',
  },
  unlockCenter: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  unlockPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  unlockText: {
    fontSize: 14,
    fontWeight: '600',
  },
});
