import { PlannedSection, Screen, ScreenHeader } from '@/components/ui';

export default function ExploreScreen() {
  return (
    <Screen>
      <ScreenHeader title="Explore" subtitle="Yeni kombinler ve yeni insanlar keşfet." />
      <PlannedSection icon="search-outline" title="Keşfet" description="Kullanıcı arama ve kombin keşif ızgarası." step={4} />
    </Screen>
  );
}
