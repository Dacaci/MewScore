import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, View, ScrollView, ActivityIndicator } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { ProgramCard } from '@/components/home/program-card';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Halo } from '@/components/ui/halo';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { Text } from '@/components/ui/text';
import { useAuth } from '@/contexts/auth-context';
import { DESIGN_PREVIEW } from '@/config/design-preview';
import { Colors } from '@/constants/theme';
import { Layout } from '@/constants/layout';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { setPhotoBase64 } from '@/services/photo-store';
import { getLastScan, type LastScanData } from '@/services/scan-service';
import { analyzeLooksmax } from '@/services/looksmax-analysis';
import { formatScore } from '@/utils/format';
import { estimatePotential } from '@/utils/potential';
import { SCORE_GREEN } from '@/utils/score-color';

/** Scan de demonstration du mode apercu design (developpement uniquement). */
const PREVIEW_SCAN: LastScanData = {
  pslRating: 6.8,
  tier: 'htn',
  rawAttributes: {
    beauty: { female_score: 71, male_score: 68 },
    skinstatus: { dark_circle: 38, stain: 22, acne: 18, health: 9 },
    age: { value: 27 },
    gender: { value: 'Male' },
    emotion: { neutral: 80, happiness: 20 },
    facequality: { value: 88, threshold: 70 },
  },
  detailedScores: {
    symmetry: 82, skin: 61, jawline: 74, eyeArea: 58, cheekbones: 77,
    eyebrows: 63, glow: 66, hair: 75, harmony: 79,
  },
};

function todayLabel(): string {
  try {
    return new Date()
      .toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })
      .toUpperCase();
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
  const streak = user?.currentStreak ?? 0;

  useFocusEffect(
    useCallback(() => {
      if (DESIGN_PREVIEW) {
        setLastScan(PREVIEW_SCAN);
        return;
      }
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
      quality: 0.8,
      base64: true,
    });

    if (!result.canceled && result.assets[0]) {
      setPhotoBase64(result.assets[0].base64 ?? null);
      router.push({
        pathname: '/result',
        params: { photoUri: result.assets[0].uri },
      });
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
      ).potentialPSL;
    } catch {
      computedPotential = undefined;
    }
  }
  const potential = hasScore ? estimatePotential(score, computedPotential) : null;

  return (
    <ThemedView style={styles.container}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        {/* En-tete facon Apple : date + grand titre */}
        <Text style={[styles.date, { color: colors.textSecondary }]}>{todayLabel()}</Text>
        <ThemedText type="title">Résumé</ThemedText>

        {/* Halo : la note */}
        <Card style={styles.haloCard}>
          <Halo key={hasScore ? 'score' : 'empty'} value={hasScore ? score : 0} max={10} size={176} animated={hasScore}>
            <Text style={[styles.haloScore, { color: colors.text }]}>{hasScore ? formatScore(score) : '—'}</Text>
          </Halo>
          <Text style={[styles.haloLabel, { color: colors.text }]}>{hasScore ? 'Ta note' : 'Ta note t’attend'}</Text>
          <Text style={[styles.haloSub, { color: colors.textSecondary }]}>
            {hasScore
              ? user?.bestScore
                ? `Meilleure note : ${formatScore(user.bestScore)}`
                : 'Dernière analyse'
              : 'Fais ton premier scan pour découvrir ta note.'}
          </Text>
        </Card>

        {/* Tuiles */}
        {isAuthenticated && (
          <View style={styles.tiles}>
            <Card style={styles.tile}>
              <Text style={[styles.tileLabel, { color: colors.textSecondary }]}>Scans</Text>
              <Text style={[styles.tileValue, { color: colors.text }]}>
                {isPremium ? 'Illimités' : String(scansRemaining)}
              </Text>
            </Card>
            {potential ? (
              <Card style={styles.tile}>
                <Text style={[styles.tileLabel, { color: colors.textSecondary }]}>Potentiel</Text>
                <Text style={[styles.tileValue, { color: SCORE_GREEN }]}>
                  {formatScore(potential)} <Text style={[styles.tileUnit, { color: colors.textSecondary }]}>/10</Text>
                </Text>
              </Card>
            ) : (
              <Card style={styles.tile}>
                <Text style={[styles.tileLabel, { color: colors.textSecondary }]}>Série</Text>
                <Text style={[styles.tileValue, { color: colors.text }]}>
                  {streak} <Text style={[styles.tileUnit, { color: colors.textSecondary }]}>{streak > 1 ? 'jours' : 'jour'}</Text>
                </Text>
              </Card>
            )}
          </View>
        )}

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

        {/* Actions */}
        <View style={styles.actions}>
          <Button title="Scanner mon visage" onPress={handleScanPress} />
          <Pressable
            onPress={handleImportPress}
            accessibilityRole="button"
            style={({ pressed }) => [styles.importRow, { backgroundColor: colors.card, opacity: pressed ? 0.7 : 1 }]}
          >
            <IconSymbol name="photo.fill" size={20} color={colors.text} />
            <Text style={[styles.importText, { color: colors.text }]}>Importer une photo</Text>
            <IconSymbol name="chevron.right" size={18} color={colors.textSecondary} />
          </Pressable>
        </View>

        {isAuthenticated && !canScan && (
          <Button title="Débloquer plus de scans" variant="accent" onPress={() => router.push('/paywall')} />
        )}

        {!isAuthenticated && (
          <View style={styles.authContainer}>
            <Text style={[styles.authText, { color: colors.textSecondary }]}>
              Connecte-toi pour commencer ton analyse.
            </Text>
            <Button title="Se connecter" onPress={() => router.push('/(auth)/login')} style={styles.authButton} />
          </View>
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
    paddingTop: Layout.screenPaddingTop - 16,
    paddingHorizontal: Layout.screenPaddingHorizontal - 4,
    paddingBottom: 40,
  },
  date: {
    fontSize: 13,
    fontWeight: '600',
    letterSpacing: 0.2,
    marginBottom: 2,
  },
  haloCard: {
    alignItems: 'center',
    paddingVertical: 28,
    marginTop: 20,
  },
  haloScore: {
    fontSize: 46,
    fontWeight: '600',
    letterSpacing: -1.5,
  },
  haloLabel: {
    fontSize: 17,
    fontWeight: '600',
    marginTop: 16,
    letterSpacing: -0.3,
  },
  haloSub: {
    fontSize: 14,
    marginTop: 4,
    textAlign: 'center',
  },
  tiles: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 12,
  },
  tile: {
    flex: 1,
  },
  tileLabel: {
    fontSize: 13,
    fontWeight: '500',
  },
  tileValue: {
    fontSize: 24,
    fontWeight: '600',
    letterSpacing: -0.6,
    marginTop: 4,
  },
  tileUnit: {
    fontSize: 15,
    fontWeight: '400',
  },
  actions: {
    gap: 12,
    marginTop: 24,
    marginBottom: 12,
  },
  importRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 16,
    paddingHorizontal: 16,
    borderRadius: 14,
  },
  importText: {
    flex: 1,
    fontSize: 16,
    fontWeight: '500',
  },
  authContainer: {
    alignItems: 'center',
    paddingVertical: 24,
    gap: 16,
  },
  authText: {
    fontSize: 15,
    textAlign: 'center',
  },
  authButton: {
    minWidth: 220,
  },
});
