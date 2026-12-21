import { useState } from 'react';
import { Alert, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { Button } from '@/components/ui/button';
import { IconSymbol, type IconSymbolName } from '@/components/ui/icon-symbol';
import { Text } from '@/components/ui/text';
import { Colors } from '@/constants/theme';
import { CONCERNS, GOAL_LABELS } from '@/constants/onboarding';
import { useAuth } from '@/contexts/auth-context';
import { useOnboarding, type Concern, type Gender, type Goal } from '@/contexts/onboarding-context';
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
  { value: 'connaitre', label: GOAL_LABELS.connaitre, hint: 'Savoir où j’en suis, objectivement' },
  { value: 'peau', label: GOAL_LABELS.peau, hint: 'Teint, éclat, imperfections' },
  { value: 'visage', label: GOAL_LABELS.visage, hint: 'Mâchoire, regard, sourcils, coiffure' },
  { value: 'confiance', label: GOAL_LABELS.confiance, hint: 'Me sentir bien sur les photos' },
];

/** Les affirmations de l'ancien onboarding, conservees telles quelles (accents corriges). */
const FACTS: { icon: IconSymbolName; text: string }[] = [
  { icon: 'heart.slash', text: '40 % de matchs en moins sur les apps de rencontre' },
  { icon: 'person.2.slash', text: 'Moins pris au sérieux dans les interactions sociales' },
  { icon: 'briefcase', text: 'Moins de chances d’être embauché à compétences égales' },
  { icon: 'face.smiling', text: 'Première impression moins favorable en 7 secondes' },
  { icon: 'chart.line.downtrend.xyaxis', text: 'Confiance en soi impactée au quotidien' },
];

const STEP_GENDER = 0;
const STEP_AGE = 1;
const STEP_GOAL = 2;
const STEP_FACTS = 3;
const STEP_CONCERNS = 4;
const TOTAL_SCREENS = 5;

const TITLES: Record<number, { title: string; subtitle: string }> = {
  [STEP_GENDER]: { title: 'Tu es…', subtitle: 'Pour comparer ton visage aux bons repères.' },
  [STEP_AGE]: { title: 'Quel âge as-tu ?', subtitle: 'La peau et les traits évoluent avec l’âge.' },
  [STEP_GOAL]: { title: 'Ton objectif ?', subtitle: 'Ton plan sera construit autour.' },
  [STEP_FACTS]: { title: 'Ce que ton apparence peut vraiment te coûter.', subtitle: '' },
  [STEP_CONCERNS]: {
    title: 'Qu’est-ce qui te gêne le plus ?',
    subtitle: 'Choisis une ou plusieurs zones.',
  },
};

/** Petit retour tactile quand on coche une case. */
function tick() {
  if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {});
}

/**
 * Onboarding sans inscription :
 * genre → age → objectif → affirmations → zones qui genent → scan.
 * Le compte invite est cree en silence au dernier bouton, puis l'appareil photo s'ouvre aussitot.
 */
