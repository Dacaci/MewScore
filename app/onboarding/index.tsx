import { StyleSheet, View } from 'react-native';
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
  const colors = Colors.light;

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <StatusBar style="dark" />

      <View style={styles.hero}>
        <Halo value={7.8} max={10} size={184} delay={350}>
          <Text style={[styles.heroScore, { color: colors.text }]}>7,8</Text>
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
            style={[styles.promiseRow, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border }]}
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
    paddingTop: 72,
    paddingBottom: 36,
    justifyContent: 'space-between',
  },
  hero: {
    alignItems: 'center',
  },
  heroScore: {
    fontSize: 46,
    fontWeight: '600',
    letterSpacing: -1.5,
  },
  brand: {
    marginTop: 18,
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
    borderRadius: 18,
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
