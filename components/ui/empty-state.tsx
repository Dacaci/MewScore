import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Halo } from '@/components/ui/halo';
import { Text } from '@/components/ui/text';
import { Colors } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';

/** Ecran sans contenu : le Halo vide, ce qui apparaitra ici, et la premiere chose a faire. */
export function EmptyState({
  title,
  text,
  actionLabel,
  onAction,
}: {
  title: string;
  text: string;
  actionLabel: string;
  onAction: () => void;
}) {
  const colors = Colors[useColorScheme() ?? 'light'];
  return (
    <View style={styles.container}>
      <Halo value={0} max={10} size={132}>
        <Text style={[styles.dash, { color: colors.textSecondary }]}>—</Text>
      </Halo>
      <Text style={[styles.title, { color: colors.text }]}>{title}</Text>
      <Text style={[styles.text, { color: colors.textSecondary }]}>{text}</Text>
      <Button title={actionLabel} variant="accent" onPress={onAction} style={styles.button} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingBottom: 80,
  },
  dash: {
    fontSize: 34,
  },
  title: {
    marginTop: 24,
    fontSize: 22,
    lineHeight: 28,
    fontWeight: '700',
    letterSpacing: -0.5,
    textAlign: 'center',
  },
  text: {
    marginTop: 6,
    maxWidth: 300,
    fontSize: 16,
    lineHeight: 23,
    textAlign: 'center',
  },
  button: {
    marginTop: 24,
    alignSelf: 'stretch',
  },
});
