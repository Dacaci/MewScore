import { useState } from 'react';
import { ActivityIndicator, Alert, Linking, Modal, Platform, Pressable, ScrollView, StyleSheet, Switch, View } from 'react-native';
import { Text } from '@/components/ui/text';
import { useRouter } from 'expo-router';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { ScreenHeader, SectionTitle } from '@/components/ui/screen-header';
import { useAuth } from '@/contexts/auth-context';
import { useTheme } from '@/contexts/theme-context';
import { Colors } from '@/constants/theme';
import { Layout, Radius } from '@/constants/layout';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { updateUserProfile } from '@/services/auth-service';
import { AccountDeletionError, deleteAccount } from '@/services/account-service';
import { UserGender } from '@/types/firebase';

const AGES = Array.from({ length: 50 }, (_, i) => i + 14);

export default function ProfileScreen() {
  const router = useRouter();
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? 'light'];
  const { user, userId, isAuthenticated, isLoading, isGuest, logout, refreshUserData } = useAuth();
  const { setThemeMode, isDark } = useTheme();

  const [showEditModal, setShowEditModal] = useState(false);
  const [editGender, setEditGender] = useState<UserGender | null>(user?.gender ?? null);
  const [editAge, setEditAge] = useState<number>(user?.age ?? 20);
  const [isSaving, setIsSaving] = useState(false);

  const openEditModal = () => {
    setEditGender(user?.gender ?? null);
    setEditAge(user?.age ?? 20);
    setShowEditModal(true);
  };

  const handleSaveProfile = async () => {
    if (!userId) return;
    if (!editGender) {
      Alert.alert('Champ requis', 'Sélectionne un genre.');
      return;
    }
    setIsSaving(true);
    try {
      await updateUserProfile(userId, { gender: editGender, age: editAge });
      await refreshUserData();
      setShowEditModal(false);
    } catch {
      Alert.alert('Infos non enregistrées', 'Vérifie ta connexion internet, puis réessaie.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleLogout = async () => {
    const message = isGuest
      ? 'Ton compte n’est pas sauvegardé : en te déconnectant, tu perdras tes scans et ton historique. Sauvegarde-le d’abord.'
      : 'Veux-tu vraiment te déconnecter ?';
    Alert.alert('Déconnexion', message, [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Se déconnecter',
        style: 'destructive',
        onPress: async () => {
          try {
            await logout();
          } catch {
            Alert.alert('Erreur', 'Impossible de te déconnecter.');
          }
        },
      },
    ]);
  };

  const [isDeleting, setIsDeleting] = useState(false);

  const runDeleteAccount = async () => {
    setIsDeleting(true);
    try {
      await deleteAccount();
      // onAuthStateChanged passe a null : la navigation renvoie vers l'onboarding.
    } catch (err) {
      if (err instanceof AccountDeletionError && err.code === 'requires-recent-login') {
        Alert.alert(
          'Reconnexion nécessaire',
          'Par sécurité, reconnecte-toi puis retourne dans Profil pour supprimer ton compte.',
          [
            { text: 'Annuler', style: 'cancel' },
            { text: 'Se reconnecter', onPress: () => { logout().catch(() => {}); } },
          ]
        );
      } else {
        Alert.alert('Erreur', 'Impossible de supprimer ton compte. Réessaie plus tard.');
      }
    } finally {
      setIsDeleting(false);
    }
  };

  const handleDeleteAccount = () => {
    const subscriptionNote = user?.isPremium
      ? '\n\nAttention : ton abonnement n’est pas résilié automatiquement. Résilie-le dans ' +
        (Platform.OS === 'ios' ? 'les réglages de l’App Store.' : 'le Play Store (Paiements et abonnements).')
      : '';
    Alert.alert(
      'Supprimer mon compte',
      'Ton compte, tes scans, ton historique et ta progression seront supprimés définitivement. Cette action est irréversible.' +
        subscriptionNote,
      [
        { text: 'Annuler', style: 'cancel' },
        ...(user?.isPremium && Platform.OS === 'android'
          ? [{ text: 'Gérer l’abonnement', onPress: () => { Linking.openURL('https://play.google.com/store/account/subscriptions'); } }]
          : []),
        {
          text: 'Supprimer',
          style: 'destructive' as const,
          onPress: () => {
            Alert.alert('Dernière confirmation', 'Supprimer définitivement ton compte ?', [
              { text: 'Annuler', style: 'cancel' },
              { text: 'Oui, supprimer', style: 'destructive', onPress: runDeleteAccount },
            ]);
          },
        },
      ]
    );
  };

  const toggleDarkMode = () => {
    setThemeMode(isDark ? 'light' : 'dark');
  };

  if (isLoading) {
    return (
      <ThemedView style={styles.container}>
        <View style={styles.loadingCenter}>
          <ActivityIndicator size="large" color={colors.tint} />
        </View>
      </ThemedView>
    );
  }

  if (!isAuthenticated) {
    return (
      <ThemedView style={[styles.container, styles.padded]}>
        <ScreenHeader title="Profil" />
        <EmptyState
          title="Tu n’es pas connecté"
          text="Connecte-toi pour retrouver tes scans et ton abonnement."
          actionLabel="Se connecter"
          onAction={() => router.push('/(auth)/login')}
        />
      </ThemedView>
    );
  }

  const divider = { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border };
  const row = (label: string, value: string, first = false) => (
    <View style={[styles.row, !first && divider]}>
      <Text style={[styles.rowLabel, { color: colors.text }]}>{label}</Text>
      <Text style={[styles.rowValue, { color: colors.textSecondary }]} numberOfLines={1}>
        {value}
      </Text>
    </View>
  );

  return (
    <ThemedView style={styles.container}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        <ScreenHeader
          title="Profil"
          subtitle={isGuest || !user?.email ? 'Invité, compte non sauvegardé' : user.email}
        />

        {/* Invite : la premiere chose a faire est de sauvegarder le compte */}
        {isGuest && (
          <Card style={styles.guest}>
            <Text style={[styles.guestTitle, { color: colors.text }]}>Garde tes scans</Text>
            <Text style={[styles.guestText, { color: colors.textSecondary }]}>
              Sans compte, tout disparaît si tu changes de téléphone. Ça prend 10 secondes.
            </Text>
            <Button title="Sauvegarder mon compte" variant="accent" onPress={() => router.push('/save-account')} />
          </Card>
        )}

        <Card style={styles.group}>
          {row('Abonnement', user?.isPremium ? 'Premium' : 'Gratuit', true)}
          {row('Scans restants', user?.isPremium ? 'Illimités' : String(user?.scansRemaining ?? 0))}
        </Card>
        {!user?.isPremium && (
          <Button
            title="Voir les offres"
            variant={isGuest ? 'secondary' : 'accent'}
            onPress={() => router.push('/paywall')}
            style={styles.offers}
          />
        )}

        <View style={styles.sectionLine}>
          <SectionTitle>Tes infos</SectionTitle>
          <Pressable onPress={openEditModal} hitSlop={10} accessibilityRole="button">
            <Text style={[styles.editLink, { color: colors.tint }]}>Modifier</Text>
          </Pressable>
        </View>
        <Card style={styles.group}>
          {row('Genre', user?.gender === 'homme' ? 'Homme' : user?.gender === 'femme' ? 'Femme' : 'À compléter', true)}
          {row('Âge', user?.age != null ? `${user.age} ans` : 'À compléter')}
        </Card>

        <SectionTitle>Réglages</SectionTitle>
        <Card style={styles.group}>
          <View style={styles.row}>
            <Text style={[styles.rowLabel, { color: colors.text }]}>Mode sombre</Text>
            <Switch
              value={isDark}
              onValueChange={toggleDarkMode}
              trackColor={{ false: colors.rule, true: colors.tint }}
              thumbColor="#FFFFFF"
              accessibilityLabel="Mode sombre"
            />
          </View>
        </Card>

        <View style={styles.accountActions}>
          <Button title="Se déconnecter" variant="secondary" onPress={handleLogout} />
          <Pressable
            style={styles.delete}
            onPress={handleDeleteAccount}
            disabled={isDeleting}
            accessibilityRole="button"
            hitSlop={8}
          >
            {isDeleting ? (
              <ActivityIndicator color={colors.error} />
            ) : (
              <Text style={[styles.deleteText, { color: colors.error }]}>Supprimer mon compte</Text>
            )}
          </Pressable>
        </View>

        {/* Edit Modal */}
        <Modal
          visible={showEditModal}
          animationType="slide"
          transparent
          onRequestClose={() => setShowEditModal(false)}
        >
          <Pressable style={styles.modalOverlay} onPress={() => setShowEditModal(false)}>
            <Pressable style={[styles.modalContent, { backgroundColor: colors.card }]} onPress={(e) => e.stopPropagation()}>
              <View style={styles.modalHandle} />
              <ThemedText type="subtitle" style={styles.modalTitle}>Modifier mes infos</ThemedText>

              <ThemedText style={[styles.fieldLabel, { color: colors.textSecondary }]}>Genre</ThemedText>
              <View style={styles.genderRow}>
                <Pressable
                  style={[
                    styles.genderOption,
                    {
                      backgroundColor: editGender === 'homme' ? colors.tintSoft : colors.backgroundSecondary,
                      borderColor: editGender === 'homme' ? colors.tint : colors.border,
                    },
                  ]}
                  onPress={() => setEditGender('homme')}
                >
                  <ThemedText style={editGender === 'homme' ? { fontWeight: '600' } : undefined}>Homme</ThemedText>
                </Pressable>
                <Pressable
                  style={[
                    styles.genderOption,
                    {
                      backgroundColor: editGender === 'femme' ? colors.tintSoft : colors.backgroundSecondary,
                      borderColor: editGender === 'femme' ? colors.tint : colors.border,
                    },
                  ]}
                  onPress={() => setEditGender('femme')}
                >
                  <ThemedText style={editGender === 'femme' ? { fontWeight: '600' } : undefined}>Femme</ThemedText>
                </Pressable>
              </View>

              <ThemedText style={[styles.fieldLabel, { color: colors.textSecondary }]}>Âge</ThemedText>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.ageScrollContent}
              >
                {AGES.map((age) => (
                  <Pressable
                    key={age}
                    style={[
                      styles.ageChip,
                      {
                        backgroundColor: editAge === age ? colors.tint : colors.backgroundSecondary,
                        borderColor: editAge === age ? colors.tint : colors.border,
                      },
                    ]}
                    onPress={() => setEditAge(age)}
                  >
                    <ThemedText style={[styles.ageChipText, editAge === age && styles.ageChipTextSelected]}>
                      {age}
                    </ThemedText>
                  </Pressable>
                ))}
              </ScrollView>

              <View style={styles.modalActions}>
                <Button
                  title="Annuler"
                  variant="secondary"
                  onPress={() => setShowEditModal(false)}
                  style={styles.modalButton}
                />
                <Button
                  title="Enregistrer"
                  onPress={handleSaveProfile}
                  loading={isSaving}
                  style={styles.modalButton}
                />
              </View>
            </Pressable>
          </Pressable>
        </Modal>
      </ScrollView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  padded: {
    paddingHorizontal: Layout.screenPaddingHorizontal,
  },
  loadingCenter: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollContent: {
    paddingHorizontal: Layout.screenPaddingHorizontal,
    paddingBottom: 40,
  },
  guest: {
    marginBottom: 20,
  },
  guestTitle: {
    fontSize: 19,
    lineHeight: 25,
    fontWeight: '700',
    letterSpacing: -0.4,
  },
  guestText: {
    marginTop: 4,
    marginBottom: 16,
    fontSize: 15,
    lineHeight: 22,
  },
  group: {
    paddingVertical: 0,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 16,
    minHeight: 54,
  },
  rowLabel: {
    fontSize: 16,
    lineHeight: 22,
  },
  rowValue: {
    flexShrink: 1,
    fontSize: 16,
    lineHeight: 22,
  },
  offers: {
    marginTop: Layout.cardGap,
  },
  sectionLine: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
  },
  editLink: {
    marginBottom: 14,
    fontSize: 16,
    lineHeight: 22,
    fontWeight: '600',
  },
  accountActions: {
    marginTop: Layout.sectionGap,
  },
  delete: {
    alignItems: 'center',
    paddingVertical: 16,
  },
  deleteText: {
    fontSize: 15,
    lineHeight: 21,
    fontWeight: '600',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    borderTopLeftRadius: Radius.card,
    borderTopRightRadius: Radius.card,
    paddingHorizontal: Layout.screenPaddingHorizontal,
    paddingTop: 12,
    paddingBottom: 40,
  },
  modalHandle: {
    width: 40,
    height: 4,
    backgroundColor: 'rgba(128,128,128,0.3)',
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 20,
  },
  modalTitle: {
    marginBottom: 24,
    textAlign: 'center',
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: '500',
    marginBottom: 10,
  },
  genderRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 24,
  },
  genderOption: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 16,
    borderRadius: Radius.control,
    borderWidth: 2,
  },
  ageScrollContent: {
    gap: 8,
    paddingVertical: 4,
    marginBottom: 24,
  },
  ageChip: {
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 20,
    borderWidth: 1,
  },
  ageChipText: {
    fontSize: 15,
  },
  ageChipTextSelected: {
    color: '#fff',
    fontWeight: '600',
  },
  modalActions: {
    flexDirection: 'row',
    gap: 12,
  },
  modalButton: {
    flex: 1,
  },
});
