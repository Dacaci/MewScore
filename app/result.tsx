import { useEffect, useMemo, useState, useRef } from 'react';
import { StyleSheet, View, Image, Pressable, ScrollView, Animated } from 'react-native';
import { Text } from '@/components/ui/text';
import { useLocalSearchParams, useRouter } from 'expo-router';

import { ThemedView } from '@/components/themed-view';
import { Button } from '@/components/ui/button';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { ProblemsAlert } from '@/components/result/problems-alert';
import { ScanReport } from '@/components/result/scan-report';
import { ScoreGrid } from '@/components/result/score-grid';
import { ScoreHero } from '@/components/result/score-hero';
import { LockedList } from '@/components/ui/locked-list';
import { Ruler } from '@/components/ui/ruler';
import { useAuth } from '@/contexts/auth-context';
import { Colors } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { decrementScansRemaining, decrementDetailedReports } from '@/services/auth-service';
import { analyzeFace, AnalysisResult, AnalysisError } from '@/services/face-analysis-service';
import { clearPreparedPhoto, getPreparedPhoto, type PreparedPhoto } from '@/services/photo-store';
import { saveScan } from '@/services/scan-service';
import { analyzeLooksmax } from '@/services/looksmax-analysis';
import { Layout } from '@/constants/layout';
import { TIER_INFO } from '@/types/firebase';
import { formatScore } from '@/utils/format';
import { DESIGN_PREVIEW } from '@/config/design-preview';
import { AnalysisLoading } from '@/components/result/analysis-loading';
import { FaceProblemsMap } from '@/components/result/face-problems-map';
import { ShareScoreButton } from '@/components/result/share-score';
import { estimatePotential } from '@/utils/potential';
import { collectProblems } from '@/utils/problems';
import { ImprovedFaceCard } from '@/components/result/improved-face-card';
import { generateImprovedFace } from '@/services/improved-face-service';
import { SCORE_GREEN, SCORE_RED } from '@/utils/score-color';

/** Photo de demonstration du mode apercu design (jamais en production). */
const PREVIEW_PHOTO = require('@/assets/images/programmes/2symetrie.jpg');

/** Adresse de la photo d'apercu (web : require renvoie deja une adresse ; mobile : on la resout). */
function previewPhotoUri(): string | undefined {
  const asset = PREVIEW_PHOTO as unknown;
  if (typeof asset === 'string') return asset;
  if (asset && typeof asset === 'object' && 'uri' in asset) return String((asset as { uri: string }).uri);
  return Image.resolveAssetSource?.(PREVIEW_PHOTO)?.uri;
}

