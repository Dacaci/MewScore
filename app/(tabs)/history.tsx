import { useCallback, useState } from 'react';
import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';

import { ProblemsAlert } from '@/components/result/problems-alert';
import { ScanReport } from '@/components/result/scan-report';
import { ScoreGrid } from '@/components/result/score-grid';
import { ScoreHero } from '@/components/result/score-hero';
import { ThemedView } from '@/components/themed-view';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { LockedList } from '@/components/ui/locked-list';
import { ScreenHeader } from '@/components/ui/screen-header';
import { Layout } from '@/constants/layout';
import { Colors } from '@/constants/theme';
import { useAuth } from '@/contexts/auth-context';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { formatScanDate, getLastScan, type LastScanData } from '@/services/scan-service';
import { collectProblems } from '@/utils/problems';
import { SCORE_RED } from '@/utils/score-color';

/** Le dernier scan, avec le meme contenu que l'ecran de resultat. */
export default function LastScanScreen() {
  const router = useRouter();
  const colors = Colors[useColorScheme() ?? 'light'];
  const { user, userId, isAuthenticated, isLoading } = useAuth();

  const [scan, setScan] = useState<LastScanData | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  // Recharge a chaque retour sur l'onglet : un nouveau scan apparait tout de suite.
  useFocusEffect(
    useCallback(() => {
      if (!userId) {
        setLoaded(true);
        return;
      }
      let active = true;
      getLastScan(userId).then((last) => {
        if (!active) return;
        setScan(last);
        setLoaded(true);
      });
      return () => {
        active = false;
      };
    }, [userId]),
  );

  const refresh = async () => {
    if (!userId) return;
    setRefreshing(true);
    setScan(await getLastScan(userId));
    setRefreshing(false);
  };

  if (isLoading || !loaded) {
    return (
      <ThemedView style={[styles.container, styles.center]}>
        <ActivityIndicator size="large" color={colors.tint} />
      </ThemedView>
    );
  }

  if (!scan) {
    return (
      <ThemedView style={[styles.container, styles.padded]}>
        <ScreenHeader title="Dernier scan" />
        <EmptyState
          title="Aucun scan pour l’instant"
          text="Ta note, tes problèmes détectés et tes conseils s’afficheront ici."
          actionLabel={isAuthenticated ? 'Faire mon premier scan' : 'Se connecter'}
          onAction={() => (isAuthenticated ? router.push('/scanner') : router.push('/(auth)/login'))}
        />
      </ThemedView>
    );
  }

  // Le texte redige n'existe que pour les scans detailles : un acheteur du pack garde donc l'acces au sien.
  const unlocked = (user?.isPremium ?? false) || !!scan.summary;
  const problems = collectProblems([scan.weaknesses], scan.detailedScores);
  const openPaywall = () =>
    router.push({
      pathname: '/paywall',
      params: { score: scan.pslRating != null ? String(scan.pslRating) : undefined, weaknesses: String(problems.length) },
    });

  return (
    <ThemedView style={styles.container}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.tint} />}
      >
        <ScreenHeader title="Dernier scan" subtitle={scan.createdAt ? formatScanDate(scan.createdAt) : undefined} />
        <ScoreHero score={scan.pslRating} tier={scan.tier} size={176} />
        {problems.length > 0 && <ProblemsAlert count={problems.length} style={styles.alert} />}

        {scan.detailedScores && (
          <ScoreGrid scores={scan.detailedScores} locked={!unlocked} onUnlockPress={openPaywall} />
        )}

        {unlocked ? (
          <>
            <ScanReport
              summary={scan.summary}
              problems={problems}
              strengths={scan.strengths}
              improvements={scan.improvements}
              tips={scan.looksmaxingTips}
              metrics={scan.landmarkMetrics}
              metricDescriptions={scan.metricDescriptions}
            />
            <View style={styles.actions}>
              {scan.rawAttributes && (
                <Button
                  title="Analyse par catégorie"
                  onPress={() =>
                    router.push({
                      pathname: '/analysis',
                      params: {
                        rawAttributes: JSON.stringify(scan.rawAttributes),
                        pslRating: scan.pslRating?.toString(),
                        tier: scan.tier,
                        landmarkMetrics: scan.landmarkMetrics ? JSON.stringify(scan.landmarkMetrics) : undefined,
                        detailedScores: scan.detailedScores ? JSON.stringify(scan.detailedScores) : undefined,
                      },
                    })
                  }
                />
              )}
              <Button title="Refaire un scan" variant="secondary" onPress={() => router.push('/scanner')} />
            </View>
          </>
        ) : (
          <>
            <LockedList
              title="Le reste de ton analyse"
              items={[
                {
                  label: 'À améliorer',
                  detail: `${problems.length} ${problems.length > 1 ? 'problèmes' : 'problème'}`,
                  detailColor: SCORE_RED,
                },
                { label: 'Tes points forts' },
                { label: 'Tes conseils personnalisés' },
                { label: 'Tes 11 mesures du visage' },
              ]}
              onPress={openPaywall}
            />
            <Button title="Débloquer mon analyse" variant="accent" onPress={openPaywall} style={styles.unlock} />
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
  alert: {
    marginTop: 24,
    marginBottom: Layout.cardGap,
  },
  actions: {
    gap: Layout.cardGap,
    marginTop: Layout.sectionGap,
  },
  unlock: {
    marginTop: 20,
  },
});
