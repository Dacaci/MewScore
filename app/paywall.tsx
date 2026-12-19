import { useState, useEffect, useRef } from 'react';
import { StyleSheet, View, Pressable, ActivityIndicator, Alert, Animated, Image, useWindowDimensions } from 'react-native';
import { Text } from '@/components/ui/text';
import { useTranslation } from 'react-i18next';
import { useRouter, useLocalSearchParams } from 'expo-router';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Halo } from '@/components/ui/halo';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { Colors } from '@/constants/theme';
import { Layout } from '@/constants/layout';
import { formatScore } from '@/utils/format';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useAuth } from '@/contexts/auth-context';
import {
  getOfferings,
  purchaseSubscription,
  purchasePack,
  type PaywallOffering,
} from '@/services/payment-service';

type PurchaseType = 'subscription' | 'pack' | null;

const ALERT_RED = '#FF3B30';
const POTENTIAL_GREEN = '#34C759';

export default function PaywallScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const params = useLocalSearchParams<{ score?: string; weaknesses?: string; potential?: string; photoUri?: string }>();
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? 'light'];
  const { userId, isGuest, refreshUserData } = useAuth();
  // Petits ecrans : on resserre (cercles plus petits, avantages sans description) pour eviter tout scroll.
  const { height: screenHeight } = useWindowDimensions();
  const compact = screenHeight < 720;
  const haloSize = compact ? 66 : 80;
  const faceHeight = compact ? 92 : 124;

  const [offering, setOffering] = useState<PaywallOffering | null>(null);
  const [offeringLoading, setOfferingLoading] = useState(true);
  const [selected, setSelected] = useState<PurchaseType>('subscription');
  const [loading, setLoading] = useState(false);

  // Animations
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(30)).current;
  const scaleAnim = useRef(new Animated.Value(0.9)).current;
  const pulseAnim = useRef(new Animated.Value(1)).current;

  const currentScore = params.score ? parseFloat(params.score) : null;
  // Potentiel envoye par l'ecran resultat ; a defaut +1,5 comme avant, plafonne a 10.
  const parsedPotential = params.potential ? parseFloat(params.potential) : NaN;
  const potentialScore = (() => {
    if (!currentScore) return null;
    const value = Number.isFinite(parsedPotential) ? parsedPotential : Math.min(10, currentScore + 1.5);
    return value > currentScore ? value : null;
  })();
  const weaknessCount = params.weaknesses ? parseInt(params.weaknesses, 10) : 0;
  const photoUri = params.photoUri || null;

  useEffect(() => {
    // Entry animation
    Animated.parallel([
      Animated.timing(fadeAnim, { toValue: 1, duration: 600, useNativeDriver: true }),
      Animated.timing(slideAnim, { toValue: 0, duration: 600, useNativeDriver: true }),
      Animated.spring(scaleAnim, { toValue: 1, friction: 8, useNativeDriver: true }),
    ]).start();

    // Le bouton d'achat pulse doucement
    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, { toValue: 1.03, duration: 1200, useNativeDriver: true }),
        Animated.timing(pulseAnim, { toValue: 1, duration: 1200, useNativeDriver: true }),
      ]),
    );
    pulse.start();
    return () => pulse.stop();
  }, [fadeAnim, slideAnim, scaleAnim, pulseAnim]);

  useEffect(() => {
    let cancelled = false;
    getOfferings().then((result) => {
      if (!cancelled) {
        setOffering(result ?? null);
        setOfferingLoading(false);
      }
    }).catch(() => {
      if (!cancelled) setOfferingLoading(false);
    });
    return () => { cancelled = true; };
  }, []);

  const handlePurchase = async () => {
    if (!userId || !selected || loading) return;

    const pkg = selected === 'subscription'
      ? offering?.subscriptionPackage?.package ?? null
      : offering?.packPackage?.package ?? null;

    setLoading(true);
    try {
      const result = selected === 'subscription'
        ? await purchaseSubscription(userId, pkg)
        : await purchasePack(userId, pkg);
      if (result.success) {
        await refreshUserData();
        if (isGuest) {
          // Compte invite : on propose (sans l'imposer) de le sauvegarder pour ne pas perdre l'achat.
          router.replace({ pathname: '/save-account', params: { afterPurchase: '1' } });
        } else {
          router.back();
        }
      } else if (!result.userCancelled) {
        Alert.alert(t("paywall.purchaseError"), result.error ?? t("paywall.purchaseErrorDesc"));
      }
    } catch (error) {
      console.error('Purchase error:', error);
      Alert.alert(t("paywall.generalError"), t("paywall.purchaseErrorDesc"));
    } finally {
      setLoading(false);
    }
  };

  const handleClose = () => {
    router.back();
  };

  const subscriptionPrice = offering?.subscriptionPackage?.priceString ?? '4,99 €';
  const packPrice = offering?.packPackage?.priceString ?? '14,99 €';

  const benefits: { icon: string; title: string; desc: string }[] = [
    { icon: 'exclamationmark.triangle.fill', title: t('paywall.limitingFactors'), desc: t('paywall.limitingFactorsDesc') },
    { icon: 'sparkles', title: t('paywall.improvedFace'), desc: t('paywall.improvedFaceDesc') },
    { icon: 'lightbulb.fill', title: t('paywall.actionPlan'), desc: t('paywall.actionPlanDesc') },
    { icon: 'doc.text.fill', title: t('paywall.metrics8'), desc: t('paywall.metrics8Desc') },
  ];

  const plans: {
    id: Exclude<PurchaseType, null>;
    title: string;
    price: string;
    period: string;
    badge?: string;
    features: string[];
  }[] = [
    {
      id: 'subscription',
      title: t('paywall.unlimited'),
      price: subscriptionPrice,
      period: t('paywall.perMonth'),
      badge: t('paywall.recommended'),
      features: [t('paywall.unlimitedScans'), t('paywall.detailedReports'), t('paywall.actionPlanFeature')],
    },
    {
      id: 'pack',
      title: t('paywall.pack15'),
      price: packPrice,
      period: t('paywall.onceOnly'),
      features: [t('paywall.scans15'), t('paywall.packReport')],
    },
  ];

  return (
    <ThemedView style={styles.container}>
      <Pressable style={styles.closeButton} onPress={handleClose} accessibilityLabel={t('paywall.later')} hitSlop={12}>
        <View style={[styles.closeCircle, { backgroundColor: colors.card }]}>
          <IconSymbol name="xmark" size={14} color={colors.textSecondary} />
        </View>
      </Pressable>

      {/* Tout tient sur un ecran : pas de scroll, les prix sont toujours visibles. */}
      <Animated.View
        style={[styles.body, { opacity: fadeAnim, transform: [{ translateY: slideAnim }, { scale: scaleAnim }] }]}
      >
        {/* Hero */}
        <View style={styles.heroSection}>
          <ThemedText style={[styles.heroTitle, compact && styles.heroTitleCompact]}>
            {potentialScore && photoUri
              ? t('paywall.seeYourFaceAt', { score: formatScore(potentialScore) })
              : potentialScore
                ? t('paywall.scoreCanGoUp')
                : t('paywall.unlockPotential')}
          </ThemedText>
          {currentScore && potentialScore && photoUri ? (
            /* Avant / apres : la photo d'aujourd'hui, et le visage ameliore floute (a debloquer). */
            <View style={styles.faceRow}>
              <View style={styles.faceBlock}>
                <View style={[styles.faceFrame, { height: faceHeight, backgroundColor: colors.card }]}>
                  <Image source={{ uri: photoUri }} style={styles.faceImage} resizeMode="cover" />
                </View>
                <Text style={[styles.heroScoreLabel, { color: colors.textSecondary }]}>
                  {t('paywall.today')} · {formatScore(currentScore)}
                </Text>
              </View>
              <View style={styles.faceBlock}>
                <View style={[styles.faceFrame, styles.faceFrameAfter, { height: faceHeight }]}>
                  <Image source={{ uri: photoUri }} style={styles.faceImage} resizeMode="cover" blurRadius={40} />
                  <View style={[StyleSheet.absoluteFill, styles.faceLock]}>
                    <View style={[styles.faceLockCircle, { backgroundColor: colors.card }]}>
                      <IconSymbol name="lock.fill" size={16} color={POTENTIAL_GREEN} />
                    </View>
                  </View>
                </View>
                <Text style={[styles.heroScoreLabel, { color: POTENTIAL_GREEN }]}>
                  {t('paywall.potential')} · {formatScore(potentialScore)}
                </Text>
              </View>
            </View>
          ) : currentScore && potentialScore ? (
            <View style={styles.heroScoreRow}>
              <View style={styles.heroScoreBlock}>
                <Halo value={currentScore} max={10} size={haloSize} strokeWidth={6} color={colors.textSecondary}>
                  <Text style={[styles.heroScoreValue, { color: colors.textSecondary }]}>{formatScore(currentScore)}</Text>
                </Halo>
                <Text style={[styles.heroScoreLabel, { color: colors.textSecondary }]}>{t('paywall.current')}</Text>
              </View>
              <View style={[styles.heroArrow, { backgroundColor: colors.tintSoft }]}>
                <IconSymbol name="arrow.right" size={18} color={colors.tint} />
              </View>
              <View style={styles.heroScoreBlock}>
                <Halo value={potentialScore} max={10} size={haloSize} strokeWidth={6} color={POTENTIAL_GREEN} delay={500}>
                  <Text style={[styles.heroScoreValue, { color: POTENTIAL_GREEN }]}>{formatScore(potentialScore)}</Text>
                </Halo>
                <Text style={[styles.heroScoreLabel, { color: POTENTIAL_GREEN }]}>{t('paywall.potential')}</Text>
              </View>
            </View>
          ) : (
            <Text style={[styles.heroSubtitle, { color: colors.textSecondary }]}>{t('paywall.personalizedPlan')}</Text>
          )}
          {weaknessCount > 0 && (
            <View style={styles.heroInsight}>
              <IconSymbol name="exclamationmark.triangle.fill" size={15} color={ALERT_RED} />
              <Text style={styles.heroInsightText}>
                {t(photoUri ? 'paywall.weakPointsShort' : 'paywall.weakPointsDetected', { count: weaknessCount })}
              </Text>
            </View>
          )}
        </View>

        {/* Ce que tu debloques */}
        <View style={[styles.group, { backgroundColor: colors.card }]}>
          {/* Avec la photo avant / apres en haut, la ligne "visage ameliore" ferait doublon. */}
          {benefits.filter((b) => !(photoUri && b.icon === 'sparkles')).map((b, idx) => {
            const isAlert = b.icon === 'exclamationmark.triangle.fill';
            return (
              <View
                key={b.title}
                style={[
                  styles.benefitRow,
                  compact && styles.benefitRowCompact,
                  idx > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
                ]}
              >
                {/* Rouge reserve aux problemes : l'alerte "facteurs limitants" est rouge. */}
                <View style={[styles.benefitIcon, { backgroundColor: isAlert ? 'rgba(255, 59, 48, 0.12)' : colors.tintSoft }]}>
                  <IconSymbol name={b.icon} size={15} color={isAlert ? ALERT_RED : colors.tint} />
                </View>
                <Text style={[styles.benefitTitle, { color: colors.text }]} numberOfLines={1}>
                  {b.title}
                  {!compact && <Text style={[styles.benefitDesc, { color: colors.textSecondary }]}>{`  ${b.desc}`}</Text>}
                </Text>
              </View>
            );
          })}
        </View>

        {/* Offres, cote a cote */}
        {offeringLoading ? (
          <View style={styles.loadingOffers}>
            <ActivityIndicator size="large" color={colors.tint} />
          </View>
        ) : (
          <View style={styles.plans}>
            {plans.map((plan) => {
              const isSelected = selected === plan.id;
              return (
                <Pressable
                  key={plan.id}
                  onPress={() => setSelected(plan.id)}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: isSelected }}
                  style={[
                    styles.planCard,
                    {
                      backgroundColor: isSelected ? colors.tintSoft : colors.card,
                      borderColor: isSelected ? colors.tint : 'transparent',
                    },
                  ]}
                >
                  {plan.badge && (
                    <View style={[styles.badge, { backgroundColor: colors.tint }]}>
                      <Text style={styles.badgeText}>{plan.badge}</Text>
                    </View>
                  )}
                  <View style={styles.planTop}>
                    <Text style={[styles.planTitle, { color: colors.text }]} numberOfLines={2}>{plan.title}</Text>
                    <View style={[styles.radio, { borderColor: isSelected ? colors.tint : colors.border }]}>
                      {isSelected && <View style={[styles.radioInner, { backgroundColor: colors.tint }]} />}
                    </View>
                  </View>
                  <Text style={[styles.price, { color: colors.text }]}>{plan.price}</Text>
                  <Text style={[styles.period, { color: colors.textSecondary }]}>{plan.period}</Text>
                  {!compact && (
                    <Text style={[styles.planFeature, { color: colors.textSecondary }]} numberOfLines={1}>
                      {plan.features[0]}
                    </Text>
                  )}
                </Pressable>
              );
            })}
          </View>
        )}
      </Animated.View>

      {/* CTA */}
      <View style={styles.stickyActions}>
        <Animated.View style={{ width: '100%', transform: [{ scale: pulseAnim }] }}>
          <Pressable
            style={({ pressed }) => [
              styles.ctaButton,
              { backgroundColor: colors.tint, opacity: loading || offeringLoading ? 0.5 : pressed ? 0.85 : 1 },
            ]}
            onPress={handlePurchase}
            disabled={loading || !selected || offeringLoading}
            accessibilityRole="button"
          >
            {loading ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <Text style={styles.ctaText}>
                {selected !== 'subscription'
                  ? t('paywall.buy15Scans')
                  : photoUri && potentialScore
                    ? t('paywall.seeImprovedFace')
                    : t('paywall.unlockUnlimited')}
              </Text>
            )}
          </Pressable>
        </Animated.View>
        <Text style={[styles.trustText, { color: colors.textSecondary }]}>
          {selected === 'subscription'
            ? `${t('paywall.securePayment')} · ${t('paywall.cancelAnytime')}`
            : t('paywall.securePayment')}
        </Text>
        <Pressable onPress={handleClose} style={styles.laterButton} hitSlop={8}>
          <Text style={[styles.laterText, { color: colors.textSecondary }]}>{t('paywall.later')}</Text>
        </Pressable>
      </View>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  closeButton: {
    position: 'absolute',
    top: 48,
    right: 20,
    zIndex: 10,
  },
  closeCircle: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    flex: 1,
    justifyContent: 'center',
    gap: 14,
    paddingTop: 56,
    paddingHorizontal: Layout.screenPaddingHorizontal - 4,
  },
  heroSection: {
    alignItems: 'center',
  },
  heroTitle: {
    fontSize: 26,
    lineHeight: 32,
    fontWeight: '700',
    letterSpacing: -0.7,
    textAlign: 'center',
  },
  heroTitleCompact: {
    fontSize: 23,
    lineHeight: 28,
  },
  heroSubtitle: {
    fontSize: 15,
    lineHeight: 21,
    textAlign: 'center',
    marginTop: 6,
    paddingHorizontal: 12,
  },
  heroScoreRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
    marginTop: 12,
  },
  heroScoreBlock: {
    alignItems: 'center',
    gap: 4,
  },
  heroScoreValue: {
    fontSize: 22,
    fontWeight: '700',
    letterSpacing: -0.6,
  },
  heroScoreLabel: {
    fontSize: 12,
    fontWeight: '600',
  },
  faceRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 12,
    alignSelf: 'stretch',
  },
  faceBlock: {
    flex: 1,
    alignItems: 'center',
    gap: 5,
  },
  faceFrame: {
    alignSelf: 'stretch',
    borderRadius: 14,
    overflow: 'hidden',
  },
  faceFrameAfter: {
    borderWidth: 2,
    borderColor: POTENTIAL_GREEN,
    backgroundColor: 'rgba(52, 199, 89, 0.12)',
  },
  faceImage: {
    width: '100%',
    height: '100%',
  },
  faceLock: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(52, 199, 89, 0.22)',
  },
  faceLockCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroArrow: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 18,
  },
  heroInsight: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'stretch',
    gap: 8,
    marginTop: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 59, 48, 0.10)',
  },
  heroInsightText: {
    color: ALERT_RED,
    fontSize: 14,
    fontWeight: '700',
    flexShrink: 1,
    textAlign: 'center',
  },
  group: {
    borderRadius: 16,
    paddingHorizontal: 14,
  },
  benefitRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 10,
  },
  benefitRowCompact: {
    paddingVertical: 7,
  },
  benefitIcon: {
    width: 28,
    height: 28,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  benefitTitle: {
    flex: 1,
    fontSize: 15,
    fontWeight: '600',
    letterSpacing: -0.2,
  },
  benefitDesc: {
    fontSize: 13,
    fontWeight: '400',
  },
  loadingOffers: {
    height: 116,
    alignItems: 'center',
    justifyContent: 'center',
  },
  plans: {
    flexDirection: 'row',
    gap: 10,
  },
  planCard: {
    flex: 1,
    borderRadius: 16,
    borderWidth: 2,
    paddingHorizontal: 12,
    paddingTop: 14,
    paddingBottom: 12,
  },
  planTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  planTitle: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
    letterSpacing: -0.2,
  },
  radio: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioInner: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  badge: {
    position: 'absolute',
    top: -10,
    left: 10,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  badgeText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  price: {
    marginTop: 8,
    fontSize: 22,
    fontWeight: '700',
    letterSpacing: -0.6,
  },
  period: {
    fontSize: 12,
  },
  planFeature: {
    marginTop: 6,
    fontSize: 12,
  },
  stickyActions: {
    paddingHorizontal: Layout.screenPaddingHorizontal - 4,
    paddingTop: 14,
    paddingBottom: 20,
    alignItems: 'center',
  },
  ctaButton: {
    width: '100%',
    minHeight: 54,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ctaText: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '600',
    letterSpacing: -0.2,
  },
  trustText: {
    fontSize: 12,
    marginTop: 8,
  },
  laterButton: {
    paddingVertical: 6,
    marginTop: 2,
  },
  laterText: {
    fontSize: 15,
    fontWeight: '500',
  },
});