export default function ResultScreen() {
  const router = useRouter();
  const { photoUri } = useLocalSearchParams<{ photoUri: string }>();
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? 'light'];
  const { user, userId, refreshUserData } = useAuth();

  const [isAnalyzing, setIsAnalyzing] = useState(true);
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [error, setError] = useState<AnalysisError | null>(null);
  // Le resultat ne s'affiche qu'une fois le chargement arrive a 100 %.
  const [revealReady, setRevealReady] = useState(false);
  const hasAnalyzed = useRef(false);
  // Visage ameliore (abonnes / rapport detaille) : genere en arriere-plan apres l'analyse.
  const [improvedFace, setImprovedFace] = useState<string | null>(null);
  const [improvedLoading, setImprovedLoading] = useState(false);
  const wasDetailedScan = useRef(false);

  useEffect(() => {
    if (hasAnalyzed.current) {
      return;
    }
    hasAnalyzed.current = true;

    const runAnalysis = async () => {
      setIsAnalyzing(true);
      setError(null);

      // Mode apercu design : pas de vraie photo, l'analyse est simulee.
      const photo: PreparedPhoto | null =
        getPreparedPhoto() ?? (DESIGN_PREVIEW ? { uri: '', base64: '', width: 1408, height: 768 } : null);

      if (!photo) {
        setError({
          code: 'API_ERROR',
          message: "La photo n'a pas pu être utilisée. Reprends une photo.",
        });
        setIsAnalyzing(false);
        return;
      }

      clearPreparedPhoto();

      const isPremium = user?.isPremium ?? false;
      const detailedReports = user?.detailedReportsRemaining ?? 0;
      const shouldShowDetails = isPremium || detailedReports > 0;
      wasDetailedScan.current = shouldShowDetails;

      const analysisResult = await analyzeFace(photo, shouldShowDetails, user?.gender, user?.age);

      if (analysisResult.success) {
        setResult(analysisResult.result);
        // La note s'affiche tout de suite : l'enregistrement du scan se fait derriere.
        setIsAnalyzing(false);

        if (shouldShowDetails) {
          setImprovedLoading(true);
          const improved = DESIGN_PREVIEW
            ? new Promise<string | null>((resolve) =>
                setTimeout(() => resolve(previewPhotoUri() ?? null), 1500),
              )
            : generateImprovedFace({
                photoBase64: photo.base64,
                gender: user?.gender,
                problems: analysisResult.result.weaknesses ?? [],
              });
          improved.then((uri) => {
            setImprovedFace(uri);
            setImprovedLoading(false);
          });
        }

        if (userId && photoUri && !DESIGN_PREVIEW) {
          try {
            await saveScan({
              userId,
              photoUri,
              pslRating: analysisResult.result.pslRating,
              tier: analysisResult.result.tier,
              percentile: analysisResult.result.percentile,
              strengths: analysisResult.result.strengths,
              weaknesses: analysisResult.result.weaknesses,
              improvements: analysisResult.result.improvements,
              summary: analysisResult.result.summary,
              looksmaxingTips: analysisResult.result.looksmaxingTips,
              rawAttributes: analysisResult.result.rawData,
              detailedScores: analysisResult.result.detailedScores,
              user: user ?? undefined,
              bestFeature: analysisResult.result.bestFeature,
              landmarkMetrics: analysisResult.result.landmarkMetrics,
              metricDescriptions: analysisResult.result.metricDescriptions,
            });
          } catch (err) {
            console.error('Error saving scan:', err);
          }
        }

        if (userId && !isPremium && !DESIGN_PREVIEW) {
          try {
            await decrementScansRemaining(userId);
            if (shouldShowDetails) {
              await decrementDetailedReports(userId);
            }
            await refreshUserData();
          } catch (err) {
            console.error('Error decrementing scans:', err);
          }
        }
      } else {
        setError(analysisResult.error);
      }

      setIsAnalyzing(false);
    };

    runAnalysis();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);


  // useMemo doit être appelé à chaque rendu (règles des Hooks) — avant tout return conditionnel
  const looksmax = useMemo(() => {
    if (!result?.rawData) return null;
    return analyzeLooksmax(
      result.rawData,
      result.pslRating,
      result.tier,
      user?.gender ?? undefined,
      result.landmarkMetrics ?? null,
      user?.age ?? undefined,
      result.detailedScores,
    );
  }, [result, user?.gender, user?.age]);

  // Problemes de toutes les sources (analyse, metriques, zones faibles), sans doublon, 3 a 6.
  const displayWeaknesses = useMemo(
    () => (result ? collectProblems([result.weaknesses], result.detailedScores) : []),
    [result],
  );

  /** Potentiel : celui de l'analyse s'il est calcule, sinon +1,5 (moyenne annoncee), plafonne a 10. */
  const potentialScore = result ? estimatePotential(result.pslRating, looksmax?.potentialPSL) : null;

  // Le bouton principal pulse doucement pour attirer l'oeil.
  const pulseAnim = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (!revealReady) return;
    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, { toValue: 1.03, duration: 1200, useNativeDriver: true }),
        Animated.timing(pulseAnim, { toValue: 1, duration: 1200, useNativeDriver: true }),
      ]),
    );
    pulse.start();
    return () => pulse.stop();
  }, [revealReady, pulseAnim]);

  if (error) {
    return (
      <ThemedView style={styles.container}>
        <View style={styles.errorContainer}>
          {photoUri && <Image source={{ uri: photoUri }} style={styles.errorPhoto} />}
          <Text style={[styles.errorTitle, { color: colors.text }]}>On reprend la photo ?</Text>
          <Text style={[styles.errorText, { color: colors.text }]}>{error.message}</Text>
          <View style={styles.errorTips}>
            {['Visage bien de face, téléphone à hauteur des yeux', 'Face à une fenêtre, pas dos à la lumière', 'Une seule personne sur la photo'].map((tip) => (
              <Text key={tip} style={[styles.errorTip, { color: colors.textSecondary }]}>
                {tip}
              </Text>
            ))}
          </View>
          <View style={styles.errorActions}>
            <Button title="Reprendre une photo" variant="accent" onPress={() => router.replace('/scanner')} />
            <Button title="Retour à l’accueil" variant="secondary" onPress={() => router.replace('/(tabs)')} />
          </View>
        </View>
      </ThemedView>
    );
  }

  if (!revealReady || !result) {
    return <AnalysisLoading photoUri={photoUri} finished={!isAnalyzing} onDone={() => setRevealReady(true)} />;
  }

  const isDetailed = wasDetailedScan.current;
  // Chaque scan affiche au moins un probleme : la zone la plus faible de l'analyse.
  const problemCount = Math.max(1, displayWeaknesses.length);
  const photoSource = photoUri ? { uri: photoUri } : DESIGN_PREVIEW ? PREVIEW_PHOTO : null;
  const tierInfo = TIER_INFO[result.tier];

  const openPaywall = () =>
    router.push({
      pathname: '/paywall',
      params: {
        score: String(result.pslRating),
        weaknesses: String(problemCount),
        potential: potentialScore ? String(potentialScore) : undefined,
        photoUri: photoUri || (DESIGN_PREVIEW ? previewPhotoUri() : undefined),
      },
    });

  const percentileText = (value: string) => {
    const group = user?.gender === 'homme' ? 'des hommes' : user?.gender === 'femme' ? 'des femmes' : 'des gens';
    return `Tu fais mieux que ${value} ${group}${user?.age ? ' de ton âge' : ''}`;
  };

  // Le haut de l'ecran est le meme pour tout le monde : la note, le niveau, les problemes sur la photo.
  const top = (
    <>
      <ScoreHero score={result.pslRating} tier={result.tier}>
        {isDetailed ? (
          <Text style={[styles.percentile, { color: colors.text }]}>{percentileText(`${100 - result.percentile} %`)}</Text>
        ) : (
          <Pressable onPress={openPaywall} style={styles.lockedPercentile} hitSlop={8} accessibilityRole="button">
            <IconSymbol name="lock.fill" size={15} color={colors.tint} />
            <Text style={[styles.percentile, styles.noMargin, { color: colors.text }]}>{percentileText('•• %')}</Text>
          </Pressable>
        )}
        <ShareScoreButton score={result.pslRating} tierLabel={tierInfo.label} tierColor={tierInfo.color} />
      </ScoreHero>

      <ProblemsAlert count={problemCount} style={styles.alert} />
      {result.faceMap && photoSource && (
        <FaceProblemsMap
          source={photoSource}
          faceMap={result.faceMap}
          problems={displayWeaknesses.length > 0 ? displayWeaknesses : ['Point à améliorer']}
          locked={!isDetailed}
          onPress={isDetailed ? undefined : openPaywall}
        />
      )}
      {potentialScore && photoSource && (!isDetailed || improvedFace || improvedLoading) && (
        <ImprovedFaceCard
          before={photoSource}
          after={improvedFace}
          score={result.pslRating}
          potential={potentialScore}
          locked={!isDetailed}
          loading={improvedLoading}
          onPress={isDetailed ? undefined : openPaywall}
        />
      )}
      {potentialScore && (
        <View style={styles.potential}>
          <View style={styles.potentialRow}>
            <View style={styles.flex}>
              <Text style={[styles.potentialValue, { color: colors.text }]}>{formatScore(result.pslRating)}</Text>
              <Text style={[styles.potentialLabel, { color: colors.textSecondary }]}>Aujourd’hui</Text>
            </View>
            <View style={styles.potentialEnd}>
              <Text style={[styles.potentialValue, { color: SCORE_GREEN }]}>{formatScore(potentialScore)}</Text>
              <Text style={[styles.potentialLabel, { color: colors.textSecondary }]}>Ton potentiel</Text>
            </View>
          </View>
          <Ruler value={result.pslRating} max={10} potential={potentialScore} color={colors.text} height={20} />
          <Text style={[styles.potentialNote, { color: colors.textSecondary }]}>
            Ce que tu peux atteindre en corrigeant tes problèmes un par un.
          </Text>
        </View>
      )}
      {result.detailedScores && (
        <ScoreGrid scores={result.detailedScores} locked={!isDetailed} onUnlockPress={openPaywall} />
      )}
    </>
  );

  // GRATUIT / INVITE : la note est offerte, le detail se debloque.
  if (!isDetailed) {
    return (
      <ThemedView style={styles.container}>
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
          <Text style={[styles.eyebrow, { color: colors.textSecondary }]}>Ton résultat</Text>
          {top}
          <LockedList
            title="Le reste de ton analyse"
            items={[
              {
                label: 'Tes problèmes, un par un',
                detail: String(problemCount),
                detailColor: SCORE_RED,
              },
              { label: 'Tes points forts' },
              { label: 'Tes conseils personnalisés' },
              { label: 'Tes 11 mesures du visage' },
            ]}
            onPress={openPaywall}
          />
        </ScrollView>

        <View style={[styles.footer, { backgroundColor: colors.background, borderTopColor: colors.border }]}>
          <Animated.View style={[styles.pulse, { transform: [{ scale: pulseAnim }] }]}>
            <Button title="Voir mes résultats complets" variant="accent" onPress={openPaywall} />
          </Animated.View>
          <Pressable onPress={() => router.replace('/(tabs)')} style={styles.later} hitSlop={8} accessibilityRole="button">
            <Text style={[styles.laterText, { color: colors.textSecondary }]}>Plus tard</Text>
          </Pressable>
        </View>
      </ThemedView>
    );
  }

  return (
    <ThemedView style={styles.container}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <Text style={[styles.eyebrow, { color: colors.textSecondary }]}>Ton résultat</Text>
        {top}
        <ScanReport
          summary={result.summary}
          // La photo les liste deja juste au-dessus.
          problems={result.faceMap ? [] : displayWeaknesses}
          strengths={result.strengths}
          improvements={result.improvements}
          tips={result.looksmaxingTips}
          metrics={result.landmarkMetrics}
          metricDescriptions={result.metricDescriptions}
        />
        <View style={styles.actions}>
          {result.rawData && (
            <Button
              title="Analyse par catégorie"
              onPress={() =>
                router.push({
                  pathname: '/analysis',
                  params: {
                    rawAttributes: JSON.stringify(result.rawData),
                    pslRating: result.pslRating.toString(),
                    tier: result.tier,
                    landmarkMetrics: result.landmarkMetrics ? JSON.stringify(result.landmarkMetrics) : undefined,
                    detailedScores: result.detailedScores ? JSON.stringify(result.detailedScores) : undefined,
                  },
                })
              }
            />
          )}
          <Button title="Nouveau scan" variant="secondary" onPress={() => router.replace('/scanner')} />
          <Pressable onPress={() => router.replace('/(tabs)')} style={styles.later} hitSlop={8} accessibilityRole="button">
            <Text style={[styles.laterText, { color: colors.textSecondary }]}>Retour à l’accueil</Text>
          </Pressable>
        </View>
      </ScrollView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  content: {
    paddingTop: Layout.screenPaddingTop,
    paddingHorizontal: Layout.screenPaddingHorizontal,
    paddingBottom: 32,
  },
  eyebrow: {
    marginBottom: 16,
    fontSize: 15,
    lineHeight: 21,
    fontWeight: '600',
    textAlign: 'center',
  },
  percentile: {
    marginTop: 12,
    fontSize: 16,
    lineHeight: 22,
    fontWeight: '600',
    textAlign: 'center',
  },
  noMargin: {
    marginTop: 0,
  },
  lockedPercentile: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 12,
  },
  alert: {
    marginTop: 28,
    marginBottom: Layout.cardGap,
  },
  potential: {
    marginTop: 20,
    marginBottom: Layout.sectionGap,
  },
  potentialRow: {
    flexDirection: 'row',
    marginBottom: 12,
  },
  potentialEnd: {
    alignItems: 'flex-end',
  },
  potentialValue: {
    fontSize: 40,
    lineHeight: 46,
    fontWeight: '600',
    letterSpacing: -1.7,
  },
  potentialLabel: {
    fontSize: 14,
    lineHeight: 20,
  },
  potentialNote: {
    marginTop: 10,
    fontSize: 15,
    lineHeight: 21,
  },
  footer: {
    paddingHorizontal: Layout.screenPaddingHorizontal,
    paddingTop: 12,
    paddingBottom: 28,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  pulse: {
    width: '100%',
  },
  later: {
    alignItems: 'center',
    paddingVertical: 10,
    marginTop: 4,
  },
  laterText: {
    fontSize: 15,
    lineHeight: 21,
    fontWeight: '600',
  },
  actions: {
    gap: Layout.cardGap,
    marginTop: Layout.sectionGap,
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: Layout.screenPaddingHorizontal,
  },
  errorPhoto: {
    width: 132,
    height: 132,
    borderRadius: 66,
    marginBottom: 24,
  },
  errorTitle: {
    fontSize: 28,
    lineHeight: 34,
    fontWeight: '700',
    letterSpacing: -0.8,
  },
  errorText: {
    marginTop: 8,
    fontSize: 17,
    lineHeight: 25,
  },
  errorTips: {
    marginTop: 20,
    gap: 8,
  },
  errorTip: {
    fontSize: 15,
    lineHeight: 21,
  },
  errorActions: {
    marginTop: 32,
    gap: Layout.cardGap,
  },
});