export default function OnboardingQuestions() {
  const router = useRouter();
  const colors = Colors.light;
  const { data, setGender, setAge, setGoal, setConcerns } = useOnboarding();
  const { startAsGuest } = useAuth();
  const [step, setStep] = useState(STEP_GENDER);
  const [isStarting, setIsStarting] = useState(false);

  /** Cree le compte invite puis ouvre l'appareil photo, sans ecran d'attente. */
  const start = async () => {
    if (isStarting) return;
    setIsStarting(true);
    try {
      await startAsGuest({ gender: data.gender, age: data.age, goal: data.goal, concerns: data.concerns });
      router.replace('/scanner');
    } catch (error) {
      setIsStarting(false);
      Alert.alert('Impossible de démarrer', authErrorMessage(error));
    }
  };

  const goBack = () => {
    if (isStarting) return;
    if (step > 0) setStep(step - 1);
    else router.back();
  };

  /** Toucher une case la coche seulement : on avance avec le bouton Continuer. */
  const onSelect = (value: string | number) => {
    tick();
    if (step === STEP_GENDER) setGender(value as Exclude<Gender, null>);
    else if (step === STEP_AGE) setAge(value as number);
    else if (step === STEP_GOAL) setGoal(value as Exclude<Goal, null>);
  };

  const toggleConcern = (value: Concern) => {
    tick();
    setConcerns(data.concerns.includes(value) ? data.concerns.filter((c) => c !== value) : [...data.concerns, value]);
  };

  const options: Option<string | number>[] = step === STEP_GENDER ? GENDERS : step === STEP_AGE ? AGES : GOALS;
  const selectedValue = step === STEP_GENDER ? data.gender : step === STEP_AGE ? data.age : data.goal;
  const progress = (step + 1) / TOTAL_SCREENS;

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <StatusBar style="dark" />

      <View style={styles.header}>
        <Pressable
          onPress={goBack}
          disabled={isStarting}
          style={[styles.backButton, { backgroundColor: colors.card}]}
          accessibilityLabel="Retour"
          hitSlop={8}
        >
          <IconSymbol name="chevron.left" size={20} color={colors.text} />
        </Pressable>
        <View style={[styles.progressTrack, { backgroundColor: colors.border }]}>
          <View style={[styles.progressFill, { backgroundColor: colors.tint, width: `${progress * 100}%` }]} />
        </View>
      </View>

      {step === STEP_FACTS ? (
        <View style={styles.content}>
          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>
            <Text style={[styles.title, { color: colors.text }]}>{TITLES[STEP_FACTS].title}</Text>
            <View style={styles.options}>
              {FACTS.map((fact) => (
                <View key={fact.text} style={[styles.fact, { backgroundColor: colors.card }]}>
                  <View style={[styles.factIcon, { backgroundColor: colors.tintSoft }]}>
                    <IconSymbol name={fact.icon} size={18} color={colors.tint} />
                  </View>
                  <Text style={[styles.factText, { color: colors.text }]}>{fact.text}</Text>
                  <IconSymbol name="exclamationmark.triangle.fill" size={16} color={colors.error} />
                </View>
              ))}
            </View>
            <Text style={[styles.factNote, { color: colors.textSecondary }]}>
              La bonne nouvelle : la plupart de ces points se travaillent.
            </Text>
          </ScrollView>
          <Button title="Continuer" onPress={() => setStep(STEP_CONCERNS)} />
        </View>
      ) : step === STEP_CONCERNS ? (
        <View style={styles.content}>
          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>
            <Text style={[styles.title, { color: colors.text }]}>{TITLES[STEP_CONCERNS].title}</Text>
            <Text style={[styles.subtitle, { color: colors.textSecondary }]}>{TITLES[STEP_CONCERNS].subtitle}</Text>
            <View style={styles.options}>
              {CONCERNS.map((concern) => {
                const isSelected = data.concerns.includes(concern.value);
                return (
                  <Pressable
                    key={concern.value}
                    onPress={() => toggleConcern(concern.value)}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: isSelected }}
                    style={({ pressed }) => [
                      styles.option,
                      {
                        backgroundColor: isSelected ? colors.tintSoft : colors.card,
                        borderColor: isSelected ? colors.tint : 'transparent',
                        transform: [{ scale: pressed ? 0.98 : 1 }],
                      },
                    ]}
                  >
                    <View style={styles.optionText}>
                      <Text style={[styles.optionLabel, { color: colors.text }]}>{concern.label}</Text>
                      <Text style={[styles.optionHint, { color: colors.textSecondary }]}>{concern.hint}</Text>
                    </View>
                    <View
                      style={[
                        styles.checkbox,
                        isSelected
                          ? { backgroundColor: colors.tint, borderColor: colors.tint }
                          : { borderColor: colors.border },
                      ]}
                    >
                      {isSelected && <IconSymbol name="checkmark" size={14} color="#FFFFFF" />}
                    </View>
                  </Pressable>
                );
              })}
            </View>
          </ScrollView>
          <Button
            title="Lancer mon analyse"
            variant="accent"
            disabled={data.concerns.length === 0}
            loading={isStarting}
            onPress={start}
          />
        </View>
      ) : (
        <View style={styles.content}>
          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>
            <Text style={[styles.title, { color: colors.text }]}>{TITLES[step].title}</Text>
            <Text style={[styles.subtitle, { color: colors.textSecondary }]}>{TITLES[step].subtitle}</Text>

            <View style={styles.options}>
              {options.map((option) => {
                const isSelected = selectedValue === option.value;
                return (
                  <Pressable
                    key={String(option.value)}
                    onPress={() => onSelect(option.value)}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: isSelected }}
                    style={({ pressed }) => [
                      styles.option,
                      {
                        backgroundColor: isSelected ? colors.tintSoft : colors.card,
                        borderColor: isSelected ? colors.tint : 'transparent',
                        transform: [{ scale: pressed ? 0.98 : 1 }],
                      },
                    ]}
                  >
                    <View style={styles.optionText}>
                      <Text style={[styles.optionLabel, { color: colors.text }]}>{option.label}</Text>
                      {option.hint ? (
                        <Text style={[styles.optionHint, { color: colors.textSecondary }]}>{option.hint}</Text>
                      ) : null}
                    </View>
                    <View
                      style={[
                        styles.checkbox,
                        isSelected
                          ? { backgroundColor: colors.tint, borderColor: colors.tint }
                          : { borderColor: colors.border },
                      ]}
                    >
                      {isSelected && <IconSymbol name="checkmark" size={14} color="#FFFFFF" />}
                    </View>
                  </Pressable>
                );
              })}
            </View>
          </ScrollView>
          <Button
            title="Continuer"
            disabled={selectedValue == null}
            onPress={() => setStep(step + 1)}
          />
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
  content: {
    flex: 1,
  },
  scroll: {
    paddingBottom: 20,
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
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fact: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderRadius: 16,
  },
  factIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  factText: {
    flex: 1,
    fontSize: 15,
    lineHeight: 20,
    fontWeight: '500',
  },
  factNote: {
    marginTop: 20,
    fontSize: 15,
    lineHeight: 21,
    textAlign: 'center',
  },
});
