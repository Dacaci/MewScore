import { forwardRef } from 'react';
import { StyleSheet, Text as RNText, type TextProps, type TextStyle } from 'react-native';

import { FontFamily } from '@/constants/theme';

type Weight = keyof typeof FontFamily;

function familyFor(weight: TextStyle['fontWeight']): string {
  const w = String(weight ?? '400');
  if (w === 'bold') return FontFamily['700'];
  if (w === 'normal') return FontFamily['400'];
  const n = Number(w);
  if (!Number.isFinite(n)) return FontFamily['400'];
  // Arrondi a la graisse chargee la plus proche (400 a 800).
  const clamped = Math.min(800, Math.max(400, Math.round(n / 100) * 100));
  return FontFamily[String(clamped) as Weight];
}

/**
 * Text de l'app : applique la police de la marque avec la bonne graisse.
 * Une police monospace ou autre fontFamily explicite est respectee.
 * A utiliser a la place du Text de react-native.
 */
export const Text = forwardRef<RNText, TextProps>(function Text({ style, ...rest }, ref) {
  const flat = StyleSheet.flatten(style) ?? {};
  if (flat.fontFamily) {
    return <RNText ref={ref} style={style} {...rest} />;
  }
  return (
    <RNText
      ref={ref}
      style={[style, { fontFamily: familyFor(flat.fontWeight), fontWeight: undefined }]}
      {...rest}
    />
  );
});
