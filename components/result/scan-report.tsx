import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { FacialMetricsCard, type MetricDescriptions } from '@/components/result/facial-metrics-card';
import { Card } from '@/components/ui/card';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { SectionTitle } from '@/components/ui/screen-header';
import { Text } from '@/components/ui/text';
import { Colors } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import type { LandmarkMetrics } from '@/types/firebase';
import { SCORE_GREEN, SCORE_RED } from '@/utils/score-color';

/** Le detail d'un scan : resume, problemes, points forts, conseils, mesures. Utilise par Resultat et Dernier scan. */
export function ScanReport({
  summary,
  problems,
  strengths,
  improvements,
  tips,
  metrics,
  metricDescriptions,
}: {
  summary?: string;
  problems: string[];
  strengths?: string[];
  improvements?: string[];
  tips?: { title: string; description: string }[];
  metrics?: LandmarkMetrics | null;
  metricDescriptions?: MetricDescriptions | null;
}) {
  const colors = Colors[useColorScheme() ?? 'light'];
  const [openTip, setOpenTip] = useState<number | null>(0);
  const border = { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border };

  return (
    <>
      {summary?.trim() ? (
        <>
          <SectionTitle>En résumé</SectionTitle>
          <Text style={[styles.summary, { color: colors.text }]}>{summary.trim()}</Text>
        </>
      ) : null}

      {problems.length > 0 && (
        <>
          <SectionTitle>À améliorer</SectionTitle>
          <Card style={styles.list}>
            {problems.map((item, i) => (
              <View key={item} style={[styles.row, i > 0 && border]}>
                <Text style={[styles.index, { color: SCORE_RED }]}>{i + 1}</Text>
                <Text style={[styles.rowText, { color: colors.text }]}>{item}</Text>
              </View>
            ))}
          </Card>
        </>
      )}

      {strengths && strengths.length > 0 && (
        <>
          <SectionTitle>Tes points forts</SectionTitle>
          <Card style={styles.list}>
            {strengths.map((item, i) => (
              <View key={item} style={[styles.row, i > 0 && border]}>
                <View style={styles.icon}>
                  <IconSymbol name="checkmark" size={18} color={SCORE_GREEN} />
                </View>
                <Text style={[styles.rowText, { color: colors.text }]}>{item}</Text>
              </View>
            ))}
          </Card>
        </>
      )}

      {tips && tips.length > 0 && (
        <>
          <SectionTitle>Tes conseils</SectionTitle>
          <Card style={styles.list}>
            {tips.map((tip, i) => {
              const open = openTip === i;
              return (
                <Pressable
                  key={tip.title}
                  onPress={() => setOpenTip(open ? null : i)}
                  accessibilityRole="button"
                  accessibilityState={{ expanded: open }}
                  style={[styles.tip, i > 0 && border]}
                >
                  <View style={styles.tipHeader}>
                    <Text style={[styles.tipTitle, { color: colors.text }]}>{tip.title}</Text>
                    <IconSymbol name={open ? 'chevron.up' : 'chevron.down'} size={20} color={colors.textSecondary} />
                  </View>
                  {open && <Text style={[styles.tipText, { color: colors.textSecondary }]}>{tip.description}</Text>}
                </Pressable>
              );
            })}
          </Card>
        </>
      )}

      {improvements && improvements.length > 0 && (
        <>
          <SectionTitle>Par où commencer</SectionTitle>
          <Card style={styles.list}>
            {improvements.map((item, i) => (
              <View key={item} style={[styles.row, i > 0 && border]}>
                <Text style={[styles.index, { color: colors.tint }]}>{i + 1}</Text>
                <Text style={[styles.rowText, { color: colors.text }]}>{item}</Text>
              </View>
            ))}
          </Card>
        </>
      )}

      {metrics && (
        <>
          <SectionTitle note="La zone indigo est la plus fréquente sur les visages jugés harmonieux.">
            Tes mesures
          </SectionTitle>
          <FacialMetricsCard metrics={metrics} metricDescriptions={metricDescriptions} />
        </>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  summary: {
    fontSize: 17,
    lineHeight: 26,
  },
  list: {
    paddingVertical: 4,
  },
  row: {
    flexDirection: 'row',
    gap: 12,
    paddingVertical: 14,
  },
  index: {
    width: 20,
    fontSize: 17,
    lineHeight: 23,
    fontWeight: '700',
  },
  icon: {
    width: 20,
    height: 23,
    justifyContent: 'center',
  },
  rowText: {
    flex: 1,
    fontSize: 16,
    lineHeight: 23,
  },
  tip: {
    paddingVertical: 14,
  },
  tipHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  tipTitle: {
    flex: 1,
    fontSize: 16,
    lineHeight: 23,
    fontWeight: '600',
  },
  tipText: {
    marginTop: 6,
    paddingRight: 24,
    fontSize: 15,
    lineHeight: 22,
  },
});
