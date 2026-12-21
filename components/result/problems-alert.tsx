import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { IconSymbol } from '@/components/ui/icon-symbol';
import { Text } from '@/components/ui/text';
import { Radius } from '@/constants/layout';
import { SCORE_RED, softColor } from '@/utils/score-color';

/** « 4 problemes detectes » : affiche a chaque scan. */
export function ProblemsAlert({ count, style }: { count: number; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[styles.alert, style]}>
      <IconSymbol name="exclamationmark.triangle.fill" size={20} color={SCORE_RED} />
      <Text style={styles.text}>
        {count} {count > 1 ? 'problèmes détectés' : 'problème détecté'}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  alert: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: Radius.control,
    backgroundColor: softColor(SCORE_RED, 0.1),
  },
  text: {
    color: SCORE_RED,
    fontSize: 18,
    lineHeight: 24,
    fontWeight: '700',
    letterSpacing: -0.3,
  },
});
