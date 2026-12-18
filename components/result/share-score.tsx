import { useRef, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, Share, StyleSheet, View } from 'react-native';
import * as Sharing from 'expo-sharing';

import { Halo } from '@/components/ui/halo';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { Text } from '@/components/ui/text';
import { Colors, HALO } from '@/constants/theme';
import { captureView } from '@/utils/capture-view';
import { formatScore } from '@/utils/format';
import { softColor } from '@/utils/score-color';

const STORE_URL = 'https://play.google.com/store/apps/details?id=com.glowscore.app';

/**
 * Bouton "Partager ma note" : fabrique une image au format story (note, niveau, appel a tester)
 * et ouvre le partage du telephone. C'est le moteur de bouche-a-oreille de l'app.
 */
export function ShareScoreButton({
  score,
  tierLabel,
  tierColor,
}: {
  score: number;
  tierLabel: string;
  tierColor: string;
}) {
  const colors = Colors.light;
  const cardRef = useRef<View>(null);
  const [busy, setBusy] = useState(false);

  const share = async () => {
    if (busy) return;
    setBusy(true);
    const message = `J'ai eu ${formatScore(score)}/10 sur BeautyScore. Et toi, tu as combien ? ${STORE_URL}`;
    try {
      const uri = Platform.OS !== 'web' && (await Sharing.isAvailableAsync()) ? await captureView(cardRef) : null;
      if (uri) {
        await Sharing.shareAsync(uri, { mimeType: 'image/png', dialogTitle: 'Partager ma note' });
      } else {
        await Share.share({ message });
      }
    } catch {
      // Partage annule ou impossible : on ne derange pas l'utilisateur.
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Pressable
        onPress={share}
        style={({ pressed }) => [styles.button, { borderColor: HALO, opacity: pressed ? 0.7 : 1 }]}
        accessibilityRole="button"
        accessibilityLabel="Partager ma note"
      >
        {busy ? (
          <ActivityIndicator size="small" color={HALO} />
        ) : (
          <>
            <IconSymbol name="square.and.arrow.up" size={16} color={HALO} />
            <Text style={[styles.buttonText, { color: HALO }]}>Partager ma note</Text>
          </>
        )}
      </Pressable>

      {/* Carte capturee en image : hors ecran, jamais visible dans l'app. */}
      <View style={styles.offscreen} pointerEvents="none">
        <View ref={cardRef} collapsable={false} style={[styles.card, { backgroundColor: colors.background }]}>
          <View style={styles.brandRow}>
            <Halo value={1} max={1} size={22} strokeWidth={4} animated={false} />
            <Text style={[styles.brand, { color: colors.text }]}>BeautyScore</Text>
          </View>

          <View style={styles.center}>
            <Text style={[styles.eyebrow, { color: colors.textSecondary }]}>MA NOTE</Text>
            <Halo value={score} max={10} size={250} strokeWidth={18} animated={false}>
              <Text style={[styles.score, { color: colors.text }]}>{formatScore(score)}</Text>
              <Text style={[styles.scoreMax, { color: colors.textSecondary }]}>sur 10</Text>
            </Halo>
            <View style={[styles.tier, { backgroundColor: softColor(tierColor) }]}>
              <Text style={[styles.tierText, { color: tierColor }]}>{tierLabel}</Text>
            </View>
          </View>

          <View style={styles.bottom}>
            <Text style={[styles.question, { color: colors.text }]}>Et toi, tu as combien ?</Text>
            <Text style={[styles.cta, { color: colors.textSecondary }]}>BeautyScore · Google Play</Text>
          </View>
        </View>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 1.5,
    borderRadius: 999,
    paddingHorizontal: 18,
    paddingVertical: 9,
    marginTop: 16,
    minHeight: 40,
  },
  buttonText: {
    fontSize: 15,
    fontWeight: '600',
  },
  offscreen: {
    position: 'absolute',
    left: -10000,
    top: 0,
  },
  card: {
    width: 360,
    height: 640,
    paddingHorizontal: 28,
    paddingTop: 40,
    paddingBottom: 44,
    justifyContent: 'space-between',
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  brand: {
    fontSize: 18,
    fontWeight: '700',
    letterSpacing: -0.4,
  },
  center: {
    alignItems: 'center',
  },
  eyebrow: {
    fontSize: 13,
    fontWeight: '600',
    letterSpacing: 1.2,
    marginBottom: 18,
  },
  score: {
    fontSize: 76,
    fontWeight: '700',
    letterSpacing: -3,
  },
  scoreMax: {
    fontSize: 16,
    marginTop: -4,
  },
  tier: {
    marginTop: 22,
    paddingHorizontal: 16,
    paddingVertical: 7,
    borderRadius: 999,
  },
  tierText: {
    fontSize: 16,
    fontWeight: '600',
  },
  bottom: {
    alignItems: 'center',
    gap: 6,
  },
  question: {
    fontSize: 24,
    fontWeight: '700',
    letterSpacing: -0.6,
  },
  cta: {
    fontSize: 14,
  },
});
