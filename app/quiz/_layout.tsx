import { Stack } from 'expo-router';
import { colors } from '@/theme';

export default function QuizLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.cream },
        animation: 'slide_from_right',
      }}
    >
      <Stack.Screen name="index" />
      <Stack.Screen name="play" />
      <Stack.Screen name="result" />
    </Stack>
  );
}
