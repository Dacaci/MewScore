import { forwardRef } from 'react';
import { StyleSheet, Text as RNText, type TextProps, type TextStyle } from 'react-native';

import { InterFamily } from '@/constants/theme';

type Weight = keyof typeof InterFamily;

function familyFor(weight: TextStyle['fontWeight']): string {
  const w = String(weight ?? '400');
  if (w === 'bold') return InterFamily['700'];
  if (w === 'normal') return InterFamily['400'];
  const n = Number(w);
  if (!Number.isFinite(n)) return InterFamily['400'];
  // Arrondi a la graisse Inter chargee la plus proche (300 a 800).
  const clamped = Math.min(800, Math.max(300, Math.round(n / 100) * 100));
  return InterFamily[String(clamped) as Weight];
}

/**
 * Text de l'app : applique Inter avec la bonne graisse.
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
