import { Button, PlannedSection, Screen, ScreenHeader } from '@/components/ui';
import { useAuthStore } from '@/store/authStore';

export default function ProfileScreen() {
  const user = useAuthStore((s) => s.user);
  const signOut = useAuthStore((s) => s.signOut);

  return (
    <Screen>
      <ScreenHeader title="Profile" subtitle={user ? `@${user.username}` : undefined} />
      <PlannedSection icon="people-outline" title="Profil ve takip" description="Fotoğraf, biyografi, takipçi listeleri ve gizli hesap seçeneği." step={4} />
      <Button label="Çıkış yap" variant="secondary" onPress={signOut} />
    </Screen>
  );
}
