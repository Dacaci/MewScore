import { useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { IconSymbol } from '@/components/ui/icon-symbol';
import { Text } from '@/components/ui/text';
import { Colors } from '@/constants/theme';
import { useAuth } from '@/contexts/auth-context';
import { useOnboarding, type Gender, type Goal } from '@/contexts/onboarding-context';
import { authErrorMessage } from '@/services/auth-service';

type Option<T> = { value: T; label: string; hint?: string };

const GENDERS: Option<Exclude<Gender, null>>[] = [
  { value: 'homme', label: 'Homme' },
  { value: 'femme', label: 'Femme' },
];

/** Tranches d'age : on garde un age representatif pour adapter l'analyse. */
const AGES: Option<number>[] = [
  { value: 21, label: '18 – 24 ans' },
  { value: 29, label: '25 – 34 ans' },
  { value: 39, label: '35 – 44 ans' },
  { value: 50, label: '45 ans et plus' },
];

const GOALS: Option<Exclude<Goal, null>>[] = [
  { value: 'connaitre', label: 'Connaître ma note', hint: 'Savoir où j’en suis, objectivement' },
  { value: 'peau', label: 'Avoir une plus belle peau', hint: 'Teint, éclat, imperfections' },
  { value: 'visage', label: 'Mettre mon visage en valeur', hint: 'Mâchoire, regard, sourcils, coiffure' },
  { value: 'confiance', label: 'Prendre confiance en moi', hint: 'Me sentir bien sur les photos' },
];

const STEPS = [
  { title: 'Tu es…', subtitle: 'Pour comparer ton visage aux bons repères.' },
  { title: 'Quel âge as-tu ?', subtitle: 'La peau et les traits évoluent avec l’âge.' },
  { title: 'Ton objectif ?', subtitle: 'Ton plan sera construit autour.' },
] as const;

/**
 * 3 questions, une par ecran, qui avancent toutes seules au toucher.
 * A la derniere : compte invite cree en silence, puis scan immediat.
 */
export default function OnboardingQuestions() {
  const router = useRouter();
  const colors = Colors.light;
  const { data, setGender, setAge, setGoal } = useOnboarding();
  const { startAsGuest } = useAuth();
  const [step, setStep] = useState(0);
  const [isStarting, setIsStarting] = useState(false);

  const goBack = () => {
    if (isStarting) return;
    if (step > 0) setStep(step - 1);
    else router.back();
  };

  const start = async (goal: Exclude<Goal, null>) => {
    setIsStarting(true);
    try {
      await startAsGuest({ gender: data.gender, age: data.age, goal });
      router.replace('/scanner');
    } catch (error) {
      setIsStarting(false);
      Alert.alert('Impossible de démarrer', authErrorMessage(error));
    }
  };

  const options: Option<string | number>[] = step === 0 ? GENDERS : step === 1 ? AGES : GOALS;
  const selectedValue = step === 0 ? data.gender : step === 1 ? data.age : data.goal;

  const onSelect = (value: string | number) => {
    if (isStarting) return;
    if (step === 0) {
      setGender(value as Exclude<Gender, null>);
      setStep(1);
    } else if (step === 1) {
      setAge(value as number);
      setStep(2);
    } else {
      setGoal(value as Exclude<Goal, null>);
      void start(value as Exclude<Goal, null>);
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <StatusBar style="dark" />

      <View style={styles.header}>
        <Pressable
          onPress={goBack}
          style={[styles.backButton, { backgroundColor: colors.card }]}
          accessibilityLabel="Retour"
          hitSlop={8}
        >
          <IconSymbol name="chevron.left" size={20} color={colors.text} />
        </Pressable>
        <View style={[styles.progressTrack, { backgroundColor: colors.border }]}>
          <View
            style={[styles.progressFill, { backgroundColor: colors.tint, width: `${((step + 1) / STEPS.length) * 100}%` }]}
          />
        </View>
        <Text style={[styles.stepCount, { color: colors.textSecondary }]}>
          {step + 1}/{STEPS.length}
        </Text>
      </View>

      {isStarting ? (
        <View style={styles.starting}>
          <ActivityIndicator size="large" color={colors.tint} />
          <Text style={[styles.startingTitle, { color: colors.text }]}>On prépare ton scan…</Text>
          <Text style={[styles.startingText, { color: colors.textSecondary }]}>
            Mets-toi face à la lumière, visage dégagé.
          </Text>
        </View>
      ) : (
        <View style={styles.content}>
          <Text style={[styles.title, { color: colors.text }]}>{STEPS[step].title}</Text>
          <Text style={[styles.subtitle, { color: colors.textSecondary }]}>{STEPS[step].subtitle}</Text>

          <View style={styles.options}>
            {options.map((option) => {
              const isSelected = selectedValue === option.value;
              return (
                <Pressable
                  key={String(option.value)}
                  onPress={() => onSelect(option.value)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: isSelected }}
                  style={({ pressed }) => [
                    styles.option,
                    {
                      backgroundColor: colors.card,
                      borderColor: isSelected ? colors.tint : 'transparent',
                      opacity: pressed ? 0.7 : 1,
                    },
                  ]}
                >
                  <View style={styles.optionText}>
                    <Text style={[styles.optionLabel, { color: colors.text }]}>{option.label}</Text>
                    {option.hint ? (
                      <Text style={[styles.optionHint, { color: colors.textSecondary }]}>{option.hint}</Text>
                    ) : null}
                  </View>
                  <IconSymbol name="chevron.right" size={18} color={isSelected ? colors.tint : colors.textSecondary} />
                </Pressable>
              );
            })}
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: 60,
    paddingBottom: 36,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    marginBottom: 32,
  },
  backButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  progressTrack: {
    flex: 1,
    height: 4,
    borderRadius: 2,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 2,
  },
  stepCount: {
    fontSize: 13,
    fontWeight: '600',
    minWidth: 28,
    textAlign: 'right',
  },
  content: {
    flex: 1,
  },
  title: {
    fontSize: 32,
    lineHeight: 38,
    fontWeight: '700',
    letterSpacing: -0.9,
  },
  subtitle: {
    marginTop: 8,
    fontSize: 16,
    lineHeight: 22,
  },
  options: {
    marginTop: 28,
    gap: 10,
  },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 60,
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderRadius: 16,
    borderWidth: 2,
  },
  optionText: {
    flex: 1,
  },
  optionLabel: {
    fontSize: 17,
    fontWeight: '600',
    letterSpacing: -0.3,
  },
  optionHint: {
    marginTop: 2,
    fontSize: 14,
  },
  starting: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    paddingBottom: 80,
  },
  startingTitle: {
    marginTop: 8,
    fontSize: 22,
    fontWeight: '600',
    letterSpacing: -0.5,
  },
  startingText: {
    fontSize: 15,
    textAlign: 'center',
  },
});
