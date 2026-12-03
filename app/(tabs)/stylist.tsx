import { PlannedSection, Screen, ScreenHeader } from '@/components/ui';

export default function StylistScreen() {
  return (
    <Screen>
      <ScreenHeader title="AI Stylist" subtitle="Kombin sorularını yapay zekâya sor." />
      <PlannedSection icon="sparkles-outline" title="Stylist sohbeti" description="Demo arayüz olarak gelecek; gerçek AI bağlantısı sonraki bir aşamada." step={8} />
    </Screen>
  );
}
