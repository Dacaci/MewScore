import { Stack } from 'expo-router';

export default function OnboardingLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        animation: 'slide_from_right',
        contentStyle: { backgroundColor: '#F5F5F7' },
      }}
    >
      <Stack.Screen name="index" />
      <Stack.Screen name="questions" options={{ gestureEnabled: false }} />
    </Stack>
  );
}
