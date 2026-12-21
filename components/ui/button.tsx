import { ActivityIndicator, Pressable, StyleSheet, ViewStyle, TextStyle } from 'react-native';
import { Text } from '@/components/ui/text';
import { Radius } from '@/constants/layout';
import { Colors } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';

interface ButtonProps {
  title: string;
  onPress: () => void;
  /** primary = graphite (action principale) · accent = indigo Halo · outline / secondary = discrets */
  variant?: 'primary' | 'accent' | 'outline' | 'secondary';
  disabled?: boolean;
  /** Action en cours : le texte laisse place a un indicateur, le bouton ne reagit plus. */
  loading?: boolean;
  style?: ViewStyle;
  textStyle?: TextStyle;
  accessibilityLabel?: string;
}

export function Button({
  title,
  onPress,
  variant = 'accent',
  disabled = false,
  loading = false,
  style,
  textStyle,
  accessibilityLabel,
}: ButtonProps) {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? 'light'];

  const variants: Record<NonNullable<ButtonProps['variant']>, { button: ViewStyle; text: string }> = {
    primary: { button: { backgroundColor: colors.primary }, text: colors.onPrimary },
    accent: { button: { backgroundColor: colors.tint }, text: '#FFFFFF' },
    outline: { button: { backgroundColor: 'transparent', borderWidth: 1, borderColor: colors.border }, text: colors.text },
    secondary: { button: { backgroundColor: colors.card }, text: colors.text },
  };
  const v = variants[variant];

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      accessibilityState={{ disabled: disabled || loading, busy: loading }}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? title}
      style={({ pressed }) => [
        styles.button,
        v.button,
        disabled && styles.disabled,
        pressed && styles.pressed,
        style,
      ]}>
      {loading ? (
        <ActivityIndicator color={v.text} />
      ) : (
        <Text style={[styles.text, { color: v.text }, textStyle]}>{title}</Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 52,
    paddingVertical: 15,
    paddingHorizontal: 24,
    borderRadius: Radius.control,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: {
    fontSize: 17,
    fontWeight: '600',
    letterSpacing: -0.2,
  },
  disabled: {
    opacity: 0.4,
  },
  pressed: {
    opacity: 0.85,
    transform: [{ scale: 0.98 }],
  },
});
