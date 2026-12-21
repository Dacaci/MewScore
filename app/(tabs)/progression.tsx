import { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';

import { ScoreChart } from '@/components/analytics/score-chart';
import { ThemedView } from '@/components/themed-view';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { LockedList } from '@/components/ui/locked-list';
import { Ruler } from '@/components/ui/ruler';
import { ScreenHeader, SectionTitle } from '@/components/ui/screen-header';
import { Text } from '@/components/ui/text';
import { Layout } from '@/constants/layout';
import { Colors } from '@/constants/theme';
import { useAuth } from '@/contexts/auth-context';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { getNextTierGoal } from '@/services/face-analysis-service';
import { formatScanDate, getUserScans, resetProgression, type ScanWithId } from '@/services/scan-service';
import { formatScore } from '@/utils/format';

const MAX_POINTS = 12;
const LIST_SIZE = 6;

const noteOf = (scan: ScanWithId) => scan.pslRating ?? scan.globalScore;

export default function ProgressionScreen() {
  const router = useRouter();
  const colors = Colors[useColorScheme() ?? 'light'];
  const { user, userId, isAuthenticated, isLoading, refreshUserData } = useAuth();
  const isPremium = user?.isPremium ?? false;

  const [scans, setScans] = useState<ScanWithId[] | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  useFocusEffect(
    useCallback(() => {
      if (!userId) return;
      let active = true;
      getUserScans(userId, 50).then((all) => active && setScans(all));
      return () => {
        active = false;
      };
    }, [userId]),
  );

  const refresh = async () => {
    if (!userId) return;
    setRefreshing(true);
    setScans(await getUserScans(userId, 50));
    setRefreshing(false);
  };

  if (isLoading || (isAuthenticated && !scans)) {
    return (
      <ThemedView style={[styles.container, styles.center]}>
        <ActivityIndicator size="large" color={colors.tint} />
      </ThemedView>
    );
  }

  // Du plus recent au plus ancien, seulement les scans qui ont une note.
  const rated = (scans ?? []).filter((scan) => typeof noteOf(scan) === 'number');

  if (rated.length === 0) {
    return (
      <ThemedView style={[styles.container, styles.padded]}>
        <ScreenHeader title="Progression" />
        <EmptyState
          title="Ta courbe commence au premier scan"
          text="Refais-en un toutes les deux semaines, avec la même lumière, pour voir ce qui change."
          actionLabel={isAuthenticated ? 'Faire mon premier scan' : 'Se connecter'}
          onAction={() => (isAuthenticated ? router.push('/scanner') : router.push('/(auth)/login'))}
        />
      </ThemedView>
    );
  }

  const notes = rated.map((scan) => noteOf(scan) as number);
  const latest = notes[0];
  const first = notes[notes.length - 1];
  const change = Math.round((latest - first) * 10) / 10;
  const best = Math.max(...notes);
  const average = notes.reduce((sum, n) => sum + n, 0) / notes.length;
  const goal = getNextTierGoal(latest);
  const divider = { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border };

  const changeText =
    rated.length < 2
      ? 'Refais un scan dans deux semaines pour comparer.'
      : change === 0
        ? `Stable depuis ton premier scan (${rated.length} scans).`
        : `${change > 0 ? '+' : '−'}${formatScore(Math.abs(change))} depuis ton premier scan (${rated.length} scans).`;

  const points = rated
    .slice(0, MAX_POINTS)
    .reverse()
    .map((scan) => ({ score: noteOf(scan) as number, label: formatScanDate(scan.createdAt) }));

  const askReset = () => {
    Alert.alert('Effacer ma progression ?', 'Tous tes scans et tes notes seront supprimés. C’est définitif.', [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Tout effacer',
        style: 'destructive',
        onPress: async () => {
          if (!userId) return;
          const result = await resetProgression(userId);
          if (result.success) {
            setScans([]);
            await refreshUserData();
          } else {
            Alert.alert('Rien n’a été effacé', result.error ?? 'Vérifie ta connexion internet, puis recommence.');
          }
        },
      },
    ]);
  };

  return (
    <ThemedView style={styles.container}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.tint} />}
      >
        <ScreenHeader title="Progression" />

        <Text style={[styles.big, { color: colors.text }]}>{formatScore(latest)}</Text>
        <Text style={[styles.change, { color: colors.textSecondary }]}>{changeText}</Text>

        {isPremium ? (
          <>
            {points.length > 1 && (
              <Card style={styles.chart}>
                <ScoreChart points={points} />
              </Card>
            )}

            <View style={styles.stats}>
              <View style={styles.stat}>
                <Text style={[styles.statValue, { color: colors.text }]}>{formatScore(best)}</Text>
                <Text style={[styles.statLabel, { color: colors.textSecondary }]}>Meilleure note</Text>
              </View>
              <View style={styles.stat}>
                <Text style={[styles.statValue, { color: colors.text }]}>{formatScore(average)}</Text>
                <Text style={[styles.statLabel, { color: colors.textSecondary }]}>Moyenne</Text>
              </View>
              {user?.bestFeature ? (
                <View style={styles.stat}>
                  <Text style={[styles.statValue, { color: colors.text }]} numberOfLines={1} adjustsFontSizeToFit>
                    {user.bestFeature}
                  </Text>
                  <Text style={[styles.statLabel, { color: colors.textSecondary }]}>Meilleur atout</Text>
                </View>
              ) : null}
            </View>

            {goal && (
              <>
                <SectionTitle>Prochain niveau</SectionTitle>
                <Text style={[styles.goal, { color: colors.text }]}>
                  {goal.label} : encore {formatScore(goal.gap)} pour atteindre {formatScore(goal.nextMin)}.
                </Text>
                <Ruler value={latest} max={10} potential={goal.nextMin} height={20} style={styles.goalRuler} />
              </>
            )}

            <SectionTitle>Tes scans</SectionTitle>
            <Card style={styles.list}>
              {rated.slice(0, LIST_SIZE).map((scan, i) => (
                <View key={scan.id} style={[styles.row, i > 0 && divider]}>
                  <Text style={[styles.rowDate, { color: colors.text }]}>{formatScanDate(scan.createdAt)}</Text>
                  <Text style={[styles.rowScore, { color: colors.text }]}>{formatScore(notes[i])}</Text>
                </View>
              ))}
            </Card>
            <Button title="Refaire un scan" onPress={() => router.push('/scanner')} style={styles.action} />

            <Pressable onPress={askReset} hitSlop={8} accessibilityRole="button" style={styles.reset}>
              <Text style={[styles.resetText, { color: colors.error }]}>Effacer ma progression</Text>
            </Pressable>
          </>
        ) : (
          <>
            <View style={styles.locked}>
              <LockedList
                title="Ton suivi complet"
                items={[
                  { label: 'La courbe de tes notes' },
                  { label: 'Ta meilleure note et ta moyenne' },
                  { label: 'Ce qu’il te manque pour le niveau suivant' },
                ]}
                onPress={() => router.push('/paywall')}
              />
            </View>
            <Button
              title="Débloquer mon suivi"
              variant="accent"
              onPress={() => router.push('/paywall')}
              style={styles.action}
            />
          </>
        )}
      </ScrollView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  center: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  padded: {
    paddingHorizontal: Layout.screenPaddingHorizontal,
  },
  content: {
    paddingHorizontal: Layout.screenPaddingHorizontal,
    paddingBottom: 40,
  },
  big: {
    fontSize: 72,
    lineHeight: 78,
    fontWeight: '600',
    letterSpacing: -3.2,
  },
  change: {
    fontSize: 16,
    lineHeight: 23,
  },
  chart: {
    marginTop: 20,
  },
  stats: {
    flexDirection: 'row',
    gap: 16,
    marginTop: 24,
  },
  stat: {
    flex: 1,
  },
  statValue: {
    fontSize: 24,
    lineHeight: 30,
    fontWeight: '700',
    letterSpacing: -0.7,
  },
  statLabel: {
    fontSize: 14,
    lineHeight: 20,
  },
  goal: {
    fontSize: 16,
    lineHeight: 23,
  },
  goalRuler: {
    marginTop: 12,
  },
  list: {
    paddingVertical: 4,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 50,
  },
  rowDate: {
    fontSize: 16,
  },
  rowScore: {
    fontSize: 18,
    fontWeight: '700',
  },
  locked: {
    marginTop: 24,
  },
  action: {
    marginTop: 20,
  },
  reset: {
    alignSelf: 'center',
    marginTop: 24,
    paddingVertical: 8,
  },
  resetText: {
    fontSize: 15,
    fontWeight: '600',
  },
});
