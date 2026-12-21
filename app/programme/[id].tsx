import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Image, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { ThemedView } from '@/components/themed-view';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { Ruler } from '@/components/ui/ruler';
import { ScreenHeader, SectionTitle } from '@/components/ui/screen-header';
import { Text } from '@/components/ui/text';
import { DESIGN_PREVIEW } from '@/config/design-preview';
import { Layout } from '@/constants/layout';
import { countChecked, countTasks, PROGRAMME_LABELS, programmesFor } from '@/constants/programmes';
import { Colors } from '@/constants/theme';
import { useAuth } from '@/contexts/auth-context';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { getProgrammeProgress, resetProgramme, startProgramme, toggleTask } from '@/services/programme-service';

export default function ProgrammeDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const { width } = useWindowDimensions();
  // Photo en portrait 4:5, calee en haut : le visage reste visible.
  const coverWidth = width;
  const colors = Colors[useColorScheme() ?? 'light'];
  const { user, userId } = useAuth();
  const french = !i18n.language || i18n.language.startsWith('fr');

  const programme = programmesFor(user?.gender).find((p) => p.id === id);
  const label = id ? PROGRAMME_LABELS[id] : undefined;

  const [checked, setChecked] = useState<string[]>([]);
  const [started, setStarted] = useState(false);
  const [loading, setLoading] = useState(true);
  const [starting, setStarting] = useState(false);
  const [openWeek, setOpenWeek] = useState(1);

  const load = useCallback(async () => {
    if (userId && id) {
      const progress = await getProgrammeProgress(userId, id);
      if (progress) {
        setChecked(progress.checkedTasks);
        setStarted(true);
        // On ouvre directement la premiere semaine pas encore finie.
        const next = programme?.weeks.find((w) => !w.tasks.every((task) => progress.checkedTasks.includes(task.id)));
        setOpenWeek(next?.weekNumber ?? 0);
      }
    }
    setLoading(false);
  }, [userId, id, programme]);

  useEffect(() => {
    load();
  }, [load]);

  if (!programme || !label) {
    return (
      <ThemedView style={[styles.container, styles.padded]}>
        <ScreenHeader title="Programme" onBack={() => router.back()} />
        <EmptyState
          title="Ce programme n’existe plus"
          text="La liste a été mise à jour. Choisis-en un autre, ta progression est gardée."
          actionLabel="Voir les programmes"
          onAction={() => router.replace('/(tabs)/programmes')}
        />
      </ThemedView>
    );
  }

  const total = countTasks(programme);
  const done = countChecked(programme, checked);

  const start = async () => {
    if (!userId || !id) return;
    setStarting(true);
    try {
      if (!DESIGN_PREVIEW) await startProgramme(userId, id);
      setChecked([]);
      setStarted(true);
      setOpenWeek(1);
    } catch {
      Alert.alert('Programme non démarré', 'Vérifie ta connexion internet, puis appuie à nouveau.');
    } finally {
      setStarting(false);
    }
  };

  /** La case se coche tout de suite ; si l'enregistrement echoue, on revient en arriere. */
  const toggle = async (taskId: string) => {
    if (!userId || !id) return;
    const before = checked;
    setChecked(before.includes(taskId) ? before.filter((x) => x !== taskId) : [...before, taskId]);
    if (DESIGN_PREVIEW) return;
    try {
      await toggleTask(userId, id, taskId, before);
    } catch {
      setChecked(before);
      Alert.alert('Non enregistré', 'Vérifie ta connexion internet, puis coche à nouveau.');
    }
  };

  const askReset = () => {
    Alert.alert(t('programmes.resetTitle'), t('programmes.resetDesc'), [
      { text: t('programmes.cancel'), style: 'cancel' },
      {
        text: t('programmes.reset'),
        style: 'destructive',
        onPress: async () => {
          if (!userId || !id) return;
          try {
            await resetProgramme(userId, id);
            setChecked([]);
            setOpenWeek(1);
          } catch {
            Alert.alert('Non enregistré', 'Vérifie ta connexion internet, puis recommence.');
          }
        },
      },
    ]);
  };

  const divider = { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border };
  const facts: [string, string][] = [
    ['Durée', '4 semaines'],
    ['Par jour', `${programme.minutes} minutes`],
    ['Premier effet', programme.firstResult],
    ['Il te faut', programme.needs],
  ];

  return (
    <ThemedView style={styles.container}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <View style={styles.cover}>
          <Image source={programme.image} style={[styles.coverImage, { width: coverWidth, height: coverWidth * 1.25 }]} resizeMode="cover" />
          <Pressable
            onPress={() => router.back()}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="Retour"
            style={[styles.back, { backgroundColor: colors.card }]}
          >
            <IconSymbol name="chevron.left" size={26} color={colors.text} />
          </Pressable>
        </View>

        <View style={styles.padded}>
          <Text style={[styles.title, { color: colors.text }]} accessibilityRole="header">
            {french ? label.fr : label.en}
          </Text>
          <Text style={[styles.why, { color: colors.text }]}>{programme.why}</Text>

          {loading ? (
            <ActivityIndicator color={colors.tint} style={styles.action} />
          ) : started ? (
            <View style={styles.action}>
              <Ruler value={done} max={total} height={20} />
              <Text style={[styles.count, { color: colors.textSecondary }]}>
                {done === total ? t('programmes.programCompleted') : `${done} sur ${total} ${t('programmes.tasksCompleted')}`}
              </Text>
              {done === total && (
                <Button
                  title="Refaire un scan"
                  variant="accent"
                  onPress={() => router.push('/scanner')}
                  style={styles.rescan}
                />
              )}
            </View>
          ) : (
            <Button
              title={t('programmes.startProgram')}
              variant="accent"
              loading={starting}
              onPress={start}
              style={styles.action}
            />
          )}

          <View style={styles.facts}>
            {facts.map(([key, value], i) => (
              <View key={key} style={[styles.fact, i > 0 && divider]}>
                <Text style={[styles.factKey, { color: colors.textSecondary }]}>{key}</Text>
                <Text style={[styles.factValue, { color: colors.text }]}>{value}</Text>
              </View>
            ))}
          </View>

          <SectionTitle>Semaine par semaine</SectionTitle>
          <View style={styles.weeks}>
            {programme.weeks.map((week) => {
              const open = openWeek === week.weekNumber;
              const count = week.tasks.filter((task) => checked.includes(task.id)).length;
              return (
                <Card key={week.weekNumber} style={styles.week}>
                  <Pressable
                    onPress={() => setOpenWeek(open ? 0 : week.weekNumber)}
                    accessibilityRole="button"
                    accessibilityState={{ expanded: open }}
                    style={styles.weekHeader}
                  >
                    <Text style={[styles.weekNumber, { color: colors.tint }]}>{week.weekNumber}</Text>
                    <Text style={[styles.weekTitle, { color: colors.text }]}>{week.title}</Text>
                    <Text style={[styles.weekCount, { color: colors.textSecondary }]}>
                      {count}/{week.tasks.length}
                    </Text>
                    <IconSymbol name={open ? 'chevron.up' : 'chevron.down'} size={20} color={colors.textSecondary} />
                  </Pressable>
                  {open &&
                    week.tasks.map((task) => {
                      const isChecked = checked.includes(task.id);
                      return (
                        <Pressable
                          key={task.id}
                          onPress={() => started && toggle(task.id)}
                          disabled={!started}
                          accessibilityRole="checkbox"
                          accessibilityState={{ checked: isChecked, disabled: !started }}
                          style={({ pressed }) => [styles.task, divider, { opacity: pressed ? 0.6 : 1 }]}
                        >
                          {started && (
                            <View
                              style={[
                                styles.check,
                                isChecked
                                  ? { backgroundColor: colors.tint, borderColor: colors.tint }
                                  : { borderColor: colors.rule },
                              ]}
                            >
                              {isChecked && <IconSymbol name="checkmark" size={15} color="#FFFFFF" />}
                            </View>
                          )}
                          <View style={styles.taskBody}>
                            <Text style={[styles.taskLabel, { color: isChecked ? colors.textSecondary : colors.text }]}>
                              {task.label}
                            </Text>
                            <Text style={[styles.taskHow, { color: colors.textSecondary }]}>{task.how}</Text>
                          </View>
                        </Pressable>
                      );
                    })}
                </Card>
              );
            })}
          </View>

          <SectionTitle>Ce que ça ne change pas</SectionTitle>
          <Text style={[styles.limits, { color: colors.textSecondary }]}>{programme.limits}</Text>

          {started && (
            <Pressable onPress={askReset} hitSlop={8} accessibilityRole="button" style={styles.reset}>
              <Text style={[styles.resetText, { color: colors.textSecondary }]}>Recommencer à zéro</Text>
            </Pressable>
          )}
        </View>
      </ScrollView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    paddingBottom: 48,
  },
  padded: {
    paddingHorizontal: Layout.screenPaddingHorizontal,
  },
  cover: {
    height: 360,
    overflow: 'hidden',
  },
  coverImage: {
    position: 'absolute',
    top: 0,
    left: 0,
  },
  back: {
    position: 'absolute',
    top: 48,
    left: Layout.screenPaddingHorizontal,
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    marginTop: 24,
    fontSize: 34,
    lineHeight: 40,
    fontWeight: '700',
    letterSpacing: -1.1,
  },
  why: {
    marginTop: 8,
    fontSize: 17,
    lineHeight: 26,
  },
  action: {
    marginTop: 20,
  },
  count: {
    marginTop: 8,
    fontSize: 15,
    lineHeight: 21,
  },
  rescan: {
    marginTop: 14,
  },
  facts: {
    marginTop: 20,
  },
  fact: {
    flexDirection: 'row',
    gap: 16,
    paddingVertical: 12,
  },
  factKey: {
    width: 104,
    fontSize: 15,
    lineHeight: 21,
  },
  factValue: {
    flex: 1,
    fontSize: 15,
    lineHeight: 21,
    fontWeight: '600',
  },
  weeks: {
    gap: Layout.cardGap,
  },
  week: {
    paddingVertical: 0,
  },
  weekHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: Layout.cardPadding,
  },
  weekNumber: {
    width: 18,
    fontSize: 22,
    lineHeight: 28,
    fontWeight: '700',
  },
  weekTitle: {
    flex: 1,
    fontSize: 18,
    lineHeight: 24,
    fontWeight: '600',
    letterSpacing: -0.3,
  },
  weekCount: {
    fontSize: 14,
    lineHeight: 20,
  },
  task: {
    flexDirection: 'row',
    gap: 12,
    paddingVertical: 14,
  },
  check: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  taskBody: {
    flex: 1,
  },
  taskLabel: {
    fontSize: 16,
    lineHeight: 23,
    fontWeight: '600',
  },
  taskHow: {
    marginTop: 2,
    fontSize: 15,
    lineHeight: 22,
  },
  limits: {
    fontSize: 16,
    lineHeight: 24,
  },
  reset: {
    alignSelf: 'center',
    marginTop: 32,
    paddingVertical: 8,
  },
  resetText: {
    fontSize: 15,
    fontWeight: '600',
  },
});
