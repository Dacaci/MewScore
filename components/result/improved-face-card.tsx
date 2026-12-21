import { ActivityIndicator, Image, type ImageSourcePropType, Pressable, StyleSheet, View } from 'react-native';

import { Card } from '@/components/ui/card';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { Text } from '@/components/ui/text';
import { Colors } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { formatScore } from '@/utils/format';
import { SCORE_GREEN, softColor } from '@/utils/score-color';

/**
 * "Ton visage a X" : la photo d'aujourd'hui a cote de la version amelioree.
 * Gratuit : l'image de droite est fortement floutee avec un cadenas (rien de reconnaissable).
 */
export function ImprovedFaceCard({
  before,
  after,
  score,
  potential,
  locked,
  loading,
  onPress,
}: {
  before: ImageSourcePropType;
  /** Image amelioree (data URI). Absente tant qu'elle n'est pas prete, ou en mode gratuit. */
  after?: string | null;
  score: number;
  potential: number;
  locked: boolean;
  loading?: boolean;
  onPress?: () => void;
}) {
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? 'light'];

  return (
    <Pressable onPress={onPress} disabled={!onPress} accessibilityRole={onPress ? 'button' : undefined}>
      <Card style={styles.card}>
        <View style={styles.header}>
          <Text style={[styles.title, { color: colors.text }]}>
            Ton visage à <Text style={{ color: SCORE_GREEN }}>{formatScore(potential)}</Text>
          </Text>
          {locked && <IconSymbol name="lock.fill" size={14} color={colors.textSecondary} />}
        </View>

        <View style={styles.row}>
          <View style={styles.side}>
            <View style={[styles.frame, { backgroundColor: colors.backgroundSecondary }]}>
              <Image source={before} style={styles.zoomed} resizeMode="cover" />
            </View>
            <Text style={[styles.caption, { color: colors.textSecondary }]}>Aujourd’hui · {formatScore(score)}</Text>
          </View>

          <View style={styles.side}>
            <View style={[styles.frame, { backgroundColor: softColor(SCORE_GREEN, 0.12), borderColor: SCORE_GREEN }, styles.frameAfter]}>
              {locked ? (
                <>
                  {/* Flou tres fort sur la photo : on devine un visage, rien de plus. */}
                  <Image source={before} style={styles.image} resizeMode="cover" blurRadius={40} />
                  <View style={[StyleSheet.absoluteFill, styles.center, { backgroundColor: softColor(SCORE_GREEN, 0.25) }]}>
                    <View style={[styles.lockPill, { backgroundColor: colors.card }]}>
                      <IconSymbol name="lock.fill" size={13} color={SCORE_GREEN} />
                      <Text style={[styles.lockText, { color: colors.text }]}>Débloquer</Text>
                    </View>
                  </View>
                </>
              ) : after ? (
                <Image source={{ uri: after }} style={styles.zoomed} resizeMode="cover" />
              ) : loading ? (
                <View style={[StyleSheet.absoluteFill, styles.center]}>
                  <ActivityIndicator color={SCORE_GREEN} />
                  <Text style={[styles.loadingText, { color: colors.textSecondary }]}>Création en cours…</Text>
                </View>
              ) : null}
            </View>
            <Text style={[styles.caption, { color: SCORE_GREEN }]}>Ton potentiel · {formatScore(potential)}</Text>
          </View>
        </View>

        <Text style={[styles.footnote, { color: colors.textSecondary }]}>
          {locked
            ? 'Débloque tes résultats pour voir à quoi tu ressembleras en corrigeant tes problèmes.'
            : 'Une projection réaliste si tu suis ton programme.'}
        </Text>
      </Card>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    marginBottom: 12,
    padding: 16,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  title: {
    fontSize: 17,
    fontWeight: '600',
    letterSpacing: -0.3,
  },
  row: {
    flexDirection: 'row',
    gap: 10,
  },
  side: {
    flex: 1,
    gap: 6,
  },
  frame: {
    aspectRatio: 3 / 4,
    borderRadius: 14,
    overflow: 'hidden',
  },
  frameAfter: {
    borderWidth: 2,
  },
  image: {
    width: '100%',
    height: '100%',
  },
  /* Cadrage un peu plus serre, le meme sur les deux photos : il retire aussi la marque
     que Google ajoute dans le coin bas droit des images creees. */
  zoomed: {
    position: 'absolute',
    top: 0,
    left: '-12.5%',
    width: '125%',
    height: '125%',
  },
  center: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  lockPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
  },
  lockText: {
    fontSize: 13,
    fontWeight: '600',
  },
  loadingText: {
    fontSize: 12,
  },
  caption: {
    fontSize: 13,
    fontWeight: '600',
    textAlign: 'center',
  },
  footnote: {
    fontSize: 13,
    marginTop: 12,
    textAlign: 'center',
  },
});
