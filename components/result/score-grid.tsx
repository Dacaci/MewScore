import React from 'react';
import { View, StyleSheet, Pressable, Platform } from 'react-native';
import { BlurView } from 'expo-blur';
import { Text } from '@/components/ui/text';

import { CircularProgress } from '@/components/ui/circular-progress';
import { Card } from '@/components/ui/card';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { ThemedText } from '@/components/themed-text';
import { DetailedScores } from '@/types/firebase';
import { SCORE_LABELS } from '@/services/score-mapping-service';
import { Colors } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';

interface ScoreGridProps {
  scores: DetailedScores;
  locked?: boolean;
  onUnlockPress?: () => void;
}

const GRID_ORDER: (keyof DetailedScores)[] = [
  'symmetry',
  'skin',
  'jawline',
  'eyeArea',
  'cheekbones',
  'eyebrows',
  'glow',
  'hair',
  'harmony',
];

export function ScoreGrid({ scores, locked = false, onUnlockPress }: ScoreGridProps) {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? 'light'];

  const content = (
    <View style={styles.grid}>
      {GRID_ORDER.map((key) => (
        <View key={key} style={styles.gridItem}>
          <CircularProgress
            progress={scores[key]}
            size={60}
            strokeWidth={5}
            label={SCORE_LABELS[key].label}
            animated={!locked}
          />
        </View>
      ))}
    </View>
  );

  if (locked) {
    // Les vrais resultats sont la, mais floutes : on voit qu'ils existent sans pouvoir les lire.
    return (
      <Card style={styles.container}>
        <View style={styles.header}>
          <ThemedText style={styles.title}>Détail par zone</ThemedText>
          <IconSymbol name="lock.fill" size={14} color={colors.textSecondary} />
        </View>
        <Pressable onPress={onUnlockPress} accessibilityRole="button" accessibilityLabel="Débloquer le détail par zone">
          <View style={styles.lockedArea}>
            {content}
            <BlurView
              intensity={Platform.OS === 'android' ? 22 : 28}
              tint={colorScheme === 'dark' ? 'dark' : 'light'}
              experimentalBlurMethod="dimezisBlurView"
              style={StyleSheet.absoluteFill}
            />
            <View style={[StyleSheet.absoluteFill, styles.unlockCenter]}>
              <View style={[styles.unlockPill, { backgroundColor: colors.card }]}>
                <IconSymbol name="lock.fill" size={13} color={colors.tint} />
                <Text style={[styles.unlockText, { color: colors.text }]}>9 zones analysées</Text>
              </View>
            </View>
          </View>
        </Pressable>
      </Card>
    );
  }

  return (
    <Card style={styles.container}>
      <ThemedText style={[styles.title, styles.titleSpacing]}>Détail par zone</ThemedText>
      {content}
    </Card>
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: 12,
    padding: 16,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  title: {
    fontSize: 17,
    fontWeight: '600',
    letterSpacing: -0.3,
  },
  titleSpacing: {
    marginBottom: 16,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 16,
  },
  gridItem: {
    width: '30%',
    alignItems: 'center',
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
