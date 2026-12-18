import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  signInWithCredential,
  signInAnonymously,
  linkWithCredential,
  EmailAuthProvider,
  GoogleAuthProvider,
  type AuthCredential,
  User as FirebaseUser,
} from 'firebase/auth';
import { doc, setDoc, getDoc, Timestamp, collection, query, where, getDocs, updateDoc, runTransaction } from 'firebase/firestore';
import { auth, db } from '@/config/firebase';
import { User, UserConcern, UserGender, UserGoal } from '@/types/firebase';

const DEFAULT_SCANS_REMAINING = 3;
/** Scans offerts a un invite : le scan de l'onboarding, qui revele sa note. */
export const GUEST_FREE_SCANS = 1;

export interface OnboardingData {
  gender?: UserGender | null;
  age?: number | null;
  goal?: UserGoal | null;
  concerns?: UserConcern[];
}

/**
 * Demarre sans inscription : compte Firebase anonyme + profil Firestore.
 * L'achat (RevenueCat) est rattache a cet identifiant ; le compte pourra etre
 * sauvegarde plus tard (Google ou email) sans changer d'identifiant.
 */
export async function signInAsGuest(onboardingData?: OnboardingData): Promise<FirebaseUser> {
  const { user: firebaseUser } = await signInAnonymously(auth);
  const userRef = doc(db, 'users', firebaseUser.uid);
  const existing = await getDoc(userRef);
  if (!existing.exists()) {
    const userData: User = {
      email: '',
      createdAt: Timestamp.now(),
      scansRemaining: GUEST_FREE_SCANS,
      isPremium: false,
      detailedReportsRemaining: 0,
      currentStreak: 0,
      longestStreak: 0,
      totalScans: 0,
      isGuest: true,
    };
    if (onboardingData?.gender) userData.gender = onboardingData.gender;
    if (onboardingData?.age) userData.age = onboardingData.age;
    if (onboardingData?.goal) userData.goal = onboardingData.goal;
    if (onboardingData?.concerns?.length) userData.concerns = onboardingData.concerns;
    await setDoc(userRef, userData);
  }
  return firebaseUser;
}

async function linkCurrentGuest(credential: AuthCredential, fallbackEmail?: string): Promise<FirebaseUser> {
  const current = auth.currentUser;
  if (!current || !current.isAnonymous) {
    throw new Error('Aucun compte invite a sauvegarder.');
  }
  const { user: linked } = await linkWithCredential(current, credential);
  await updateDoc(doc(db, 'users', linked.uid), {
    email: linked.email ?? fallbackEmail ?? '',
    isGuest: false,
  });
  return linked;
}

/** Sauvegarde le compte invite avec Google (meme identifiant, achats et scans conserves). */
export async function linkGuestWithGoogle(idToken: string): Promise<FirebaseUser> {
  return linkCurrentGuest(GoogleAuthProvider.credential(idToken));
}

/** Sauvegarde le compte invite avec un email et un mot de passe. */
export async function linkGuestWithEmail(email: string, password: string): Promise<FirebaseUser> {
  return linkCurrentGuest(EmailAuthProvider.credential(email, password), email);
}

/** Message clair pour les erreurs Firebase Auth les plus courantes. */
export function authErrorMessage(error: unknown): string {
  const code = (error as { code?: string })?.code ?? '';
  switch (code) {
    case 'auth/credential-already-in-use':
    case 'auth/email-already-in-use':
      return 'Ce compte existe déjà. Connecte-toi avec lui depuis l’écran de connexion.';
    case 'auth/invalid-email':
      return 'Cette adresse email n’est pas valide.';
    case 'auth/weak-password':
      return 'Choisis un mot de passe d’au moins 6 caractères.';
    case 'auth/network-request-failed':
      return 'Pas de connexion internet. Vérifie ton réseau et réessaie.';
    case 'auth/operation-not-allowed':
    case 'auth/admin-restricted-operation':
      return 'Ce mode de connexion n’est pas disponible pour le moment.';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Email ou mot de passe incorrect.';
    case 'auth/too-many-requests':
      return 'Trop de tentatives. Réessaie dans quelques minutes.';
    default:
      return error instanceof Error && error.message ? error.message : 'Une erreur est survenue. Réessaie.';
  }
}

export async function signInWithGoogle(idToken: string, onboardingData?: OnboardingData): Promise<FirebaseUser> {
  const credential = GoogleAuthProvider.credential(idToken);
  const userCredential = await signInWithCredential(auth, credential);
  const firebaseUser = userCredential.user;

  // Check if user exists in Firestore, if not create profile
  const userDoc = await getDoc(doc(db, 'users', firebaseUser.uid));
  if (!userDoc.exists()) {
    const userData: User = {
      email: firebaseUser.email ?? '',
      createdAt: Timestamp.now(),
      scansRemaining: DEFAULT_SCANS_REMAINING,
      isPremium: false,
      detailedReportsRemaining: 0,
      // Initialize streak & analytics
      currentStreak: 0,
      longestStreak: 0,
      totalScans: 0,
    };

    // Add gender and age from onboarding if provided
    if (onboardingData?.gender) {
      userData.gender = onboardingData.gender;
    }
    if (onboardingData?.age) {
      userData.age = onboardingData.age;
    }

    await setDoc(doc(db, 'users', firebaseUser.uid), userData);
  }

  return firebaseUser;
}

