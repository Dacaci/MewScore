import { useEffect } from 'react';
import { StyleSheet, View, type ViewStyle } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import Animated, { Easing, useAnimatedProps, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';

import { Colors } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { isPreviewCapture } from '@/config/design-preview';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

interface HaloProps {
  /** Valeur affichee par l'anneau, entre 0 et max. */
  value: number;
  /** Valeur maximale (10 pour une note, 100 pour un pourcentage). */
  max?: number;
  size?: number;
  strokeWidth?: number;
  /** Couleur de l'anneau (corail Halo par defaut). */
  color?: string;
  trackColor?: string;
  /** Anime le remplissage a l'apparition. */
  animated?: boolean;
  delay?: number;
  /** Contenu au centre (la note, une icone...). */
  children?: React.ReactNode;
  style?: ViewStyle;
}

/**
 * Le Halo : l'anneau signature de BeautyScore.
 * Sert de logo, d'affichage de la note et de guide de scan.
 */
export function Halo({
  value,
  max = 10,
  size = 160,
  strokeWidth,
  color,
  trackColor,
  animated: animatedProp = true,
  delay = 200,
  children,
  style,
}: HaloProps) {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? 'light'];
  const animated = animatedProp && !isPreviewCapture();
  const stroke = strokeWidth ?? Math.max(6, Math.round(size * 0.09));
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const target = Math.max(0, Math.min(1, max > 0 ? value / max : 0));

  const progress = useSharedValue(animated ? 0 : target);

  useEffect(() => {
    if (!animated) {
      progress.value = target;
      return;
    }
    progress.value = withDelay(delay, withTiming(target, { duration: 1400, easing: Easing.out(Easing.cubic) }));
  }, [animated, delay, progress, target]);

  const animatedProps = useAnimatedProps(() => ({
    strokeDashoffset: circumference * (1 - progress.value),
  }));

  return (
    <View style={[{ width: size, height: size }, style]}>
      <Svg width={size} height={size}>
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={trackColor ?? colors.border}
          strokeWidth={stroke}
          fill="none"
        />
        <AnimatedCircle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={color ?? colors.tint}
          strokeWidth={stroke}
          strokeLinecap="round"
          fill="none"
          strokeDasharray={`${circumference} ${circumference}`}
          animatedProps={animatedProps}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </Svg>
      {children ? <View style={[StyleSheet.absoluteFill, styles.center]}>{children}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  center: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
