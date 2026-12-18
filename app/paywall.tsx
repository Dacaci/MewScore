import { useState, useEffect, useRef } from 'react';
import { StyleSheet, View, Pressable, ActivityIndicator, Alert, ScrollView, Animated } from 'react-native';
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
  const params = useLocalSearchParams<{ score?: string; weaknesses?: string; potential?: string }>();
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? 'light'];
  const { userId, isGuest, refreshUserData } = useAuth();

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
    { icon: 'chart.line.uptrend.xyaxis', title: t('paywall.projections'), desc: t('paywall.projectionsDesc') },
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

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        <Animated.View style={{ opacity: fadeAnim, transform: [{ translateY: slideAnim }, { scale: scaleAnim }] }}>
          {/* Hero */}
          {currentScore ? (
            <View style={styles.heroSection}>
              <ThemedText style={[styles.heroTitle, styles.heroTitleTop]}>
                {potentialScore ? t('paywall.scoreCanGoUp') : t('paywall.unlockPotential')}
              </ThemedText>
              {potentialScore ? (
                <View style={styles.heroScoreRow}>
                  <View style={styles.heroScoreBlock}>
                    <Halo value={currentScore} max={10} size={96} strokeWidth={7} color={colors.textSecondary}>
                      <Text style={[styles.heroScoreValue, { color: colors.textSecondary }]}>{formatScore(currentScore)}</Text>
                    </Halo>
                    <Text style={[styles.heroScoreLabel, { color: colors.textSecondary }]}>{t('paywall.current')}</Text>
                  </View>
                  <View style={[styles.heroArrow, { backgroundColor: colors.tintSoft }]}>
                    <IconSymbol name="arrow.right" size={20} color={colors.tint} />
                  </View>
                  <View style={styles.heroScoreBlock}>
                    <Halo value={potentialScore} max={10} size={96} strokeWidth={7} color={POTENTIAL_GREEN} delay={500}>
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
                  <IconSymbol name="exclamationmark.triangle.fill" size={16} color={ALERT_RED} />
                  <Text style={styles.heroInsightText}>
                    {t('paywall.weakPointsDetected', { count: weaknessCount })}
                  </Text>
                </View>
              )}
            </View>
          ) : (
            <View style={styles.heroSection}>
              <Halo value={7.5} max={10} size={96} />
              <ThemedText style={styles.heroTitle}>{t('paywall.unlockPotential')}</ThemedText>
              <Text style={[styles.heroSubtitle, { color: colors.textSecondary }]}>{t('paywall.personalizedPlan')}</Text>
            </View>
          )}

          {/* Ce que tu debloques */}
          <View style={[styles.group, { backgroundColor: colors.card }]}>
            {benefits.map((b, idx) => (
              <View
                key={b.title}
                style={[
                  styles.benefitRow,
                  idx > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
                ]}
              >
                {/* Rouge reserve aux problemes : l'alerte "facteurs limitants" est rouge. */}
                <View
                  style={[
                    styles.benefitIcon,
                    { backgroundColor: b.icon === 'exclamationmark.triangle.fill' ? 'rgba(255, 59, 48, 0.12)' : colors.tintSoft },
                  ]}
                >
                  <IconSymbol
                    name={b.icon}
                    size={18}
                    color={b.icon === 'exclamationmark.triangle.fill' ? ALERT_RED : colors.tint}
                  />
                </View>
                <View style={styles.benefitText}>
                  <Text style={[styles.benefitTitle, { color: colors.text }]}>{b.title}</Text>
                  <Text style={[styles.benefitDesc, { color: colors.textSecondary }]}>{b.desc}</Text>
                </View>
              </View>
            ))}
          </View>

          {/* Offres */}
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
                      { backgroundColor: colors.card, borderColor: isSelected ? colors.tint : 'transparent' },
                    ]}
                  >
                    <View style={styles.planHeader}>
                      <View style={[styles.radio, { borderColor: isSelected ? colors.tint : colors.border }]}>
                        {isSelected && <View style={[styles.radioInner, { backgroundColor: colors.tint }]} />}
                      </View>
                      <View style={styles.planTitleBlock}>
                        <View style={styles.planTitleRow}>
                          <Text style={[styles.planTitle, { color: colors.text }]}>{plan.title}</Text>
                          {plan.badge && (
                            <View style={[styles.badge, { backgroundColor: colors.tint }]}>
                              <Text style={styles.badgeText}>{plan.badge}</Text>
                            </View>
                          )}
                        </View>
                      </View>
                      <View style={styles.priceBlock}>
                        <Text style={[styles.price, { color: colors.text }]}>{plan.price}</Text>
                        <Text style={[styles.period, { color: colors.textSecondary }]}>{plan.period}</Text>
                      </View>
                    </View>
                    {isSelected && (
                      <View style={styles.planFeatures}>
                        {plan.features.map((f) => (
                          <View key={f} style={styles.featureRow}>
                            <IconSymbol name="checkmark" size={14} color={colors.tint} />
                            <Text style={[styles.featureText, { color: colors.textSecondary }]}>{f}</Text>
                          </View>
                        ))}
                      </View>
                    )}
                  </Pressable>
                );
              })}
            </View>
          )}
        </Animated.View>
      </ScrollView>

      {/* CTA fixe */}
      <View style={[styles.stickyActions, { backgroundColor: colors.background }]}>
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
              {selected === 'subscription' ? t('paywall.unlockUnlimited') : t('paywall.buy15Scans')}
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
    top: 56,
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
  scrollContent: {
    paddingTop: Layout.screenPaddingTop,
    paddingHorizontal: Layout.screenPaddingHorizontal - 4,
    paddingBottom: 24,
  },
  heroSection: {
    alignItems: 'center',
    marginBottom: 28,
  },
  heroHaloValue: {
    fontSize: 34,
    fontWeight: '600',
    letterSpacing: -1,
  },
  heroTitle: {
    fontSize: 28,
    lineHeight: 34,
    fontWeight: '700',
    letterSpacing: -0.7,
    textAlign: 'center',
    marginTop: 20,
  },
  heroSubtitle: {
    fontSize: 16,
    lineHeight: 22,
    textAlign: 'center',
    marginTop: 8,
    paddingHorizontal: 12,
  },
  heroPotential: {
    fontWeight: '600',
  },
  heroTitleTop: {
    marginTop: 8,
  },
  heroScoreRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 18,
    marginTop: 20,
  },
  heroScoreBlock: {
    alignItems: 'center',
    gap: 8,
  },
  heroScoreValue: {
    fontSize: 26,
    fontWeight: '700',
    letterSpacing: -0.8,
  },
  heroScoreLabel: {
    fontSize: 13,
    fontWeight: '600',
  },
  heroArrow: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 24,
  },
  heroInsight: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'stretch',
    gap: 8,
    marginTop: 20,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 14,
    backgroundColor: 'rgba(255, 59, 48, 0.10)',
  },
  heroDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  heroInsightText: {
    color: ALERT_RED,
    fontSize: 15,
    fontWeight: '700',
    flexShrink: 1,
    textAlign: 'center',
  },
  group: {
    borderRadius: 18,
    paddingHorizontal: 16,
    marginBottom: 20,
  },
  benefitRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingVertical: 14,
  },
  benefitIcon: {
    width: 34,
    height: 34,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  benefitText: {
    flex: 1,
  },
  benefitTitle: {
    fontSize: 16,
    fontWeight: '600',
    letterSpacing: -0.2,
  },
  benefitDesc: {
    fontSize: 14,
    marginTop: 1,
  },
  loadingOffers: {
    paddingVertical: 32,
    alignItems: 'center',
  },
  plans: {
    gap: 10,
  },
  planCard: {
    borderRadius: 18,
    borderWidth: 2,
    padding: 16,
  },
  planHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  radio: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioInner: {
    width: 12,
    height: 12,
    borderRadius: 6,
  },
  planTitleBlock: {
    flex: 1,
  },
  planTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  planTitle: {
    fontSize: 17,
    fontWeight: '600',
    letterSpacing: -0.3,
  },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  badgeText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '600',
  },
  priceBlock: {
    alignItems: 'flex-end',
  },
  price: {
    fontSize: 18,
    fontWeight: '700',
    letterSpacing: -0.4,
  },
  period: {
    fontSize: 12,
    marginTop: 1,
  },
  planFeatures: {
    marginTop: 12,
    marginLeft: 34,
    gap: 6,
  },
  featureRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  featureText: {
    fontSize: 14,
    flex: 1,
  },
  stickyActions: {
    paddingHorizontal: Layout.screenPaddingHorizontal - 4,
    paddingTop: 12,
    paddingBottom: 28,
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
    marginTop: 10,
  },
  laterButton: {
    paddingVertical: 8,
    marginTop: 2,
  },
  laterText: {
    fontSize: 15,
    fontWeight: '500',
  },
});
