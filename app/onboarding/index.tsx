import { StyleSheet, View, useWindowDimensions } from 'react-native';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { Button } from '@/components/ui/button';
import { Halo } from '@/components/ui/halo';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { Text } from '@/components/ui/text';
import { Colors } from '@/constants/theme';

const PROMISES = [
  { icon: 'face.smiling', text: 'Ta note sur 10 en moins d’une minute' },
  { icon: 'chart.line.uptrend.xyaxis', text: 'Les zones de ton visage, une par une' },
  { icon: 'lightbulb.fill', text: 'Un plan concret pour progresser' },
] as const;

/** Bienvenue : un seul ecran, puis 3 questions et le scan. Aucune inscription. */
export default function OnboardingWelcome() {
  const router = useRouter();
  const { height } = useWindowDimensions();
  const colors = Colors.light;

  // Petit telephone : l'anneau retrecit pour que rien ne se chevauche.
  const small = height < 700;
  const haloSize = Math.max(84, Math.min(184, height - 604));

  return (
    <View style={[styles.container, small && styles.containerSmall, { backgroundColor: colors.background }]}>
      <StatusBar style="dark" />

      <View style={styles.hero}>
        <Halo value={7.8} max={10} size={haloSize} delay={350}>
          <Text style={[styles.heroScore, { color: colors.text, fontSize: Math.round(haloSize / 4) }]}>7,8</Text>
        </Halo>
        <Text style={[styles.brand, { color: colors.textSecondary }]}>BeautyScore</Text>
        <Text style={[styles.title, { color: colors.text }]}>Découvre ta note de beauté.</Text>
        <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
          Scanne ton visage et découvre ta note. Sans inscription.
        </Text>
      </View>

      <View style={[styles.promises, { backgroundColor: colors.card }]}>
        {PROMISES.map((p, i) => (
          <View
            key={p.text}
            style={[styles.promiseRow, small && styles.promiseRowSmall, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border }]}
          >
            <IconSymbol name={p.icon} size={20} color={colors.tint} />
            <Text style={[styles.promiseText, { color: colors.text }]}>{p.text}</Text>
          </View>
        ))}
      </View>

      <View style={styles.footer}>
        <Button title="Commencer" onPress={() => router.push('/onboarding/questions')} />
        <Text style={[styles.reassurance, { color: colors.textSecondary }]}>
          Gratuit · Sans inscription · 1 scan offert
        </Text>
        <Text
          style={[styles.loginLink, { color: colors.text }]}
          onPress={() => router.push('/(auth)/login')}
          accessibilityRole="link"
        >
          J’ai déjà un compte
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: 56,
    paddingBottom: 28,
    justifyContent: 'space-between',
  },
  containerSmall: {
    paddingTop: 40,
    paddingBottom: 16,
  },
  promiseRowSmall: {
    paddingVertical: 9,
  },
  hero: {
    alignItems: 'center',
  },
  heroScore: {
    fontWeight: '600',
    letterSpacing: -1.5,
  },
  brand: {
    marginTop: 14,
    fontSize: 15,
    fontWeight: '600',
    letterSpacing: 0.2,
  },
  title: {
    marginTop: 6,
    fontSize: 34,
    lineHeight: 40,
    fontWeight: '700',
    letterSpacing: -1,
    textAlign: 'center',
  },
  subtitle: {
    marginTop: 8,
    fontSize: 17,
    lineHeight: 24,
    textAlign: 'center',
    paddingHorizontal: 16,
  },
  promises: {
    borderRadius: 20,
    paddingHorizontal: 16,
  },
  promiseRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingVertical: 14,
  },
  promiseText: {
    flex: 1,
    fontSize: 15,
    fontWeight: '500',
  },
  footer: {
    gap: 12,
  },
  reassurance: {
    textAlign: 'center',
    fontSize: 13,
  },
  loginLink: {
    textAlign: 'center',
    fontSize: 15,
    fontWeight: '500',
    paddingVertical: 4,
  },
});
