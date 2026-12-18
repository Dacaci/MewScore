import { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';

import { ThemedView } from '@/components/themed-view';
import { Button } from '@/components/ui/button';
import { GoogleSignInButton } from '@/components/ui/google-sign-in-button';
import { Halo } from '@/components/ui/halo';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { Text } from '@/components/ui/text';
import { Colors, InterFamily } from '@/constants/theme';
import { useAuth } from '@/contexts/auth-context';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useGoogleAuth } from '@/hooks/use-google-auth';
import { authErrorMessage } from '@/services/auth-service';

/**
 * Sauvegarde facultative d'un compte invite (Google ou email).
 * L'identifiant ne change pas : scans, historique et abonnement sont conserves.
 * Propose juste apres un achat, et a tout moment depuis le Profil.
 */
export default function SaveAccountScreen() {
  const router = useRouter();
  const { afterPurchase } = useLocalSearchParams<{ afterPurchase?: string }>();
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? 'light'];
  const { isGuest, linkWithGoogle, linkWithEmail } = useAuth();
  const { signIn } = useGoogleAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState<'google' | 'email' | null>(null);
  const [saved, setSaved] = useState(false);

  const justPurchased = afterPurchase === '1';

  const close = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/(tabs)');
  };

  const handleGoogle = async () => {
    setBusy('google');
    try {
      const result = await signIn();
      if (!result?.idToken) return;
      await linkWithGoogle(result.idToken);
      setSaved(true);
    } catch (error) {
      Alert.alert('Sauvegarde impossible', authErrorMessage(error));
    } finally {
      setBusy(null);
    }
  };

  const handleEmail = async () => {
    const trimmed = email.trim();
    if (!trimmed || !password) {
      Alert.alert('Il manque quelque chose', 'Renseigne ton email et un mot de passe.');
      return;
    }
    if (password.length < 6) {
      Alert.alert('Mot de passe trop court', 'Choisis un mot de passe d’au moins 6 caractères.');
      return;
    }
    setBusy('email');
    try {
      await linkWithEmail(trimmed, password);
      setSaved(true);
    } catch (error) {
      Alert.alert('Sauvegarde impossible', authErrorMessage(error));
    } finally {
      setBusy(null);
    }
  };

  if (saved || !isGuest) {
    return (
      <ThemedView style={styles.container}>
        <View style={styles.doneContainer}>
          <Halo value={1} max={1} size={120}>
            <IconSymbol name="checkmark" size={44} color={colors.tint} />
          </Halo>
          <Text style={[styles.title, styles.centered, styles.doneTitle, { color: colors.text }]}>Compte sauvegardé</Text>
          <Text style={[styles.subtitle, styles.centered, { color: colors.textSecondary }]}>
            Tu retrouveras tes scans et ton abonnement en te connectant sur n’importe quel téléphone.
          </Text>
        </View>
        <View style={styles.footer}>
          <Button title="Continuer" onPress={() => router.replace('/(tabs)')} />
        </View>
      </ThemedView>
    );
  }

  return (
    <ThemedView style={styles.container}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.flex}>
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Pressable onPress={close} style={[styles.closeCircle, { backgroundColor: colors.card }]} hitSlop={12} accessibilityLabel="Plus tard">
            <IconSymbol name="xmark" size={14} color={colors.textSecondary} />
          </Pressable>

          {justPurchased && (
            <View style={[styles.successPill, { backgroundColor: colors.tintSoft }]}>
              <IconSymbol name="checkmark.circle.fill" size={16} color={colors.tint} />
              <Text style={[styles.successText, { color: colors.tint }]}>Achat confirmé</Text>
            </View>
          )}

          <Text style={[styles.title, { color: colors.text }]}>Sauvegarde ton compte</Text>
          <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
            {justPurchased
              ? 'Ton accès est lié à ce téléphone. Sauvegarde-le pour le retrouver si tu changes d’appareil.'
              : 'Garde tes scans, ton historique et ton abonnement, même si tu changes de téléphone.'}
          </Text>

          <GoogleSignInButton
            title={busy === 'google' ? 'Connexion…' : 'Continuer avec Google'}
            onPress={handleGoogle}
            disabled={busy !== null}
          />

          <View style={styles.divider}>
            <View style={[styles.dividerLine, { backgroundColor: colors.border }]} />
            <Text style={[styles.dividerText, { color: colors.textSecondary }]}>ou avec un email</Text>
            <View style={[styles.dividerLine, { backgroundColor: colors.border }]} />
          </View>

          <TextInput
            style={[styles.input, { backgroundColor: colors.card, color: colors.text }]}
            placeholder="Email"
            placeholderTextColor={colors.textSecondary}
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
            textContentType="emailAddress"
            editable={busy === null}
          />
          <TextInput
            style={[styles.input, { backgroundColor: colors.card, color: colors.text }]}
            placeholder="Mot de passe (6 caractères minimum)"
            placeholderTextColor={colors.textSecondary}
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            autoComplete="new-password"
            textContentType="newPassword"
            editable={busy === null}
          />

          {busy === 'email' ? (
            <View style={styles.loading}>
              <ActivityIndicator color={colors.tint} />
            </View>
          ) : (
            <Button title="Sauvegarder" onPress={handleEmail} disabled={busy !== null} />
          )}

          <Pressable onPress={close} style={styles.later} hitSlop={8}>
            <Text style={[styles.laterText, { color: colors.textSecondary }]}>Plus tard</Text>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  content: {
    paddingTop: 56,
    paddingHorizontal: 20,
    paddingBottom: 32,
  },
  closeCircle: {
    alignSelf: 'flex-end',
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  successPill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    marginBottom: 16,
  },
  successText: {
    fontSize: 14,
    fontWeight: '600',
  },
  title: {
    fontSize: 30,
    lineHeight: 36,
    fontWeight: '700',
    letterSpacing: -0.8,
  },
  subtitle: {
    marginTop: 8,
    marginBottom: 28,
    fontSize: 16,
    lineHeight: 22,
  },
  centered: {
    textAlign: 'center',
  },
  doneTitle: {
    marginTop: 24,
  },
  divider: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginVertical: 20,
  },
  dividerLine: {
    flex: 1,
    height: StyleSheet.hairlineWidth,
  },
  dividerText: {
    fontSize: 13,
  },
  input: {
    height: 52,
    borderRadius: 14,
    paddingHorizontal: 16,
    fontSize: 16,
    fontFamily: InterFamily['400'],
    marginBottom: 10,
  },
  loading: {
    height: 52,
    alignItems: 'center',
    justifyContent: 'center',
  },
  later: {
    alignItems: 'center',
    paddingVertical: 14,
    marginTop: 4,
  },
  laterText: {
    fontSize: 15,
    fontWeight: '500',
  },
  doneContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 28,
    gap: 4,
  },
  footer: {
    paddingHorizontal: 20,
    paddingBottom: 36,
  },
});
