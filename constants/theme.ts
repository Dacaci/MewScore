/**
 * BeautyScore — les regles visuelles de l'app.
 *
 * Trois signes de la marque, et pas plus :
 * - le Halo : l'anneau qui porte la note ;
 * - la Regle (components/ui/ruler.tsx) : des graduations a la place des barres de progression ;
 * - la photo en noir et blanc teinte d'encre, partout ou l'on montre un visage de reference.
 *
 * Une seule couleur signature, l'indigo Halo : la marque, les boutons, l'essentiel.
 * Pas d'emoji, pas de degrade, pas de pastille coloree autour des icones, pas d'ombre portee.
 * Le rouge est reserve aux problemes et aux notes basses, l'orange aux notes moyennes,
 * le vert aux bonnes notes et au potentiel (voir utils/score-color.ts).
 */

import { Platform } from 'react-native';

/** Indigo Halo : la couleur de la marque. */
export const HALO = '#5856D6';
const HALO_DARK = '#7D7AFF';

export const Colors = {
  light: {
    text: '#1D1D1F',
    textSecondary: '#6E6E76',
    /** Fond des ecrans (gris perle, comme les listes groupees iOS). */
    background: '#F5F5F7',
    /** Surfaces secondaires (champs, pastilles) posees sur une carte blanche. */
    backgroundSecondary: '#F5F5F7',
    card: '#FFFFFF',
    cardElevated: '#FFFFFF',
    /** Couleur d'accent = indigo Halo. */
    tint: HALO,
    /** Fond tres leger de l'indigo (badges, zones mises en avant). */
    tintSoft: '#EEEEFC',
    /** Boutons principaux : graphite, comme Apple. */
    primary: '#1D1D1F',
    onPrimary: '#FFFFFF',
    icon: '#86868B',
    tabIconDefault: '#86868B',
    tabIconSelected: HALO,
    border: '#E8E8ED',
    /** Graduations vides de la Regle. */
    rule: '#D2D2DA',
    shadow: '#000000',
    success: '#34C759',
    warning: '#FF9500',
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
    tintSoft: '#24234D',
    primary: '#F5F5F7',
    onPrimary: '#1D1D1F',
    icon: '#98989D',
    tabIconDefault: '#98989D',
    tabIconSelected: HALO_DARK,
    border: '#38383A',
    rule: '#48484C',
    shadow: '#000000',
    success: '#30D158',
    warning: '#FFD60A',
    error: '#FF453A',
  },
};

/**
 * Schibsted Grotesk, une famille par graisse (chargee dans app/_layout.tsx).
 * Sur Android, une police personnalisee ne gere pas fontWeight : on choisit la famille.
 */
export const FontFamily = {
  '400': 'SchibstedGrotesk_400Regular',
  '500': 'SchibstedGrotesk_500Medium',
  '600': 'SchibstedGrotesk_600SemiBold',
  '700': 'SchibstedGrotesk_700Bold',
  '800': 'SchibstedGrotesk_800ExtraBold',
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
