import { StyleSheet, View, ViewStyle } from 'react-native';
import { Layout, Radius } from '@/constants/layout';
import { Colors } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';

interface CardProps {
  children: React.ReactNode;
  style?: ViewStyle;
  elevated?: boolean;
}

/** Carte blanche posee sur le fond gris perle, sans bordure ni ombre (style Apple). */
export function Card({ children, style, elevated = false }: CardProps) {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? 'light'];

  return (
    <View style={[styles.card, { backgroundColor: elevated ? colors.cardElevated : colors.card }, style]}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: Layout.cardPadding,
    borderRadius: Radius.card,
  },
});
