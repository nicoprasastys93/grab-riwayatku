import { Stack } from 'expo-router';

import { useTheme } from '@/hooks/use-theme';

export default function RiwayatLayout() {
  const theme = useTheme();

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="index" />
      <Stack.Screen
        name="add-parking"
        options={{
          presentation: 'formSheet',
          sheetGrabberVisible: true,
          sheetAllowedDetents: 'fitToContents',
          contentStyle: { backgroundColor: theme.background },
        }}
      />
      <Stack.Screen
        name="add-tips"
        options={{
          presentation: 'formSheet',
          sheetGrabberVisible: true,
          sheetAllowedDetents: 'fitToContents',
          contentStyle: { backgroundColor: theme.background },
        }}
      />
      <Stack.Screen
        name="delete-entry"
        options={{
          presentation: 'formSheet',
          sheetGrabberVisible: true,
          sheetAllowedDetents: 'fitToContents',
          contentStyle: { backgroundColor: theme.background },
        }}
      />
      <Stack.Screen
        name="change-pin"
        options={{
          presentation: 'formSheet',
          sheetGrabberVisible: true,
          sheetAllowedDetents: 'fitToContents',
          contentStyle: { backgroundColor: theme.background },
        }}
      />
      <Stack.Screen
        name="quick-amounts"
        options={{
          presentation: 'formSheet',
          sheetGrabberVisible: true,
          sheetAllowedDetents: [0.75, 1],
          contentStyle: { backgroundColor: theme.background },
        }}
      />
    </Stack>
  );
}
