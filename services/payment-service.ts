/**
 * Service de paiement : RevenueCat (offres + achat) + mise a jour Firestore apres succes.
 * En Expo Go on ne charge pas le module natif (getOfferings retourne null, achat = mock Firestore en dev uniquement).
 */

import { Platform } from 'react-native';
import Constants from 'expo-constants';
import type { PurchasesPackage, PurchasesOfferings } from 'react-native-purchases';
import i18n from '@/config/i18n';
import { applySubscription, applyOneTimePurchase } from './auth-service';

const isExpoGo = Constants.appOwnership === 'expo';

export type PurchaseProduct = 'subscription' | 'pack';

export interface PurchaseResult {
  success: boolean;
  error?: string;
  userCancelled?: boolean;
}

/** Identifiants des packages dans RevenueCat (a configurer dans le dashboard) */
const SUBSCRIPTION_PACKAGE_IDS = ['monthly', '$rc_monthly', 'default'];
const PACK_PACKAGE_IDS = ['pack_15', 'pack', 'onetime', 'lifetime', '$rc_lifetime'];

export interface PaywallOffering {
  subscriptionPackage: { package: PurchasesPackage; priceString: string } | null;
  packPackage: { package: PurchasesPackage; priceString: string } | null;
}

/**
 * Recupere les offres RevenueCat pour le paywall (prix, packages).
 * Retourne null si RevenueCat n'est pas configure ou non disponible (ex. web, Expo Go).
 */
export async function getOfferings(): Promise<PaywallOffering | null> {
  try {
    if (Platform.OS !== 'ios' && Platform.OS !== 'android') return null;
    if (isExpoGo) return null;
    const { default: Purchases } = await import('react-native-purchases');
    if (!Purchases?.getOfferings) return null;
    const offerings: PurchasesOfferings = await Purchases.getOfferings();
    const current = offerings.current;
    if (!current?.availablePackages?.length) return null;

    let subscriptionPackage: { package: PurchasesPackage; priceString: string } | null = null;
    let packPackage: { package: PurchasesPackage; priceString: string } | null = null;

    for (const pkg of current.availablePackages) {
      const id = pkg.identifier;
      const priceString = pkg.product?.priceString ?? '';
      if (SUBSCRIPTION_PACKAGE_IDS.some((s) => id.toLowerCase().includes(s.toLowerCase()))) {
        subscriptionPackage = { package: pkg, priceString };
      } else if (PACK_PACKAGE_IDS.some((s) => id.toLowerCase().includes(s.toLowerCase()))) {
        packPackage = { package: pkg, priceString };
      }
    }

    return { subscriptionPackage, packPackage };
  } catch (e) {
    if (__DEV__) console.warn('[Payment] getOfferings failed:', e);
    return null;
  }
}

/**
 * Lie l'utilisateur RevenueCat a son userId (a appeler quand l'utilisateur est connecte).
 */
export async function loginRevenueCat(userId: string): Promise<void> {
  try {
    if (Platform.OS !== 'ios' && Platform.OS !== 'android') return;
    if (isExpoGo) return;
    const { default: Purchases } = await import('react-native-purchases');
    if (!Purchases?.logIn) return;
    await Purchases.logIn(userId);
  } catch (e) {
    if (__DEV__) console.warn('[Payment] logIn failed:', e);
  }
}

/**
 * Demande a RevenueCat si l'utilisateur a un abonnement actif (source de verite des paiements).
 * - true  : abonnement en cours
 * - false : aucun abonnement actif (resilie, expire, rembourse, jamais souscrit)
 * - null  : statut inconnu (web, Expo Go, RevenueCat non configure, erreur reseau) -> ne rien changer
 * Le pack 15 scans (achat unique) n'apparait pas dans activeSubscriptions : il n'est pas concerne.
 */
export async function getSubscriptionStatus(userId: string): Promise<boolean | null> {
  try {
    if (Platform.OS !== 'ios' && Platform.OS !== 'android') return null;
    if (isExpoGo) return null;
    const { default: Purchases } = await import('react-native-purchases');
    if (!Purchases?.isConfigured || !(await Purchases.isConfigured())) return null;
    // logIn avant de lire : sinon on lirait le profil anonyme de l'appareil (sans abonnement).
    const { customerInfo } = await Purchases.logIn(userId);
    return customerInfo.activeSubscriptions.length > 0;
  } catch (e) {
    if (__DEV__) console.warn('[Payment] getSubscriptionStatus failed:', e);
    return null;
  }
}

type ApplyPurchase = (userId: string) => Promise<void>;

/**
 * Lance l'achat RevenueCat puis applique le produit dans Firestore.
 * Sans package (offres non chargees), on refuse l'achat en production :
 * le mode mock (Firestore seul, sans paiement) n'existe qu'en developpement.
 */
async function purchase(
  userId: string,
  pkg: PurchasesPackage | null,
  apply: ApplyPurchase
): Promise<PurchaseResult> {
  if (!pkg || isExpoGo) {
    if (!__DEV__) {
      return { success: false, error: i18n.t('paywall.offersUnavailable') };
    }
    try {
      await apply(userId);
      return { success: true };
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Erreur inconnue';
      return { success: false, error: message };
    }
  }

  try {
    const { default: Purchases } = await import('react-native-purchases');
    await loginRevenueCat(userId);
    const { customerInfo } = await Purchases.purchasePackage(pkg);
    if (!customerInfo) {
      return { success: false, error: i18n.t('paywall.purchaseErrorDesc') };
    }
    await apply(userId);
    return { success: true };
  } catch (err: unknown) {
    const rcError = err as { code?: string; userCancelled?: boolean };
    if (rcError?.code === '1' || rcError?.userCancelled) {
      return { success: false, userCancelled: true };
    }
    const message = err instanceof Error ? err.message : i18n.t('paywall.purchaseErrorDesc');
    return { success: false, error: message };
  }
}

/** Achat de l'abonnement mensuel. */
export function purchaseSubscription(userId: string, pkg: PurchasesPackage | null): Promise<PurchaseResult> {
  return purchase(userId, pkg, applySubscription);
}

/** Achat du pack one-time (15 scans). */
export function purchasePack(userId: string, pkg: PurchasesPackage | null): Promise<PurchaseResult> {
  return purchase(userId, pkg, applyOneTimePurchase);
}
