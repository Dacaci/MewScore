import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { Halo } from '@/components/ui/halo';
import { Text } from '@/components/ui/text';
import { Colors } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { TIER_INFO, type PSLTier } from '@/types/firebase';
import { formatScore } from '@/utils/format';

/** La note dans le Halo et le niveau en dessous : meme presentation partout dans l'app. */
export function ScoreHero({
  score,
  tier,
  size = 212,
  children,
}: {
  score?: number;
  tier?: PSLTier;
  size?: number;
  children?: ReactNode;
}) {
  const colors = Colors[useColorScheme() ?? 'light'];
  const info = tier ? TIER_INFO[tier] : null;
  const digits = Math.round(size * 0.29);

  return (
    <View style={styles.container}>
      <Halo value={score ?? 0} max={10} size={size} delay={250}>
        <Text
          style={{
            fontSize: digits,
            lineHeight: Math.round(digits * 1.12),
            fontWeight: '600',
            letterSpacing: -digits * 0.045,
            color: colors.text,
          }}
        >
          {score != null ? formatScore(score) : '—'}
        </Text>
        <Text style={[styles.max, { color: colors.textSecondary }]}>sur 10</Text>
      </Halo>
      {info && (
        <>
          <Text style={[styles.tier, { color: colors.text }]}>{info.label}</Text>
          <Text style={[styles.description, { color: colors.textSecondary }]}>{info.description}</Text>
        </>
      )}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
  },
  max: {
    fontSize: 14,
    lineHeight: 18,
    fontWeight: '500',
  },
  tier: {
    marginTop: 20,
    fontSize: 22,
    lineHeight: 28,
    fontWeight: '700',
    letterSpacing: -0.5,
    textAlign: 'center',
  },
  description: {
    marginTop: 2,
    fontSize: 15,
    lineHeight: 21,
    textAlign: 'center',
  },
});
