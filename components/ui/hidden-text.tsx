import { StyleSheet, View, type ViewStyle } from 'react-native';

import { Colors } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';

/**
 * Remplace un texte verrouille par une barre grise.
 * Le vrai texte n'est jamais affiche : impossible de le lire, meme a travers un flou.
 * La largeur suit a peu pres la longueur du texte pour garder un rendu naturel.
 */
export function HiddenText({ text, height = 12, style }: { text: string; height?: number; style?: ViewStyle }) {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? 'light'];
  const width = Math.min(220, Math.max(48, text.length * 7));

  return (
    <View
      accessible
      accessibilityLabel="Contenu verrouillé"
      style={[styles.bar, { width, height, borderRadius: height / 2, backgroundColor: colors.border }, style]}
    />
  );
}

const styles = StyleSheet.create({
  bar: {
    maxWidth: '100%',
  },
});
