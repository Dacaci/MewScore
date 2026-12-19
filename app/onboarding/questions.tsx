import { useEffect, useRef, useState } from 'react';
import { Alert, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { Button } from '@/components/ui/button';
import { Halo } from '@/components/ui/halo';
import { IconSymbol, type IconSymbolName } from '@/components/ui/icon-symbol';
import { Text } from '@/components/ui/text';
import { Colors } from '@/constants/theme';
import { CONCERNS, CONCERN_LABELS, GOAL_LABELS } from '@/constants/onboarding';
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
/** 5 etapes + le chargement : la barre de progression compte 6 ecrans. */
const TOTAL_SCREENS = 6;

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

/** Duree d'affichage de chaque ligne du chargement personnalise. */
const PREPARE_LINE_MS = 900;

/**
 * Onboarding sans inscription :
 * genre → age → objectif → affirmations → zones qui genent → chargement personnalise → scan.
 * Le compte invite est cree en silence pendant le chargement.
 */
export default function OnboardingQuestions() {
  const router = useRouter();
  const colors = Colors.light;
  const { data, setGender, setAge, setGoal, setConcerns } = useOnboarding();
  const { startAsGuest } = useAuth();
  const [step, setStep] = useState(STEP_GENDER);
  const [isPreparing, setIsPreparing] = useState(false);

  const goBack = () => {
    if (isPreparing) return;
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
  const progress = isPreparing ? 1 : (step + 1) / TOTAL_SCREENS;

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <StatusBar style="dark" />

      <View style={styles.header}>
        <Pressable
          onPress={goBack}
          disabled={isPreparing}
          style={[styles.backButton, { backgroundColor: colors.card, opacity: isPreparing ? 0 : 1 }]}
          accessibilityLabel="Retour"
          hitSlop={8}
        >
          <IconSymbol name="chevron.left" size={20} color={colors.text} />
        </Pressable>
        <View style={[styles.progressTrack, { backgroundColor: colors.border }]}>
          <View style={[styles.progressFill, { backgroundColor: colors.tint, width: `${progress * 100}%` }]} />
        </View>
      </View>

      {isPreparing ? (
        <Preparing
          lines={[
            `Profil : ${data.gender === 'femme' ? 'Femme' : 'Homme'} · ${AGES.find((a) => a.value === data.age)?.label ?? ''}`,
            `Objectif : ${GOAL_LABELS[data.goal ?? 'connaitre']}`,
            `Zones prioritaires : ${data.concerns.map((c) => CONCERN_LABELS[c]).join(', ')}`,
            'Configuration de l’analyse',
            'Chargement des algorithmes',
            'Calibrage sur 9 zones du visage',
          ]}
          start={() => startAsGuest({ gender: data.gender, age: data.age, goal: data.goal, concerns: data.concerns })}
          onReady={() => router.replace('/scanner')}
          onError={(error) => {
            setIsPreparing(false);
            Alert.alert('Impossible de démarrer', authErrorMessage(error));
          }}
        />
      ) : step === STEP_FACTS ? (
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
            style={data.concerns.length === 0 ? styles.buttonDisabled : undefined}
            onPress={() => setIsPreparing(true)}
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

/**
 * Chargement personnalise : chaque reponse est rappelee puis cochee, le Halo se remplit.
 * Le compte invite est cree pendant ce temps ; on passe au scan quand les deux sont finis.
 */
function Preparing({
  lines,
  start,
  onReady,
  onError,
}: {
  lines: string[];
  start: () => Promise<void>;
  onReady: () => void;
  onError: (error: unknown) => void;
}) {
  const colors = Colors.light;
  const [done, setDone] = useState(0);
  const [percent, setPercent] = useState(0);
  // Les callbacks changent a chaque rendu du parent : on garde la derniere version sans relancer l'effet.
  const callbacks = useRef({ start, onReady, onError });
  callbacks.current = { start, onReady, onError };
  const lineCount = lines.length;

  useEffect(() => {
    let cancelled = false;
    // Le pourcentage monte en continu de 0 a 100 sur toute la duree du chargement.
    const startedAt = Date.now();
    const totalMs = PREPARE_LINE_MS * lineCount;
    const counter = setInterval(() => {
      const value = Math.min(100, Math.round(((Date.now() - startedAt) / totalMs) * 100));
      setPercent(value);
      if (value >= 100) clearInterval(counter);
    }, 50);
    const timers = Array.from({ length: lineCount }, (_, i) =>
      setTimeout(() => setDone(i + 1), PREPARE_LINE_MS * (i + 1)),
    );
    const minDelay = new Promise((resolve) => setTimeout(resolve, PREPARE_LINE_MS * lineCount + 600));
    Promise.all([callbacks.current.start(), minDelay])
      .then(() => {
        if (!cancelled) callbacks.current.onReady();
      })
      .catch((error) => {
        if (cancelled) return;
        timers.forEach(clearTimeout);
        clearInterval(counter);
        callbacks.current.onError(error);
      });
    return () => {
      cancelled = true;
      timers.forEach(clearTimeout);
      clearInterval(counter);
    };
  }, [lineCount]);

  const isDone = done >= lineCount;

  return (
    <View style={styles.preparing}>
      <Halo value={percent} max={100} size={140} animated={false}>
        {isDone ? (
          <IconSymbol name="checkmark" size={44} color={colors.tint} />
        ) : (
          <Text style={[styles.preparingPercent, { color: colors.text }]}>
            {percent} %
          </Text>
        )}
      </Halo>
      <Text style={[styles.preparingTitle, { color: colors.text }]}>
        {isDone ? 'Ton analyse est prête.' : 'Préparation en cours…'}
      </Text>
      <View style={[styles.preparingList, { backgroundColor: colors.card }]}>
        {lines.map((line, i) => {
          const checked = i < done;
          return (
            <View key={line} style={styles.preparingRow}>
              <View
                style={[
                  styles.checkbox,
                  styles.preparingCheck,
                  checked ? { backgroundColor: colors.tint, borderColor: colors.tint } : { borderColor: colors.border },
                ]}
              >
                {checked && <IconSymbol name="checkmark" size={12} color="#FFFFFF" />}
              </View>
              <Text
                style={[styles.preparingLine, { color: checked ? colors.text : colors.textSecondary }]}
                numberOfLines={2}
              >
                {line}
              </Text>
            </View>
          );
        })}
      </View>
      <Text style={[styles.preparingHint, { color: colors.textSecondary }]}>
        Mets-toi face à la lumière, visage dégagé.
      </Text>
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
  buttonDisabled: {
    opacity: 0.4,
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
  preparing: {
    flex: 1,
    alignItems: 'center',
    paddingTop: 12,
  },
  preparingPercent: {
    fontSize: 28,
    fontWeight: '700',
    letterSpacing: -0.8,
  },
  preparingTitle: {
    marginTop: 24,
    fontSize: 24,
    fontWeight: '700',
    letterSpacing: -0.6,
  },
  preparingList: {
    alignSelf: 'stretch',
    marginTop: 24,
    borderRadius: 18,
    paddingHorizontal: 18,
    paddingVertical: 8,
  },
  preparingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 10,
  },
  preparingCheck: {
    width: 22,
    height: 22,
    borderRadius: 11,
  },
  preparingLine: {
    flex: 1,
    fontSize: 15,
    fontWeight: '500',
  },
  preparingHint: {
    marginTop: 20,
    fontSize: 14,
    textAlign: 'center',
  },
});
