import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';

import { ThemedView } from '@/components/themed-view';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { ReferenceRuler, Ruler } from '@/components/ui/ruler';
import { ScreenHeader, SectionTitle } from '@/components/ui/screen-header';
import { Text } from '@/components/ui/text';
import { Layout } from '@/constants/layout';
import { Colors } from '@/constants/theme';
import { useAuth } from '@/contexts/auth-context';
import { useColorScheme } from '@/hooks/use-color-scheme';
import {
  analyzeLooksmax,
  getLevelLabel,
  type ActionTip,
  type CategoryAnalysis,
  type MetricAnalysis,
} from '@/services/looksmax-analysis';
import type { DetailedScores, FacePPAttributes, LandmarkMetrics, PSLTier } from '@/types/firebase';
import { formatScore } from '@/utils/format';
import { estimatePotential } from '@/utils/potential';
import { SCORE_GREEN, scoreColor } from '@/utils/score-color';

function parse<T>(value: string | string[] | undefined): T | null {
  if (typeof value !== 'string') return null;
  try {
    return JSON.parse(value) as T;
  } catch {
    return null;
  }
}

/** Analyse par categorie. Ouverte seulement depuis un resultat deja debloque. */
export default function AnalysisScreen() {
  const router = useRouter();
  const colors = Colors[useColorScheme() ?? 'light'];
  const { user } = useAuth();
  const params = useLocalSearchParams();
  const [openCategory, setOpenCategory] = useState<string | null>(null);

  const { rawAttributes, pslRating, tier, landmarkMetrics, detailedScores } = params;
  const analysis = useMemo(() => {
    const attributes = parse<FacePPAttributes>(rawAttributes);
    if (!attributes) return null;
    return analyzeLooksmax(
      attributes,
      typeof pslRating === 'string' ? parseFloat(pslRating) : undefined,
      tier as PSLTier | undefined,
      user?.gender,
      parse<LandmarkMetrics>(landmarkMetrics),
      user?.age,
      parse<DetailedScores>(detailedScores),
    );
  }, [rawAttributes, pslRating, tier, landmarkMetrics, detailedScores, user?.gender, user?.age]);

  if (!analysis) {
    return (
      <ThemedView style={[styles.container, styles.padded]}>
        <ScreenHeader title="Analyse détaillée" onBack={() => router.back()} />
        <EmptyState
          title="Aucune analyse à afficher"
          text="Le détail par catégorie s’ouvre depuis le résultat d’un scan."
          actionLabel="Faire un scan"
          onAction={() => router.replace('/scanner')}
        />
      </ThemedView>
    );
  }

  const potential = estimatePotential(analysis.pslRating, analysis.potentialPSL) ?? analysis.pslRating;
  const divider = { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border };

  const renderTip = (tip: ActionTip) => (
    <View key={tip.title} style={styles.tip}>
      <Text style={[styles.tipTitle, { color: colors.text }]}>{tip.title}</Text>
      <Text style={[styles.tipText, { color: colors.textSecondary }]}>{tip.description}</Text>
    </View>
  );

  const renderMetric = (metric: MetricAnalysis) => {
    const color = scoreColor(metric.score, 100);
    return (
      <View key={metric.name} style={[styles.metric, divider]}>
        <View style={styles.line}>
          <Text style={[styles.metricName, { color: colors.text }]}>{metric.name}</Text>
          <Text style={[styles.metricScore, { color }]}>{formatScore(metric.score / 10)}</Text>
        </View>
        {metric.value ? (
          <Text style={[styles.metricValue, { color: colors.textSecondary }]}>
            {metric.value} · repère {metric.ideal}
          </Text>
        ) : null}
        {metric.place ? (
          <ReferenceRuler {...metric.place} color={color} style={styles.metricRuler} />
        ) : (
          <Ruler value={metric.score} color={color} style={styles.metricRuler} />
        )}
        <Text style={[styles.metricText, { color: colors.textSecondary }]}>{metric.description}</Text>
        {metric.tips.map(renderTip)}
      </View>
    );
  };

  const renderCategory = (category: CategoryAnalysis) => {
    const open = openCategory === category.name;
    const color = scoreColor(category.score, 100);
    return (
      <Card key={category.name} style={styles.category}>
        <Pressable
          onPress={() => setOpenCategory(open ? null : category.name)}
          accessibilityRole="button"
          accessibilityState={{ expanded: open }}
          style={styles.categoryHeader}
        >
          <View style={styles.line}>
            <Text style={[styles.categoryName, { color: colors.text }]}>{category.name}</Text>
            <Text style={[styles.categoryScore, { color }]}>{formatScore(category.score / 10)}</Text>
          </View>
          <View style={styles.line}>
            <Text style={[styles.categorySub, { color: colors.textSecondary }]} numberOfLines={1}>
              {category.subtitle}
            </Text>
            <Text style={[styles.categoryLevel, { color }]}>{getLevelLabel(category.level)}</Text>
          </View>
          <View style={styles.categoryFoot}>
            <Ruler value={category.score} color={color} style={styles.flex} />
            <IconSymbol name={open ? 'chevron.up' : 'chevron.down'} size={20} color={colors.textSecondary} />
          </View>
        </Pressable>
        {open && category.metrics.map(renderMetric)}
      </Card>
    );
  };

  return (
    <ThemedView style={styles.container}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={[styles.padded, styles.content]}>
        <ScreenHeader
          title="Analyse détaillée"
          subtitle="Quatre catégories, de la plus faible à la plus forte. Appuie pour ouvrir."
          onBack={() => router.back()}
        />

        <View style={styles.scores}>
          <View style={styles.scoreBlock}>
            <Text style={[styles.big, { color: colors.text }]}>{formatScore(analysis.pslRating)}</Text>
            <Text style={[styles.scoreLabel, { color: colors.textSecondary }]}>Aujourd’hui</Text>
          </View>
          <View style={styles.scoreBlock}>
            <Text style={[styles.big, { color: SCORE_GREEN }]}>{formatScore(potential)}</Text>
            <Text style={[styles.scoreLabel, { color: colors.textSecondary }]}>
              Potentiel (+{formatScore(potential - analysis.pslRating)})
            </Text>
          </View>
        </View>
        <Ruler value={analysis.pslRating} max={10} potential={potential} height={20} />

        <SectionTitle>Par catégorie</SectionTitle>
        <View style={styles.stack}>
          {[...analysis.categories].sort((a, b) => a.score - b.score).map(renderCategory)}
        </View>

        <SectionTitle note="Les gestes qui comptent le plus pour ta note.">À faire en premier</SectionTitle>
        <Card style={styles.priorities}>
          {analysis.priorities.map((tip, i) => (
            <View key={tip.title} style={[styles.priority, i > 0 && divider]}>
              <Text style={[styles.priorityIndex, { color: colors.tint }]}>{i + 1}</Text>
              <View style={styles.flex}>
                <Text style={[styles.tipTitle, { color: colors.text }]}>{tip.title}</Text>
                <Text style={[styles.tipText, { color: colors.textSecondary }]}>{tip.description}</Text>
              </View>
            </View>
          ))}
        </Card>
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
  padded: {
    paddingHorizontal: Layout.screenPaddingHorizontal,
  },
  content: {
    paddingBottom: 48,
  },
  scores: {
    flexDirection: 'row',
    marginBottom: 14,
  },
  scoreBlock: {
    flex: 1,
  },
  big: {
    fontSize: 52,
    lineHeight: 58,
    fontWeight: '600',
    letterSpacing: -2.2,
  },
  scoreLabel: {
    fontSize: 14,
    lineHeight: 20,
  },
  stack: {
    gap: Layout.cardGap,
  },
  category: {
    paddingVertical: 0,
  },
  categoryHeader: {
    paddingVertical: Layout.cardPadding,
  },
  line: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: 12,
  },
  categoryName: {
    fontSize: 19,
    lineHeight: 25,
    fontWeight: '700',
    letterSpacing: -0.4,
  },
  categoryScore: {
    fontSize: 22,
    lineHeight: 28,
    fontWeight: '700',
    letterSpacing: -0.6,
  },
  categorySub: {
    flex: 1,
    fontSize: 14,
    lineHeight: 20,
  },
  categoryLevel: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '600',
  },
  categoryFoot: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: 12,
  },
  metric: {
    paddingVertical: 16,
  },
  metricName: {
    flex: 1,
    fontSize: 16,
    lineHeight: 22,
    fontWeight: '600',
  },
  metricScore: {
    fontSize: 17,
    lineHeight: 22,
    fontWeight: '700',
  },
  metricValue: {
    marginTop: 2,
    fontSize: 14,
    lineHeight: 20,
  },
  metricRuler: {
    marginTop: 8,
  },
  metricText: {
    marginTop: 8,
    fontSize: 15,
    lineHeight: 22,
  },
  tip: {
    marginTop: 12,
  },
  tipTitle: {
    fontSize: 16,
    lineHeight: 22,
    fontWeight: '600',
  },
  tipText: {
    marginTop: 2,
    fontSize: 15,
    lineHeight: 22,
  },
  priorities: {
    paddingVertical: 4,
  },
  priority: {
    flexDirection: 'row',
    gap: 12,
    paddingVertical: 14,
  },
  priorityIndex: {
    width: 20,
    fontSize: 17,
    lineHeight: 22,
    fontWeight: '700',
  },
});
