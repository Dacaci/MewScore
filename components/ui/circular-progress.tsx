import React from 'react';
import { View, StyleSheet } from 'react-native';
import { Text } from '@/components/ui/text';

import { Halo } from '@/components/ui/halo';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { Colors } from '@/constants/theme';

interface CircularProgressProps {
  progress: number; // 0-100
  size?: number;
  strokeWidth?: number;
  color?: string;
  label?: string;
  showValue?: boolean;
  locked?: boolean;
  animated?: boolean;
}

/** Petit Halo pour une note par zone (0-100), avec libelle dessous. */
export function CircularProgress({
  progress,
  size = 70,
  strokeWidth = 6,
  color,
  label,
  showValue = true,
  locked = false,
  animated = true,
}: CircularProgressProps) {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? 'light'];
  const clamped = Math.max(0, Math.min(100, progress));

  return (
    <View style={styles.container}>
      <Halo
        value={locked ? 0 : clamped}
        max={100}
        size={size}
        strokeWidth={strokeWidth}
        color={color ?? colors.tint}
        animated={animated && !locked}
      >
        {locked ? (
          <IconSymbol name="lock.fill" size={16} color={colors.textSecondary} />
        ) : showValue ? (
          <Text style={[styles.valueText, { color: colors.text }]}>{Math.round(clamped)}</Text>
        ) : null}
      </Halo>

      {label && (
        <Text style={[styles.label, { color: colors.textSecondary }]} numberOfLines={1}>
          {label}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    gap: 6,
  },
  valueText: {
    fontSize: 17,
    fontWeight: '600',
    letterSpacing: -0.4,
  },
  label: {
    fontSize: 11,
    fontWeight: '500',
    textAlign: 'center',
    maxWidth: 76,
  },
});
