import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Card } from '@/components/ui/card';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { ReferenceRuler } from '@/components/ui/ruler';
import { Text } from '@/components/ui/text';
import { Colors } from '@/constants/theme';
import { useAuth } from '@/contexts/auth-context';
import { useColorScheme } from '@/hooks/use-color-scheme';
import {
  FACIAL_METRIC_INFO,
  FACIAL_METRIC_ORDER,
  formatMetric,
  metricPosition,
  metricReference,
  type FacialMetricKey,
} from '@/services/landmark-metrics-service';
import type { LandmarkMetrics } from '@/types/firebase';
import { formatScore } from '@/utils/format';
import { scoreColor } from '@/utils/score-color';

export type MetricDescriptions = Partial<Record<FacialMetricKey, string>>;

/** Les mesures du visage : la valeur, sa place sur la regle, et l'explication quand on appuie. */
export function FacialMetricsCard({
  metrics,
  metricDescriptions,
}: {
  metrics: LandmarkMetrics;
  /** Explications personnalisees ; sinon le texte general. */
  metricDescriptions?: MetricDescriptions | null;
}) {
  const colors = Colors[useColorScheme() ?? 'light'];
  const { user } = useAuth();
  const [openKey, setOpenKey] = useState<FacialMetricKey | null>(null);
  const keys = FACIAL_METRIC_ORDER.filter((key) => metrics[key]);

  return (
    <Card style={styles.card}>
      {keys.map((key, i) => {
        const info = FACIAL_METRIC_INFO[key];
        const score = metrics[key]?.score ?? 0;
        const place = metricPosition(key, metrics, user?.gender);
        const open = openKey === key;
        return (
          <Pressable
            key={key}
            onPress={() => setOpenKey(open ? null : key)}
            accessibilityRole="button"
            accessibilityState={{ expanded: open }}
            style={[styles.row, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border }]}
          >
            <View style={styles.header}>
              <Text style={[styles.label, { color: colors.text }]} numberOfLines={1}>
                {info.label}
              </Text>
              <Text style={[styles.value, { color: colors.text }]}>{formatMetric(key, metrics)}</Text>
              <IconSymbol name={open ? 'chevron.up' : 'chevron.down'} size={18} color={colors.textSecondary} />
            </View>
            {place && <ReferenceRuler {...place} color={scoreColor(score, 100)} style={styles.ruler} />}
            {open && (
              <View style={styles.detail}>
                <Text style={[styles.reference, { color: colors.text }]}>
                  Repère : {metricReference(key, user?.gender)} · Note {formatScore(score / 10)}
                </Text>
                <Text style={[styles.description, { color: colors.textSecondary }]}>
                  {metricDescriptions?.[key] || info.description}
                </Text>
              </View>
            )}
          </Pressable>
        );
      })}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    paddingVertical: 4,
  },
  row: {
    paddingVertical: 14,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  label: {
    flex: 1,
    fontSize: 16,
    lineHeight: 22,
  },
  value: {
    fontSize: 16,
    lineHeight: 22,
    fontWeight: '700',
  },
  ruler: {
    marginTop: 8,
  },
  detail: {
    marginTop: 10,
  },
  reference: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '600',
  },
  description: {
    marginTop: 4,
    fontSize: 15,
    lineHeight: 22,
  },
});
