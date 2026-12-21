import { useCallback, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { ThemedView } from '@/components/themed-view';
import { Button } from '@/components/ui/button';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { Ruler } from '@/components/ui/ruler';
import { ScreenHeader, SectionTitle } from '@/components/ui/screen-header';
import { Text } from '@/components/ui/text';
import { Layout, Radius } from '@/constants/layout';
import { countChecked, countTasks, PROGRAMME_LABELS, programmesFor, type Programme } from '@/constants/programmes';
import { Colors } from '@/constants/theme';
import { useAuth } from '@/contexts/auth-context';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { recommendedProgramme } from '@/services/daily-routine';
import { getProgrammeProgress } from '@/services/programme-service';
import { getLastScan } from '@/services/scan-service';
import type { DetailedScores } from '@/types/firebase';

/** Part faite de chaque programme commence, entre 0 et 1. */
type Progress = Record<string, number>;

export default function ProgrammesScreen() {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const { width } = useWindowDimensions();
  // Photo en portrait 4:5, calee en haut : le visage reste visible.
  const coverWidth = width - 2 * Layout.screenPaddingHorizontal;
  const colors = Colors[useColorScheme() ?? 'light'];
  const { user, userId } = useAuth();
  const isPremium = user?.isPremium ?? false;
  const gender = user?.gender;
  const french = !i18n.language || i18n.language.startsWith('fr');

  const [progress, setProgress] = useState<Progress>({});
  const [scores, setScores] = useState<DetailedScores | undefined>();

  useFocusEffect(
    useCallback(() => {
      if (!userId) return;
      let active = true;
      const programmes = programmesFor(gender);
      Promise.all(programmes.map((p) => getProgrammeProgress(userId, p.id))).then((all) => {
        if (!active) return;
        const next: Progress = {};
        all.forEach((saved, i) => {
          if (saved) next[programmes[i].id] = countChecked(programmes[i], saved.checkedTasks) / countTasks(programmes[i]);
        });
        setProgress(next);
      });
      getLastScan(userId).then((scan) => active && setScores(scan?.detailedScores));
      return () => {
        active = false;
      };
    }, [userId, gender]),
  );

  const programmes = programmesFor(gender);
  // En tete : celui qui est en cours, sinon celui de la zone la plus basse du dernier scan.
  const current = programmes
    .filter((p) => progress[p.id] !== undefined && progress[p.id] < 1)
    .sort((a, b) => progress[b.id] - progress[a.id])[0];
  const featured = current ?? recommendedProgramme(scores, gender);
  const others = programmes.filter((p) => p.id !== featured.id);

  const name = (p: Programme) => (french ? PROGRAMME_LABELS[p.id].fr : PROGRAMME_LABELS[p.id].en);
  const description = (p: Programme) => (french ? PROGRAMME_LABELS[p.id].descFr : PROGRAMME_LABELS[p.id].descEn);
  const open = (p: Programme) => {
    if (!isPremium) router.push('/paywall');
    else router.push({ pathname: '/programme/[id]', params: { id: p.id } });
  };

  return (
    <ThemedView style={styles.container}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <ScreenHeader title={t('programmes.title')} subtitle={t('programmes.subtitle')} />

        <Pressable
          onPress={() => open(featured)}
          accessibilityRole="button"
          accessibilityLabel={name(featured)}
          style={({ pressed }) => ({ opacity: pressed ? 0.85 : 1 })}
        >
          <View style={styles.cover}>
            <Image source={featured.image} style={[styles.coverImage, { width: coverWidth, height: coverWidth * 1.25 }]} resizeMode="cover" />
          </View>
          <Text style={[styles.reason, { color: colors.tint }]}>
            {current ? 'En cours' : scores ? 'Ta priorité d’après ton dernier scan' : 'Pour commencer'}
          </Text>
          <View style={styles.featuredLine}>
            <Text style={[styles.featuredTitle, { color: colors.text }]}>{name(featured)}</Text>
            {!isPremium && <IconSymbol name="lock.fill" size={20} color={colors.tint} />}
          </View>
          <Text style={[styles.featuredText, { color: colors.textSecondary }]}>
            {description(featured)}. {`${featured.minutes}\u00A0min par jour`}, premier effet : {featured.firstResult}.
          </Text>
          {progress[featured.id] !== undefined && (
            <Ruler value={progress[featured.id]} max={1} style={styles.ruler} />
          )}
        </Pressable>

        {!isPremium && (
          <Button
            title={t('programmes.unlockAll')}
            variant="accent"
            onPress={() => router.push('/paywall')}
            style={styles.unlock}
          />
        )}

        <SectionTitle>Tous les programmes</SectionTitle>
        {others.map((p, i) => (
          <Pressable
            key={p.id}
            onPress={() => open(p)}
            accessibilityRole="button"
            accessibilityLabel={name(p)}
            style={({ pressed }) => [
              styles.row,
              i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
              { opacity: pressed ? 0.6 : 1 },
            ]}
          >
            <Image source={p.image} style={styles.thumb} resizeMode="cover" />
            <View style={styles.rowBody}>
              <Text style={[styles.rowTitle, { color: colors.text }]}>{name(p)}</Text>
              <Text style={[styles.rowText, { color: colors.textSecondary }]} numberOfLines={2}>
                {description(p)}
              </Text>
              {progress[p.id] !== undefined ? (
                <Ruler value={progress[p.id]} max={1} height={12} style={styles.rowRuler} />
              ) : (
                <Text style={[styles.rowMeta, { color: colors.textSecondary }]}>{p.minutes} min par jour</Text>
              )}
            </View>
            <IconSymbol
              name={isPremium ? 'chevron.right' : 'lock.fill'}
              size={isPremium ? 22 : 17}
              color={isPremium ? colors.textSecondary : colors.tint}
            />
          </Pressable>
        ))}
      </ScrollView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    paddingHorizontal: Layout.screenPaddingHorizontal,
    paddingBottom: 40,
  },
  cover: {
    height: 280,
    borderRadius: Radius.card,
    overflow: 'hidden',
  },
  /* Photo en portrait : on garde le haut, ou se trouve le visage. */
  coverImage: {
    position: 'absolute',
    top: 0,
    left: 0,
  },
  reason: {
    marginTop: 16,
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '600',
  },
  featuredLine: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  featuredTitle: {
    fontSize: 26,
    lineHeight: 32,
    fontWeight: '700',
    letterSpacing: -0.7,
  },
  featuredText: {
    marginTop: 4,
    fontSize: 16,
    lineHeight: 23,
  },
  ruler: {
    marginTop: 14,
  },
  unlock: {
    marginTop: 20,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingVertical: 14,
  },
  thumb: {
    width: 72,
    height: 90,
    borderRadius: Radius.image,
  },
  rowBody: {
    flex: 1,
  },
  rowTitle: {
    fontSize: 18,
    lineHeight: 24,
    fontWeight: '600',
    letterSpacing: -0.3,
  },
  rowText: {
    marginTop: 1,
    fontSize: 15,
    lineHeight: 21,
  },
  rowMeta: {
    marginTop: 4,
    fontSize: 13,
    lineHeight: 18,
  },
  rowRuler: {
    marginTop: 8,
  },
});
