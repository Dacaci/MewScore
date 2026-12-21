import { useCallback, useState } from 'react';
import { Alert, StyleSheet, View, ScrollView, ActivityIndicator } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';

import { ThemedView } from '@/components/themed-view';
import { ProgramCard } from '@/components/home/program-card';
import { ScoreHero } from '@/components/result/score-hero';
import { Button } from '@/components/ui/button';
import { ScreenHeader } from '@/components/ui/screen-header';
import { Text } from '@/components/ui/text';
import { useAuth } from '@/contexts/auth-context';
import { Colors } from '@/constants/theme';
import { Layout } from '@/constants/layout';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { preparePhoto } from '@/services/photo-store';
import { getLastScan, type LastScanData } from '@/services/scan-service';
import { analyzeLooksmax } from '@/services/looksmax-analysis';
import { formatScore } from '@/utils/format';
import { estimatePotential } from '@/utils/potential';
import { SCORE_GREEN } from '@/utils/score-color';

function todayLabel(): string {
  try {
    return new Date()
      .toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })
      .replace(/^./, (c) => c.toUpperCase());
  } catch {
    return '';
  }
}

export default function HomeScreen() {
  const router = useRouter();
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? 'light'];
  const { user, userId, isAuthenticated, isLoading } = useAuth();
  const [lastScan, setLastScan] = useState<LastScanData | null>(null);

  const scansRemaining = user?.scansRemaining ?? 0;
  const isPremium = user?.isPremium ?? false;
  const canScan = isAuthenticated && (scansRemaining > 0 || isPremium);

  useFocusEffect(
    useCallback(() => {
      if (!userId) return;
      let active = true;
      getLastScan(userId).then((scan) => {
        if (!active) return;
        setLastScan(scan);
      });
      return () => {
        active = false;
      };
    }, [userId])
  );

  const goToScanOrPaywall = () => {
    if (!isAuthenticated) {
      router.push('/(auth)/login');
      return false;
    }
    if (!canScan) {
      router.push('/paywall');
      return false;
    }
    return true;
  };

  const handleScanPress = () => {
    if (goToScanOrPaywall()) router.push('/scanner');
  };

  const handleImportPress = async () => {
    if (!goToScanOrPaywall()) return;

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.9,
    });

    if (!result.canceled && result.assets[0]) {
      try {
        const prepared = await preparePhoto(result.assets[0]);
        if (!prepared) throw new Error('Photo illisible');
        router.push({ pathname: '/result', params: { photoUri: prepared.uri } });
      } catch (error) {
        console.error('Error preparing picture:', error);
        Alert.alert('Photo non utilisable', 'Choisis-en une autre.');
      }
    }
  };

  if (isLoading) {
    return (
      <ThemedView style={styles.container}>
        <View style={styles.loadingCenter}>
          <ActivityIndicator size="large" color={colors.tint} />
        </View>
      </ThemedView>
    );
  }

  const score = lastScan?.pslRating;
  const hasScore = typeof score === 'number';
  // Meme potentiel que sur l'ecran de resultat.
  let computedPotential: number | undefined;
  if (hasScore && lastScan?.rawAttributes) {
    try {
      computedPotential = analyzeLooksmax(
        lastScan.rawAttributes,
        score,
        lastScan.tier,
        user?.gender ?? undefined,
        lastScan.landmarkMetrics ?? null,
        user?.age ?? undefined,
        lastScan.detailedScores,
      ).potentialPSL;
    } catch {
      computedPotential = undefined;
    }
  }
  const potential = hasScore ? estimatePotential(score, computedPotential) : null;

  const stats: { label: string; value: string; color?: string }[] = [
    { label: isPremium ? 'Scans' : scansRemaining > 1 ? 'Scans restants' : 'Scan restant', value: isPremium ? 'Illimités' : String(scansRemaining) },
    ...(potential ? [{ label: 'Potentiel', value: formatScore(potential), color: SCORE_GREEN }] : []),
    ...(hasScore && user?.bestScore ? [{ label: 'Meilleure note', value: formatScore(user.bestScore) }] : []),
  ];

  return (
    <ThemedView style={styles.container}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        <ScreenHeader title={hasScore ? 'Ta note' : 'Ta première note'} subtitle={todayLabel()} />

        <ScoreHero
          key={hasScore ? 'score' : 'empty'}
          score={hasScore ? score : undefined}
          tier={hasScore ? lastScan?.tier : undefined}
        >
          {!hasScore && (
            <Text style={[styles.intro, { color: colors.textSecondary }]}>
              Une photo de face suffit. Résultat en quelques secondes.
            </Text>
          )}
        </ScoreHero>

        {isAuthenticated && (
          <View style={[styles.stats, { borderColor: colors.border }]}>
            {stats.map((stat) => (
              <View key={stat.label} style={styles.stat}>
                <Text style={[styles.statValue, { color: stat.color ?? colors.text }]} numberOfLines={1}>
                  {stat.value}
                </Text>
                <Text style={[styles.statLabel, { color: colors.textSecondary }]}>{stat.label}</Text>
              </View>
            ))}
          </View>
        )}

        {/* Une seule action principale, juste sous la note */}
        <View style={styles.actions}>
          {!isAuthenticated ? (
            <Button title="Se connecter" variant="accent" onPress={() => router.push('/(auth)/login')} />
          ) : canScan ? (
            <>
              <Button title="Scanner mon visage" variant="accent" onPress={handleScanPress} />
              <Button title="Importer une photo" variant="secondary" onPress={handleImportPress} />
            </>
          ) : (
            <Button title="Débloquer plus de scans" variant="accent" onPress={() => router.push('/paywall')} />
          )}
        </View>

        {hasScore && (
          <ProgramCard
            score={score}
            potential={potential ?? score}
            scores={lastScan?.detailedScores}
            gender={user?.gender}
            isPremium={isPremium}
            onLockedPress={() =>
              router.push({
                pathname: '/paywall',
                params: { score: String(score), potential: potential ? String(potential) : undefined },
              })
            }
          />
        )}
      </ScrollView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  loadingCenter: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: Layout.screenPaddingHorizontal,
    paddingBottom: 40,
  },
  intro: {
    marginTop: 18,
    maxWidth: 280,
    fontSize: 16,
    lineHeight: 23,
    textAlign: 'center',
  },
  stats: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 28,
    paddingVertical: 14,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  stat: {
    flex: 1,
  },
  statValue: {
    fontSize: 22,
    lineHeight: 28,
    fontWeight: '700',
    letterSpacing: -0.6,
  },
  statLabel: {
    fontSize: 13,
    lineHeight: 18,
  },
  actions: {
    gap: Layout.cardGap,
    marginTop: 20,
    marginBottom: 20,
  },
});
