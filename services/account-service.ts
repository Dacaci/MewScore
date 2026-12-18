/**
 * Suppression de compte (exigee par Google Play pour toute app qui permet de creer un compte).
 * Supprime les donnees Firestore de l'utilisateur, puis son compte Firebase Auth.
 */
import { Platform } from 'react-native';
import Constants from 'expo-constants';
import { deleteUser, signOut } from 'firebase/auth';
import { collection, deleteDoc, doc, getDocs, writeBatch } from 'firebase/firestore';
import { auth, db } from '@/config/firebase';

/** Sous-collections de users/{uid} a supprimer avec le compte. */
const USER_SUBCOLLECTIONS = ['scans', 'programmeProgress'] as const;

/** Firebase n'autorise la suppression qu'apres une connexion recente (~5 min). */
const RECENT_LOGIN_MAX_AGE_MS = 5 * 60 * 1000;

/** Firestore limite un batch a 500 operations. */
const BATCH_SIZE = 450;

export type AccountDeletionErrorCode = 'not-signed-in' | 'requires-recent-login' | 'failed';

export class AccountDeletionError extends Error {
  constructor(public code: AccountDeletionErrorCode, message?: string) {
    super(message ?? code);
    this.name = 'AccountDeletionError';
  }
}

function hasRecentLogin(lastSignInTime: string | undefined): boolean {
  if (!lastSignInTime) return false;
  const lastSignIn = new Date(lastSignInTime).getTime();
  return Number.isFinite(lastSignIn) && Date.now() - lastSignIn < RECENT_LOGIN_MAX_AGE_MS;
}

async function deleteSubcollection(userId: string, name: string): Promise<void> {
  const snapshot = await getDocs(collection(db, 'users', userId, name));
  for (let i = 0; i < snapshot.docs.length; i += BATCH_SIZE) {
    const batch = writeBatch(db);
    snapshot.docs.slice(i, i + BATCH_SIZE).forEach((d) => batch.delete(d.ref));
    await batch.commit();
  }
}

async function logOutRevenueCat(): Promise<void> {
  if (Platform.OS !== 'ios' && Platform.OS !== 'android') return;
  if (Constants.appOwnership === 'expo') return;
  try {
    const { default: Purchases } = await import('react-native-purchases');
    await Purchases.logOut();
  } catch {
    // Utilisateur deja anonyme ou RevenueCat non configure : rien a faire.
  }
}

/**
 * Supprime definitivement le compte connecte et toutes ses donnees.
 * Leve AccountDeletionError('requires-recent-login') si la derniere connexion est trop ancienne :
 * l'utilisateur doit alors se reconnecter puis recommencer.
 * Ne resilie PAS l'abonnement Google Play / App Store (a faire par l'utilisateur dans le store).
 */
export async function deleteAccount(): Promise<void> {
  const user = auth.currentUser;
  if (!user) throw new AccountDeletionError('not-signed-in');

  // Compte invite : impossible de "se reconnecter". On supprime les donnees, puis le compte
  // si Firebase l'accepte ; sinon on se deconnecte (il ne reste qu'un identifiant anonyme vide).
  if (user.isAnonymous) {
    for (const name of USER_SUBCOLLECTIONS) {
      await deleteSubcollection(user.uid, name);
    }
    await deleteDoc(doc(db, 'users', user.uid));
    await logOutRevenueCat();
    try {
      await deleteUser(user);
    } catch {
      await signOut(auth);
    }
    return;
  }

  // Verifie avant de toucher aux donnees, pour ne pas laisser un compte vide si Firebase refuse.
  if (!hasRecentLogin(user.metadata.lastSignInTime)) {
    throw new AccountDeletionError('requires-recent-login');
  }

  try {
    for (const name of USER_SUBCOLLECTIONS) {
      await deleteSubcollection(user.uid, name);
    }
    await deleteDoc(doc(db, 'users', user.uid));
    await logOutRevenueCat();
    await deleteUser(user);
  } catch (err) {
    const code = (err as { code?: string })?.code;
    if (code === 'auth/requires-recent-login') {
      throw new AccountDeletionError('requires-recent-login');
    }
    throw new AccountDeletionError('failed', err instanceof Error ? err.message : undefined);
  }
}
