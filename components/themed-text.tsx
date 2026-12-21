import { StyleSheet, type TextProps } from 'react-native';
import { Text } from '@/components/ui/text';

import { useThemeColor } from '@/hooks/use-theme-color';
import { HALO } from '@/constants/theme';

export type ThemedTextProps = TextProps & {
  lightColor?: string;
  darkColor?: string;
  type?: 'default' | 'title' | 'defaultSemiBold' | 'subtitle' | 'link';
};

export function ThemedText({
  style,
  lightColor,
  darkColor,
  type = 'default',
  ...rest
}: ThemedTextProps) {
  const color = useThemeColor({ light: lightColor, dark: darkColor }, 'text');
  // Une taille changee sans interligne garderait celui de base et couperait les grands chiffres.
  const flat = StyleSheet.flatten(style);
  const autoLine =
    flat?.fontSize && !flat.lineHeight ? { lineHeight: Math.round(flat.fontSize * 1.35) } : undefined;

  return (
    <Text
      style={[
        { color },
        type === 'default' ? styles.default : undefined,
        type === 'title' ? styles.title : undefined,
        type === 'defaultSemiBold' ? styles.defaultSemiBold : undefined,
        type === 'subtitle' ? styles.subtitle : undefined,
        type === 'link' ? styles.link : undefined,
        autoLine,
        style,
      ]}
      {...rest}
    />
  );
}

const styles = StyleSheet.create({
  default: {
    fontSize: 16,
    lineHeight: 23,
    letterSpacing: -0.2,
  },
  defaultSemiBold: {
    fontSize: 16,
    lineHeight: 23,
    fontWeight: '600',
    letterSpacing: -0.2,
  },
  title: {
    fontSize: 34,
    fontWeight: '700',
    lineHeight: 40,
    letterSpacing: -1.1,
  },
  subtitle: {
    fontSize: 22,
    fontWeight: '600',
    lineHeight: 28,
    letterSpacing: -0.4,
  },
  link: {
    lineHeight: 24,
    fontSize: 16,
    color: HALO,
  },
});
