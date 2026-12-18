import { useEffect, useRef, useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';

import { Halo } from '@/components/ui/halo';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { Text } from '@/components/ui/text';
import { Colors } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';

const STEPS = [
  'Détection du visage',
  'Analyse de la symétrie',
  'Mesure des proportions',
  'Évaluation de la peau',
  'Analyse du regard et de la mâchoire',
  'Recherche des problèmes',
  'Calcul de ton score',
];

const SUB_MESSAGES = [
  'Analyse de la symétrie faciale...',
  'Calcul des proportions idéales...',
  'Évaluation du teint et de la peau...',
  'Mesure du ratio golden...',
  'Analyse de la structure osseuse...',
  'Évaluation de la zone des yeux...',
  'Calcul du score de mâchoire...',
  'Comparaison avec les canons de beauté...',
  "Calcul du potentiel d'amélioration...",
];

const TICK_MS = 80;
/** Le chargement monte jusqu'ici tant que l'analyse n'a pas repondu (~7 s). */
const HOLD_AT = 93;
const SLOW_STEP = 1.05;
const FAST_STEP = 3.5;

/**
 * Chargement de l'analyse : la photo dans le Halo, un pourcentage et les etapes cochees une a une.
 * Monte lentement jusqu'a 93 %, attend la vraie reponse, puis finit a 100 % et appelle onDone.
 */
export function AnalysisLoading({
  photoUri,
  finished,
  onDone,
}: {
  photoUri?: string;
  finished: boolean;
  onDone: () => void;
}) {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? 'light'];
  const [progress, setProgress] = useState(0);
  const [messageIndex, setMessageIndex] = useState(0);
  const finishedRef = useRef(finished);
  finishedRef.current = finished;
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;

  useEffect(() => {
    const interval = setInterval(() => {
      setProgress((p) => {
        const cap = finishedRef.current ? 100 : HOLD_AT;
        // Meme si l'analyse repond vite, le chargement prend son temps jusqu'a 85 %.
        const step = finishedRef.current ? (p < 85 ? SLOW_STEP * 1.6 : FAST_STEP) : SLOW_STEP;
        return Math.min(cap, p + step);
      });
    }, TICK_MS);
    const messages = setInterval(() => setMessageIndex((i) => (i + 1) % SUB_MESSAGES.length), 1600);
    return () => {
      clearInterval(interval);
      clearInterval(messages);
    };
  }, []);

  const complete = progress >= 100;
  useEffect(() => {
    if (!complete) return;
    const timer = setTimeout(() => onDoneRef.current(), 450);
    return () => clearTimeout(timer);
  }, [complete]);

  const percent = Math.floor(progress);
  // Chaque etape se coche quand le pourcentage depasse sa part ; la derniere seulement a 100 %.
  const doneSteps = complete ? STEPS.length : Math.min(STEPS.length - 1, Math.floor((progress / HOLD_AT) * (STEPS.length - 1)));

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <Halo value={progress} max={100} size={196} strokeWidth={8} animated={false}>
        {photoUri ? (
          <Image source={{ uri: photoUri }} style={styles.photo} />
        ) : (
          <IconSymbol name="person.fill" size={56} color={colors.tint} />
        )}
      </Halo>

      <Text style={[styles.percent, { color: colors.text }]}>{percent} %</Text>
      <Text style={[styles.title, { color: colors.text }]}>{complete ? 'Analyse terminée' : 'Analyse en cours…'}</Text>
      <Text style={[styles.sub, { color: colors.textSecondary }]} numberOfLines={1}>
        {complete ? 'Préparation de ton résultat' : SUB_MESSAGES[messageIndex]}
      </Text>

      <View style={[styles.list, { backgroundColor: colors.card }]}>
        {STEPS.map((label, i) => {
          const checked = i < doneSteps;
          const active = i === doneSteps && !complete;
          return (
            <View key={label} style={styles.row}>
              <View
                style={[
                  styles.check,
                  checked
                    ? { backgroundColor: colors.tint, borderColor: colors.tint }
                    : { borderColor: active ? colors.tint : colors.border },
                ]}
              >
                {checked && <IconSymbol name="checkmark" size={11} color="#FFFFFF" />}
              </View>
              <Text
                style={[
                  styles.rowText,
                  { color: checked || active ? colors.text : colors.textSecondary },
                  active && styles.rowTextActive,
                ]}
              >
                {label}
              </Text>
            </View>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  photo: {
    width: 164,
    height: 164,
    borderRadius: 82,
  },
  percent: {
    fontSize: 40,
    fontWeight: '700',
    letterSpacing: -1.2,
    marginTop: 20,
    fontVariant: ['tabular-nums'],
  },
  title: {
    fontSize: 20,
    fontWeight: '600',
    letterSpacing: -0.4,
    marginTop: 2,
  },
  sub: {
    fontSize: 14,
    marginTop: 6,
  },
  list: {
    alignSelf: 'stretch',
    borderRadius: 18,
    paddingVertical: 10,
    paddingHorizontal: 16,
    marginTop: 24,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 6,
  },
  check: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowText: {
    fontSize: 15,
  },
  rowTextActive: {
    fontWeight: '600',
  },
});
