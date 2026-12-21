import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { IconSymbol } from '@/components/ui/icon-symbol';
import { Text } from '@/components/ui/text';
import { Layout } from '@/constants/layout';
import { Colors } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';

/** En-tete commun a tous les ecrans : retour eventuel, grand titre, phrase d'aide. */
export function ScreenHeader({
  title,
  subtitle,
  onBack,
  action,
}: {
  title: string;
  subtitle?: string;
  onBack?: () => void;
  /** Bouton a droite, sur la ligne du retour. */
  action?: ReactNode;
}) {
  const colors = Colors[useColorScheme() ?? 'light'];
  return (
    <View style={styles.header}>
      {(onBack || action) && (
        <View style={styles.bar}>
          {onBack ? (
            <Pressable
              onPress={onBack}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel="Retour"
              style={({ pressed }) => [styles.back, { opacity: pressed ? 0.5 : 1 }]}
            >
              <IconSymbol name="chevron.left" size={28} color={colors.text} />
            </Pressable>
          ) : (
            <View />
          )}
          {action}
        </View>
      )}
      <Text style={[styles.title, { color: colors.text }]} accessibilityRole="header">
        {title}
      </Text>
      {subtitle ? <Text style={[styles.subtitle, { color: colors.textSecondary }]}>{subtitle}</Text> : null}
    </View>
  );
}

/** Titre d'un groupe de cartes. */
export function SectionTitle({ children, note }: { children: string; note?: string }) {
  const colors = Colors[useColorScheme() ?? 'light'];
  return (
    <View style={styles.section}>
      <Text style={[styles.sectionTitle, { color: colors.text }]} accessibilityRole="header">
        {children}
      </Text>
      {note ? <Text style={[styles.sectionNote, { color: colors.textSecondary }]}>{note}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    paddingTop: Layout.screenPaddingTop,
    marginBottom: 24,
  },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 32,
    marginTop: -8,
    marginBottom: 12,
  },
  back: {
    marginLeft: -8,
  },
  title: {
    fontSize: 34,
    lineHeight: 40,
    fontWeight: '700',
    letterSpacing: -1.1,
  },
  subtitle: {
    marginTop: 6,
    fontSize: 16,
    lineHeight: 23,
  },
  section: {
    marginTop: Layout.sectionGap,
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 21,
    lineHeight: 27,
    fontWeight: '700',
    letterSpacing: -0.5,
  },
  sectionNote: {
    marginTop: 2,
    fontSize: 14,
    lineHeight: 20,
  },
});
