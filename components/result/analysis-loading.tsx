import { useEffect, useRef, useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';

import { Halo } from '@/components/ui/halo';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { Text } from '@/components/ui/text';
import { Colors } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';

const STEPS = [
  'Mesure des proportions',
  'Symétrie et mâchoire',
  'Peau et regard',
  'Recherche des problèmes',
];

const TICK_MS = 60;
/** Tant que l'analyse n'a pas repondu, le compteur ralentit en approchant de ce chiffre. */
const HOLD_AT = 95;
/** Vitesse de montee : ~50 % apres 1 s, ~75 % apres 2 s. */
const EASE = 0.042;
/** Une fois la reponse arrivee, on finit en moins d'une seconde. */
const FINISH_STEP = 6;

/**
 * Chargement de l'analyse : la photo dans le Halo et les etapes cochees une a une.
 * Il dure le temps reel de l'analyse, plus une fraction de seconde pour finir a 100 %.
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
  const finishedRef = useRef(finished);
  finishedRef.current = finished;
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;

  useEffect(() => {
    const interval = setInterval(() => {
      setProgress((p) => (finishedRef.current ? Math.min(100, p + FINISH_STEP) : p + (HOLD_AT - p) * EASE));
    }, TICK_MS);
    return () => clearInterval(interval);
  }, []);

  const complete = progress >= 100;
  useEffect(() => {
    if (!complete) return;
    const timer = setTimeout(() => onDoneRef.current(), 250);
    return () => clearTimeout(timer);
  }, [complete]);

  // La derniere etape ne se coche qu'a 100 %.
  const doneSteps = complete ? STEPS.length : Math.min(STEPS.length - 1, Math.floor((progress / HOLD_AT) * STEPS.length));

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <Halo value={progress} max={100} size={220} strokeWidth={6} animated={false}>
        {photoUri ? (
          <Image source={{ uri: photoUri }} style={styles.photo} />
        ) : (
          <IconSymbol name="person.fill" size={56} color={colors.tint} />
        )}
      </Halo>

      <Text style={[styles.percent, { color: colors.text }]}>{Math.floor(progress)} %</Text>

      <View style={styles.list}>
        {STEPS.map((label, i) => {
          const checked = i < doneSteps;
          const active = i === doneSteps && !complete;
          return (
            <View
              key={label}
              style={[styles.row, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border }]}
            >
              <Text style={[styles.rowText, { color: checked || active ? colors.text : colors.textSecondary }]}>{label}</Text>
              {checked && <IconSymbol name="checkmark" size={18} color={colors.tint} />}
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
    paddingHorizontal: 32,
  },
  photo: {
    width: 196,
    height: 196,
    borderRadius: 98,
  },
  percent: {
    fontSize: 48,
    lineHeight: 54,
    fontWeight: '600',
    letterSpacing: -1.8,
    marginTop: 24,
  },
  list: {
    alignSelf: 'stretch',
    marginTop: 28,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 48,
  },
  rowText: {
    fontSize: 16,
    fontWeight: '500',
  },
});
