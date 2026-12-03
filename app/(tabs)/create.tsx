import { PlannedSection, Screen, ScreenHeader } from '@/components/ui';

export default function CreateScreen() {
  return (
    <Screen>
      <ScreenHeader title="Create" subtitle="Kombinini paylaş ya da fikir iste." />
      <PlannedSection icon="camera-outline" title="Gönderi oluştur" description="Fotoğraf, açıklama ve soru ile gönderi türünü seç." step={5} />
      <PlannedSection icon="aperture-outline" title="Story oluştur" description="Fotoğraf, yazı ve anket ekle." step={6} />
    </Screen>
  );
}