export async function registerUser(email: string, password: string, onboardingData?: OnboardingData): Promise<FirebaseUser> {
  const userCredential = await createUserWithEmailAndPassword(auth, email, password);
  const firebaseUser = userCredential.user;

  const userData: User = {
    email: firebaseUser.email ?? email,
    createdAt: Timestamp.now(),
    scansRemaining: DEFAULT_SCANS_REMAINING,
    isPremium: false,
    detailedReportsRemaining: 0,
    // Initialize streak & analytics
    currentStreak: 0,
    longestStreak: 0,
    totalScans: 0,
  };

  // Add gender and age from onboarding if provided
  if (onboardingData?.gender) {
    userData.gender = onboardingData.gender;
  }
  if (onboardingData?.age) {
    userData.age = onboardingData.age;
  }

  await setDoc(doc(db, 'users', firebaseUser.uid), userData);

  return firebaseUser;
}

export async function loginUser(email: string, password: string): Promise<FirebaseUser> {
  const userCredential = await signInWithEmailAndPassword(auth, email, password);
  return userCredential.user;
}

export async function logoutUser(): Promise<void> {
  await signOut(auth);
}

export async function getUserData(userId: string): Promise<User | null> {
  const userDoc = await getDoc(doc(db, 'users', userId));
  if (userDoc.exists()) {
    return userDoc.data() as User;
  }
  return null;
}

export interface UpdateProfileData {
  gender?: UserGender | null;
  age?: number | null;
}

export async function updateUserProfile(userId: string, data: UpdateProfileData): Promise<void> {
  const userRef = doc(db, 'users', userId);
  const updates: Partial<Record<keyof User, unknown>> = {};
  if (data.gender !== undefined) updates.gender = data.gender;
  if (data.age !== undefined) updates.age = data.age;
  if (Object.keys(updates).length > 0) {
    await updateDoc(userRef, updates);
  }
}

export async function decrementScansRemaining(userId: string): Promise<number> {
  const userRef = doc(db, 'users', userId);

  return runTransaction(db, async (transaction) => {
    const userDoc = await transaction.get(userRef);
    if (!userDoc.exists()) {
      return 0;
    }

    const userData = userDoc.data() as User;
    if (userData.isPremium) {
      return userData.scansRemaining;
    }

    const newCount = Math.max(0, userData.scansRemaining - 1);
    transaction.update(userRef, { scansRemaining: newCount });
    return newCount;
  });
}

export async function applyOneTimePurchase(userId: string): Promise<void> {
  const userRef = doc(db, 'users', userId);

  await runTransaction(db, async (transaction) => {
    const userDoc = await transaction.get(userRef);
    if (!userDoc.exists()) return;

    const userData = userDoc.data() as User;
    transaction.update(userRef, {
      scansRemaining: userData.scansRemaining + 15,
      detailedReportsRemaining: userData.detailedReportsRemaining + 1,
    });
  });
}

/** Ancienne valeur ecrite a l'abonnement pour simuler l'illimite (isPremium suffit desormais). */
const LEGACY_UNLIMITED_SCANS = 9999;

export async function applySubscription(userId: string): Promise<void> {
  // On ne touche plus a scansRemaining : isPremium donne deja l'illimite,
  // et l'utilisateur retrouve ses scans restants quand l'abonnement s'arrete.
  await updateDoc(doc(db, 'users', userId), { isPremium: true });
}

/**
 * Aligne isPremium sur le statut reel de l'abonnement (fourni par RevenueCat).
 * Retourne les donnees mises a jour, ou les memes si rien ne change.
 */
export async function setPremiumStatus(userId: string, user: User, hasActiveSubscription: boolean): Promise<User> {
  if (user.isPremium === hasActiveSubscription) return user;

  const updates: Partial<User> = { isPremium: hasActiveSubscription };
  // Abonnes de l'ancienne version : leurs "9999 scans" ne doivent pas survivre a la fin de l'abonnement.
  if (!hasActiveSubscription && user.scansRemaining >= LEGACY_UNLIMITED_SCANS) {
    updates.scansRemaining = 0;
  }
  await updateDoc(doc(db, 'users', userId), updates);
  return { ...user, ...updates };
}

export async function decrementDetailedReports(userId: string): Promise<number> {
  const userRef = doc(db, 'users', userId);

  return runTransaction(db, async (transaction) => {
    const userDoc = await transaction.get(userRef);
    if (!userDoc.exists()) return 0;

    const userData = userDoc.data() as User;
    const newCount = Math.max(0, userData.detailedReportsRemaining - 1);
    transaction.update(userRef, { detailedReportsRemaining: newCount });
    return newCount;
  });
}

// Temporary function to upgrade a user to Premium (for testing)
export async function upgradeUserToPremium(email: string): Promise<boolean> {
  try {
    const usersRef = collection(db, 'users');
    const q = query(usersRef, where('email', '==', email));
    const querySnapshot = await getDocs(q);

    if (querySnapshot.empty) {
      console.error('User not found:', email);
      return false;
    }

    const userDocRef = querySnapshot.docs[0].ref;
    await updateDoc(userDocRef, {
      isPremium: true,
      scansRemaining: 9999,
    });

    console.log('User upgraded to Premium:', email);
    return true;
  } catch (error) {
    console.error('Error upgrading user:', error);
    return false;
  }
}
