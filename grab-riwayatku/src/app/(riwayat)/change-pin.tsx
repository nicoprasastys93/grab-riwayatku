import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { PinEntry, PinPrompt } from '@/components/pin-prompt';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { changePin } from '@/lib/pin';

const SHEET_STYLE = {
  paddingHorizontal: Spacing.four,
  paddingTop: Spacing.four,
  paddingBottom: Spacing.four,
  gap: Spacing.three,
} as const;

type Step = 'current' | 'new' | 'confirm' | 'done';

/** Ganti PIN: PIN saat ini, lalu PIN baru dua kali. */
export default function ChangePinSheet() {
  const theme = useTheme();
  const [step, setStep] = useState<Step>('current');
  const [newPin, setNewPin] = useState('');
  const [mismatch, setMismatch] = useState(false);

  if (step === 'done') {
    return (
      <View style={SHEET_STYLE}>
        <View style={{ gap: Spacing.half }}>
          <ThemedText style={{ fontSize: 22, lineHeight: 28, fontWeight: 700 }}>
            PIN diganti
          </ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            Mulai sekarang, gunakan PIN baru untuk mengedit atau menghapus catatan.
          </ThemedText>
        </View>
        <Pressable
          accessibilityRole="button"
          onPress={() => router.back()}
          style={({ pressed }) => ({
            alignItems: 'center',
            justifyContent: 'center',
            minHeight: 52,
            borderRadius: Spacing.three - Spacing.one,
            borderCurve: 'continuous',
            backgroundColor: theme.positive,
            opacity: pressed ? 0.75 : 1,
          })}>
          <ThemedText style={{ color: theme.background, fontWeight: 700 }}>Selesai</ThemedText>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={SHEET_STYLE}>
      {step === 'current' ? (
        <PinPrompt
          key="current"
          title="Ganti PIN"
          description="Masukkan PIN saat ini."
          onSuccess={() => setStep('new')}
        />
      ) : step === 'new' ? (
        <PinEntry
          key="new"
          title="PIN baru"
          description="Masukkan PIN baru, 4 angka."
          notice={mismatch ? 'PIN tidak sama. Masukkan PIN baru lagi.' : undefined}
          onComplete={(pin) => {
            setNewPin(pin);
            setMismatch(false);
            setStep('confirm');
          }}
        />
      ) : (
        <PinEntry
          key="confirm"
          title="Ulangi PIN baru"
          description="Masukkan PIN baru sekali lagi."
          onComplete={(pin) => {
            if (pin !== newPin) {
              setMismatch(true);
              setStep('new');
              return;
            }
            if (!changePin(pin)) return 'PIN harus 4 angka.';
            setStep('done');
          }}
        />
      )}
    </View>
  );
}
