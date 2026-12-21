import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useFocusEffect } from 'expo-router';

import { Card } from '@/components/ui/card';
import { HiddenText } from '@/components/ui/hidden-text';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { Ruler } from '@/components/ui/ruler';
import { Text } from '@/components/ui/text';
import { Colors, HALO } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { loadProgram, PROGRAM_DAYS, toggleTask, type ProgramState } from '@/services/daily-routine';
import type { DetailedScores } from '@/types/firebase';
import { formatScore } from '@/utils/format';
import { SCORE_GREEN } from '@/utils/score-color';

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
        <Text style={[styles.eyebrow, { color: colors.textSecondary }]}>Programme 30 jours</Text>
        {state.streak > 0 && (
          <View style={styles.streak}>
            <IconSymbol name="flame.fill" size={17} color={colors.tint} />
            <Text style={[styles.streakText, { color: colors.text }]}>
              {state.streak} {state.streak > 1 ? 'jours' : 'jour'}
            </Text>
          </View>
        )}
      </View>

      <Text style={[styles.countdown, { color: colors.text }]}>
        {state.daysLeft > 0 ? `J-${state.daysLeft}` : 'Dernier jour'}
      </Text>
      <Text style={[styles.goal, { color: colors.textSecondary }]}>
        pour passer de {formatScore(score)} à{' '}
        <Text style={[styles.goalStrong, { color: SCORE_GREEN }]}>{formatScore(potential)}</Text>
      </Text>

      <Ruler value={state.day} max={PROGRAM_DAYS} height={18} style={styles.ruler} />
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
                  done ? { backgroundColor: HALO } : { borderWidth: 2, borderColor: colors.rule },
                ]}
              >
                {done && <IconSymbol name="checkmark" size={14} color="#FFFFFF" />}
              </View>
            )}
            {locked ? (
              <View style={styles.taskText}>
                <HiddenText text={task.label} />
              </View>
            ) : (
              <Text
                style={[styles.taskText, { color: done ? colors.textSecondary : colors.text }]}
                numberOfLines={2}
              >
                {task.label}
              </Text>
            )}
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
    fontSize: 15,
    lineHeight: 21,
    fontWeight: '600',
  },
  streak: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  streakText: {
    fontSize: 13,
    fontWeight: '700',
  },
  countdown: {
    fontSize: 44,
    lineHeight: 50,
    fontWeight: '700',
    letterSpacing: -2,
    marginTop: 10,
  },
  goal: {
    fontSize: 15,
    marginTop: 2,
  },
  goalStrong: {
    fontWeight: '700',
  },
  ruler: {
    marginTop: 16,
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
    fontSize: 16,
    lineHeight: 22,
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
