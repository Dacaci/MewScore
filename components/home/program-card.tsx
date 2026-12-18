import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useFocusEffect } from 'expo-router';

import { Card } from '@/components/ui/card';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { Text } from '@/components/ui/text';
import { Colors, HALO } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { loadProgram, PROGRAM_DAYS, toggleTask, type ProgramState } from '@/services/daily-routine';
import type { DetailedScores } from '@/types/firebase';
import { formatScore } from '@/utils/format';
import { SCORE_GREEN, softColor } from '@/utils/score-color';

const STREAK_ORANGE = '#FF9500';

/**
 * Programme 30 jours de l'accueil : compte a rebours vers le potentiel, serie de jours,
 * et routine du jour a cocher. Gratuit : la premiere tache seulement, le reste se debloque.
 */
export function ProgramCard({
  score,
  potential,
  scores,
  gender,
  isPremium,
  onLockedPress,
}: {
  score: number;
  potential: number;
  scores?: DetailedScores;
  gender?: string | null;
  isPremium: boolean;
  onLockedPress: () => void;
}) {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? 'light'];
  const [state, setState] = useState<ProgramState | null>(null);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      loadProgram(scores, gender)
        .then((s) => active && setState(s))
        .catch(() => {});
      return () => {
        active = false;
      };
    }, [scores, gender]),
  );

  if (!state) return null;

  const allIds = state.tasks.map((t) => t.id);
  const doneCount = state.doneIds.filter((id) => allIds.includes(id)).length;
  const progress = state.day / PROGRAM_DAYS;

  const onTask = async (taskId: string, index: number) => {
    if (!isPremium && index > 0) {
      onLockedPress();
      return;
    }
    const required = isPremium ? allIds : allIds.slice(0, 1);
    const next = await toggleTask(taskId, required);
    setState((s) => (s ? { ...s, doneIds: next.doneIds, streak: next.streak } : s));
  };

  return (
    <Card style={styles.card}>
      <View style={styles.header}>
        <Text style={[styles.eyebrow, { color: colors.textSecondary }]}>PROGRAMME 30 JOURS</Text>
        <View style={[styles.streak, { backgroundColor: softColor(STREAK_ORANGE, 0.14) }]}>
          <IconSymbol name="flame.fill" size={13} color={STREAK_ORANGE} />
          <Text style={[styles.streakText, { color: STREAK_ORANGE }]}>
            {state.streak} {state.streak > 1 ? 'jours' : 'jour'}
          </Text>
        </View>
      </View>

      <Text style={[styles.countdown, { color: colors.text }]}>
        {state.daysLeft > 0 ? `J-${state.daysLeft}` : 'Dernier jour'}
      </Text>
      <Text style={[styles.goal, { color: colors.textSecondary }]}>
        pour passer de {formatScore(score)} à{' '}
        <Text style={[styles.goalStrong, { color: SCORE_GREEN }]}>{formatScore(potential)}</Text>
      </Text>

      <View style={[styles.track, { backgroundColor: colors.backgroundSecondary }]}>
        <View style={[styles.fill, { width: `${Math.max(4, progress * 100)}%`, backgroundColor: HALO }]} />
      </View>
      <View style={styles.trackLegend}>
        <Text style={[styles.trackText, { color: colors.textSecondary }]}>
          Jour {state.day} sur {PROGRAM_DAYS}
        </Text>
        <Text style={[styles.trackText, { color: colors.textSecondary }]}>Priorité : {state.focus}</Text>
      </View>

      <View style={[styles.divider, { backgroundColor: colors.border }]} />

      <View style={styles.routineHeader}>
        <Text style={[styles.routineTitle, { color: colors.text }]}>Ta routine du jour</Text>
        <Text style={[styles.routineCount, { color: colors.textSecondary }]}>
          {doneCount}/{state.tasks.length}
        </Text>
      </View>

      {state.tasks.map((task, i) => {
        const locked = !isPremium && i > 0;
        const done = state.doneIds.includes(task.id);
        return (
          <Pressable
            key={task.id}
            onPress={() => onTask(task.id, i)}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: done }}
            style={({ pressed }) => [styles.task, { opacity: pressed ? 0.6 : 1 }]}
          >
            {locked ? (
              <View style={[styles.check, { backgroundColor: colors.backgroundSecondary }]}>
                <IconSymbol name="lock.fill" size={12} color={colors.textSecondary} />
              </View>
            ) : (
              <View
                style={[
                  styles.check,
                  done ? { backgroundColor: SCORE_GREEN } : { borderWidth: 2, borderColor: colors.border },
                ]}
              >
                {done && <IconSymbol name="checkmark" size={14} color="#FFFFFF" />}
              </View>
            )}
            <Text
              style={[
                styles.taskText,
                { color: done ? colors.textSecondary : colors.text },
                done && styles.taskDone,
                locked && styles.taskBlurred,
              ]}
              numberOfLines={2}
            >
              {task.label}
            </Text>
          </Pressable>
        );
      })}

      {!isPremium && (
        <Pressable onPress={onLockedPress} accessibilityRole="button" style={styles.unlock}>
          <Text style={[styles.unlockText, { color: HALO }]}>Débloquer tout le programme</Text>
          <IconSymbol name="chevron.right" size={16} color={HALO} />
        </Pressable>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    marginTop: 12,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  eyebrow: {
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 0.8,
  },
  streak: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  streakText: {
    fontSize: 13,
    fontWeight: '700',
  },
  countdown: {
    fontSize: 40,
    fontWeight: '700',
    letterSpacing: -1.5,
    marginTop: 10,
  },
  goal: {
    fontSize: 15,
    marginTop: 2,
  },
  goalStrong: {
    fontWeight: '700',
  },
  track: {
    height: 8,
    borderRadius: 4,
    overflow: 'hidden',
    marginTop: 16,
  },
  fill: {
    height: '100%',
    borderRadius: 4,
  },
  trackLegend: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 8,
  },
  trackText: {
    fontSize: 13,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    marginVertical: 16,
  },
  routineHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    marginBottom: 4,
  },
  routineTitle: {
    fontSize: 17,
    fontWeight: '600',
    letterSpacing: -0.3,
  },
  routineCount: {
    fontSize: 14,
    fontWeight: '500',
  },
  task: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 10,
  },
  check: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  taskText: {
    flex: 1,
    fontSize: 15,
  },
  taskDone: {
    textDecorationLine: 'line-through',
  },
  taskBlurred: {
    color: 'transparent',
    textShadowColor: 'rgba(29, 29, 31, 0.5)',
    textShadowOffset: { width: 0, height: 0 },
    textShadowRadius: 8,
  },
  unlock: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    marginTop: 8,
    paddingVertical: 8,
  },
  unlockText: {
    fontSize: 15,
    fontWeight: '600',
  },
});
