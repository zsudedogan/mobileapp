import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { AppText, Avatar, Button, TextField } from '@/components/ui';
import { storageService } from '@/services/storageService';
import { ProfileError, userService } from '@/services/userService';
import { useAuthStore } from '@/store/authStore';
import { useFeedStore } from '@/store/feedStore';
import { colors, fonts, radius, spacing } from '@/theme';
import { validateUsername } from '@/utils/validation';

const MAX_BIO = 150;

type Errors = {
  displayName?: string;
  username?: string;
  bio?: string;
  photo?: string;
  form?: string;
};

export default function EditProfileScreen() {
  const user = useAuthStore((s) => s.user);
  const setUser = useAuthStore((s) => s.setUser);
  const syncAuthorProfile = useFeedStore((s) => s.syncAuthorProfile);

  const [displayName, setDisplayName] = useState(user?.displayName ?? '');
  const [username, setUsername] = useState(user?.username ?? '');
  const [bio, setBio] = useState(user?.bio ?? '');
  const [avatarUri, setAvatarUri] = useState<string | undefined>(user?.avatarUrl);
  const [bioFocused, setBioFocused] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [saving, setSaving] = useState(false);

  if (!user) return null;

  function clearError(field: keyof Errors) {
    if (errors[field] || errors.form) {
      setErrors((prev) => ({ ...prev, [field]: undefined, form: undefined }));
    }
  }

  async function handlePickPhoto() {
    clearError('photo');

    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        setErrors((prev) => ({
          ...prev,
          photo: 'Fotoğraf seçebilmek için galeri izni gerekiyor. Telefon Ayarları’ndan Expo Go için fotoğraf izni verebilirsin.',
        }));
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.85,
      });

      if (!result.canceled && result.assets[0]?.uri) {
        setAvatarUri(result.assets[0].uri);
      }
    } catch {
      setErrors((prev) => ({
        ...prev,
        photo: 'Fotoğraf seçilirken bir sorun oluştu. Tekrar dene.',
      }));
    }
  }

  async function handleSave() {
    if (!user || saving) return;

    const next: Errors = {};
    const trimmedName = displayName.trim();
    const trimmedBio = bio.trim();
    const usernameError = validateUsername(username);

    if (!trimmedName) next.displayName = 'Görünen adını yaz.';
    else if (trimmedName.length > 40) next.displayName = 'Görünen ad en fazla 40 karakter olabilir.';

    if (usernameError) next.username = usernameError;
    if (trimmedBio.length > MAX_BIO) next.bio = `Biyografi en fazla ${MAX_BIO} karakter olabilir.`;

    setErrors(next);
    if (Object.keys(next).length > 0) return;

    setSaving(true);
    try {
      let avatarPath: string | undefined;
      if (avatarUri && avatarUri !== user.avatarUrl) {
        const uploaded = await storageService.uploadAvatar(user.id, avatarUri);
        avatarPath = uploaded.path;
      }

      const updated = await userService.updateProfile(user.id, {
        displayName: trimmedName,
        username,
        bio: trimmedBio,
        ...(avatarPath !== undefined ? { avatarPath } : {}),
      });

      setUser(updated);
      syncAuthorProfile(updated);
      router.back();
    } catch (e) {
      if (e instanceof ProfileError) {
        setErrors({ [e.field]: e.message });
      } else {
        setErrors({
          form:
            e instanceof Error && e.message
              ? e.message
              : 'Profil kaydedilirken bir sorun oluştu. Tekrar dene.',
        });
      }
      setSaving(false);
    }
  }

  return (
    <SafeAreaView edges={['top', 'bottom']} style={styles.safe}>
      <View style={styles.header}>
        <Pressable
          onPress={() => router.back()}
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel="Geri dön"
          style={({ pressed }) => [styles.backButton, pressed && { opacity: 0.65 }]}
        >
          <Ionicons name="arrow-back" size={22} color={colors.black} />
        </Pressable>
        <AppText variant="title" style={styles.headerTitle}>Profili düzenle</AppText>
        <View style={styles.headerSpacer} />
      </View>

      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Profil fotoğrafı */}
          <View style={styles.avatarSection}>
            <Pressable onPress={handlePickPhoto} style={({ pressed }) => pressed && { opacity: 0.85 }}>
              <Avatar uri={avatarUri} name={displayName || username} size={96} />
              <View style={styles.cameraBadge}>
                <Ionicons name="camera-outline" size={16} color={colors.white} />
              </View>
            </Pressable>

            <Pressable onPress={handlePickPhoto} hitSlop={8}>
              <AppText variant="caption" style={styles.changePhotoText}>
                {avatarUri ? 'Profil fotoğrafını değiştir' : 'Profil fotoğrafı ekle'}
              </AppText>
            </Pressable>

            {errors.photo ? (
              <AppText variant="caption" style={[styles.errorText, { textAlign: 'center' }]}>
                {errors.photo}
              </AppText>
            ) : null}
          </View>

          <View style={styles.form}>
            <TextField
              label="Görünen ad"
              value={displayName}
              onChangeText={(value) => {
                setDisplayName(value);
                clearError('displayName');
              }}
              error={errors.displayName}
              maxLength={40}
              returnKeyType="next"
            />

            <TextField
              label="Kullanıcı adı"
              value={username}
              onChangeText={(value) => {
                setUsername(value);
                clearError('username');
              }}
              error={errors.username}
              autoCapitalize="none"
              autoCorrect={false}
              maxLength={20}
              returnKeyType="next"
            />

            {/* Biyografi (çok satırlı, en fazla 150 karakter) */}
            <View style={{ gap: 6 }}>
              <View style={styles.bioLabelRow}>
                <AppText variant="caption" muted>Biyografi</AppText>
                <AppText variant="caption" muted>{bio.length}/{MAX_BIO}</AppText>
              </View>
              <View style={[styles.bioBox, bioFocused && styles.bioFocused, !!errors.bio && styles.bioInvalid]}>
                <TextInput
                  value={bio}
                  onChangeText={(value) => {
                    setBio(value);
                    clearError('bio');
                  }}
                  onFocus={() => setBioFocused(true)}
                  onBlur={() => setBioFocused(false)}
                  placeholder="Tarzından veya favori parçalarından kısaca bahset…"
                  placeholderTextColor={colors.brownSoft}
                  multiline
                  maxLength={MAX_BIO}
                  textAlignVertical="top"
                  style={styles.bioInput}
                />
              </View>
              {errors.bio ? <AppText variant="caption" style={styles.errorText}>{errors.bio}</AppText> : null}
            </View>

            {errors.form ? <AppText variant="caption" style={styles.errorText}>{errors.form}</AppText> : null}

            <View style={{ marginTop: spacing.sm }}>
              <Button label={saving ? 'Kaydediliyor…' : 'Kaydet'} onPress={handleSave} disabled={saving} />
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.cream,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm + 2,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  backButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    textAlign: 'center',
  },
  headerSpacer: {
    width: 36,
  },
  content: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    paddingBottom: spacing.xxl,
    gap: spacing.xl,
  },
  avatarSection: {
    alignItems: 'center',
    gap: spacing.sm + 2,
  },
  cameraBadge: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.black,
    borderWidth: 2,
    borderColor: colors.cream,
    alignItems: 'center',
    justifyContent: 'center',
  },
  changePhotoText: {
    fontFamily: fonts.bodyMedium,
    color: colors.brown,
    fontSize: 14,
  },
  form: {
    gap: spacing.md,
  },
  bioLabelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  bioBox: {
    minHeight: 108,
    paddingHorizontal: spacing.md,
    paddingVertical: 12,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.white,
  },
  bioFocused: {
    borderColor: colors.black,
  },
  bioInvalid: {
    borderColor: colors.danger,
  },
  bioInput: {
    flex: 1,
    minHeight: 84,
    fontFamily: fonts.body,
    fontSize: 15,
    lineHeight: 22,
    color: colors.black,
  },
  errorText: {
    color: colors.danger,
  },
});
