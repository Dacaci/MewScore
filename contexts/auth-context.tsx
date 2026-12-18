import React, { createContext, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, User as FirebaseUser } from 'firebase/auth';
import { Timestamp } from 'firebase/firestore';
import { auth } from '@/config/firebase';
import { User, AuthState } from '@/types/firebase';
import {
  getUserData,
  GUEST_FREE_SCANS,
  linkGuestWithEmail,
  linkGuestWithGoogle,
  loginUser,
  logoutUser,
  registerUser,
  setPremiumStatus,
  signInAsGuest,
  signInWithGoogle,
  OnboardingData,
} from '@/services/auth-service';
import { DESIGN_PREVIEW, isPreviewGuest, isPreviewPremium, isPreviewVisitor } from '@/config/design-preview';
import { getSubscriptionStatus } from '@/services/payment-service';

interface AuthContextType extends AuthState {
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string, onboardingData?: OnboardingData) => Promise<void>;
  loginWithGoogle: (idToken: string, onboardingData?: OnboardingData) => Promise<void>;
  logout: () => Promise<void>;
  refreshUserData: () => Promise<void>;
  /** Compte invite (pas encore sauvegarde avec Google ou un email). */
  isGuest: boolean;
  /** Demarre sans inscription (compte anonyme) avec les reponses de l'onboarding. */
  startAsGuest: (onboardingData?: OnboardingData) => Promise<void>;
  /** Sauvegarde le compte invite avec Google. */
  linkWithGoogle: (idToken: string) => Promise<void>;
  /** Sauvegarde le compte invite avec un email et un mot de passe. */
  linkWithEmail: (email: string, password: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

/** Utilisateur fictif du mode apercu design (developpement uniquement). */
const PREVIEW_USER: User = {
  email: 'apercu@beautyscore.app',
  createdAt: Timestamp.now(),
  scansRemaining: 2,
  isPremium: false,
  detailedReportsRemaining: 0,
  currentStreak: 12,
  bestScore: 8.1,
  totalScans: 6,
};

/** Etat de connexion fictif du mode apercu design, pret des le premier rendu. */
function previewAuthState(): AuthState {
  if (isPreviewVisitor()) {
    return { user: null, userId: null, isLoading: false, isAuthenticated: false };
  }
  const user = isPreviewGuest()
    ? { ...PREVIEW_USER, email: '', isGuest: true, scansRemaining: 0, currentStreak: 1 }
    : isPreviewPremium()
      ? { ...PREVIEW_USER, isPremium: true }
      : PREVIEW_USER;
  return { user, userId: 'design-preview', isLoading: false, isAuthenticated: true };
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AuthState>(() =>
    DESIGN_PREVIEW
      ? previewAuthState()
      : { user: null, userId: null, isLoading: true, isAuthenticated: false },
  );

  /**
   * Verifie en arriere-plan aupres de RevenueCat que l'abonnement est toujours actif,
   * et retire (ou redonne) le premium si besoin. Statut inconnu (hors ligne...) = on ne touche a rien.
   */
  const syncSubscription = async (userId: string, userData: User) => {
    try {
      const hasActiveSubscription = await getSubscriptionStatus(userId);
      if (hasActiveSubscription === null) return;
      const synced = await setPremiumStatus(userId, userData, hasActiveSubscription);
      if (synced !== userData) {
        setState((prev) => (prev.userId === userId ? { ...prev, user: synced } : prev));
      }
    } catch (e) {
      if (__DEV__) console.warn('[Auth] syncSubscription failed:', e);
    }
  };

  const fetchUserData = async (firebaseUser: FirebaseUser) => {
    const userData = await getUserData(firebaseUser.uid);
    setState({
      user: userData,
      userId: firebaseUser.uid,
      isLoading: false,
      isAuthenticated: true,
    });
    if (userData) {
      void syncSubscription(firebaseUser.uid, userData);
    }
  };

  useEffect(() => {
    if (DESIGN_PREVIEW) {
      setState(previewAuthState());
      return;
    }
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (firebaseUser) {
        await fetchUserData(firebaseUser);
      } else {
        setState({
          user: null,
          userId: null,
          isLoading: false,
          isAuthenticated: false,
        });
      }
    });

    return unsubscribe;
  }, []);

  const login = async (email: string, password: string) => {
    setState((prev) => ({ ...prev, isLoading: true }));
    try {
      const firebaseUser = await loginUser(email, password);
      await fetchUserData(firebaseUser);
    } catch (error) {
      setState((prev) => ({ ...prev, isLoading: false }));
      throw error;
    }
  };

  const register = async (email: string, password: string, onboardingData?: OnboardingData) => {
    setState((prev) => ({ ...prev, isLoading: true }));
    try {
      const firebaseUser = await registerUser(email, password, onboardingData);
      await fetchUserData(firebaseUser);
    } catch (error) {
      setState((prev) => ({ ...prev, isLoading: false }));
      throw error;
    }
  };

  const loginWithGoogle = async (idToken: string, onboardingData?: OnboardingData) => {
    setState((prev) => ({ ...prev, isLoading: true }));
    try {
      const firebaseUser = await signInWithGoogle(idToken, onboardingData);
      await fetchUserData(firebaseUser);
    } catch (error) {
      setState((prev) => ({ ...prev, isLoading: false }));
      throw error;
    }
  };

  const startAsGuest = async (onboardingData?: OnboardingData) => {
    if (DESIGN_PREVIEW) {
      setState({
        user: {
          ...PREVIEW_USER,
          email: '',
          isGuest: true,
          scansRemaining: GUEST_FREE_SCANS,
          currentStreak: 0,
          bestScore: undefined,
          totalScans: 0,
          gender: onboardingData?.gender ?? undefined,
          age: onboardingData?.age ?? undefined,
          goal: onboardingData?.goal ?? undefined,
          concerns: onboardingData?.concerns,
        },
        userId: 'design-preview',
        isLoading: false,
        isAuthenticated: true,
      });
      return;
    }
    // Pas de isLoading global ici : l'ecran d'onboarding affiche son propre chargement.
    const firebaseUser = await signInAsGuest(onboardingData);
    await fetchUserData(firebaseUser);
  };

  const linkWithGoogle = async (idToken: string) => {
    const linked = await linkGuestWithGoogle(idToken);
    await fetchUserData(linked);
  };

  const linkWithEmail = async (email: string, password: string) => {
    if (DESIGN_PREVIEW) {
      setState((prev) => (prev.user ? { ...prev, user: { ...prev.user, email, isGuest: false } } : prev));
      return;
    }
    const linked = await linkGuestWithEmail(email, password);
    await fetchUserData(linked);
  };

  const logout = async () => {
    await logoutUser();
    setState({
      user: null,
      userId: null,
      isLoading: false,
      isAuthenticated: false,
    });
  };

  const refreshUserData = async () => {
    if (state.userId) {
      const userData = await getUserData(state.userId);
      setState((prev) => ({ ...prev, user: userData }));
    }
  };

  return (
    <AuthContext.Provider
      value={{
        ...state,
        login,
        register,
        loginWithGoogle,
        logout,
        refreshUserData,
        isGuest: state.isAuthenticated && (state.user?.isGuest ?? auth.currentUser?.isAnonymous ?? false),
        startAsGuest,
        linkWithGoogle,
        linkWithEmail,
      }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
