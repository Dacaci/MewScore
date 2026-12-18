/**
 * BeautyScore — identite "La beaute, mesuree."
 * Style Apple : blanc, gris perle, graphite. Une seule couleur signature : le corail Halo,
 * reservee a la note, aux progres et a l'essentiel.
 */

import { Platform } from 'react-native';

/** Corail Halo : la couleur de la marque. */
export const HALO = '#FF5A3C';
const HALO_DARK = '#FF6B4F';

export const Colors = {
  light: {
    text: '#1D1D1F',
    textSecondary: '#86868B',
    /** Fond des ecrans (gris perle, comme les listes groupees iOS). */
    background: '#F5F5F7',
    /** Surfaces secondaires (champs, pastilles) posees sur une carte blanche. */
    backgroundSecondary: '#F5F5F7',
    card: '#FFFFFF',
    cardElevated: '#FFFFFF',
    /** Couleur d'accent = corail Halo. */
    tint: HALO,
    /** Fond tres leger du corail (badges, zones mises en avant). */
    tintSoft: '#FFEDE8',
    /** Boutons principaux : graphite, comme Apple. */
    primary: '#1D1D1F',
    onPrimary: '#FFFFFF',
    icon: '#86868B',
    tabIconDefault: '#86868B',
    tabIconSelected: HALO,
    border: '#E8E8ED',
    shadow: '#000000',
    success: '#34C759',
    warning: '#FF9F0A',
    error: '#FF3B30',
  },
  dark: {
    text: '#F5F5F7',
    textSecondary: '#98989D',
    background: '#000000',
    backgroundSecondary: '#2C2C2E',
    card: '#1C1C1E',
    cardElevated: '#2C2C2E',
    tint: HALO_DARK,
    tintSoft: '#3A1E17',
    primary: '#F5F5F7',
    onPrimary: '#1D1D1F',
    icon: '#98989D',
    tabIconDefault: '#98989D',
    tabIconSelected: HALO_DARK,
    border: '#38383A',
    shadow: '#000000',
    success: '#30D158',
    warning: '#FFD60A',
    error: '#FF453A',
  },
};

/**
 * Famille Inter par graisse (chargee dans app/_layout.tsx).
 * Sur Android, une police personnalisee ne gere pas fontWeight : on choisit la famille.
 */
export const InterFamily = {
  '300': 'Inter_300Light',
  '400': 'Inter_400Regular',
  '500': 'Inter_500Medium',
  '600': 'Inter_600SemiBold',
  '700': 'Inter_700Bold',
  '800': 'Inter_800ExtraBold',
} as const;

export const Fonts = Platform.select({
  ios: {
    /** iOS `UIFontDescriptorSystemDesignDefault` */
    sans: 'system-ui',
    /** iOS `UIFontDescriptorSystemDesignSerif` */
    serif: 'ui-serif',
    /** iOS `UIFontDescriptorSystemDesignRounded` */
    rounded: 'ui-rounded',
    /** iOS `UIFontDescriptorSystemDesignMonospaced` */
    mono: 'ui-monospace',
  },
  default: {
    sans: 'normal',
    serif: 'serif',
    rounded: 'normal',
    mono: 'monospace',
  },
  web: {
    sans: "system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
    serif: "Georgia, 'Times New Roman', serif",
    rounded: "'SF Pro Rounded', 'Hiragino Maru Gothic ProN', Meiryo, 'MS PGothic', sans-serif",
    mono: "SFMono-Regular, Menlo, Monaco, Consolas, 'Liberation Mono', 'Courier New', monospace",
  },
});
