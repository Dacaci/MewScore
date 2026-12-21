import { Pressable, StyleSheet, View } from 'react-native';

import { Card } from '@/components/ui/card';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { Text } from '@/components/ui/text';
import { Colors } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';

/** Ce qui reste a debloquer : une seule carte, une ligne par contenu. */
export function LockedList({
  title,
  items,
  onPress,
}: {
  title: string;
  items: { label: string; detail?: string; detailColor?: string }[];
  onPress: () => void;
}) {
  const colors = Colors[useColorScheme() ?? 'light'];
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`${title}. Débloquer`}>
      <Card style={styles.card}>
        <Text style={[styles.title, { color: colors.text }]}>{title}</Text>
        {items.map((item) => (
          <View key={item.label} style={[styles.row, { borderTopColor: colors.border }]}>
            <Text style={[styles.label, { color: colors.text }]}>{item.label}</Text>
            {item.detail ? (
              <Text style={[styles.detail, { color: item.detailColor ?? colors.textSecondary }]}>{item.detail}</Text>
            ) : null}
            <IconSymbol name="lock.fill" size={16} color={colors.tint} />
          </View>
        ))}
      </Card>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    paddingBottom: 6,
  },
  title: {
    fontSize: 18,
    lineHeight: 24,
    fontWeight: '700',
    letterSpacing: -0.4,
    marginBottom: 10,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 50,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  label: {
    flex: 1,
    fontSize: 16,
  },
  detail: {
    fontSize: 14,
    fontWeight: '600',
  },
});
