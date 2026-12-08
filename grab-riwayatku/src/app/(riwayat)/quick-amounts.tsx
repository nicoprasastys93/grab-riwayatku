import { router } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AmountInput } from '@/components/amount-input';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { formatRupiah } from '@/lib/format';
import {
  addQuickAmount,
  MAX_QUICK_AMOUNTS,
  removeQuickAmount,
  useQuickAmounts,
} from '@/lib/quick-amounts';

export default function QuickAmountsScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const amounts = useQuickAmounts();

  const [digits, setDigits] = useState('');
  const [error, setError] = useState<string | null>(null);
  const amount = digits ? Number(digits) : 0;

  function handleChange(next: string) {
    setDigits(next);
    setError(null);
  }

  function add() {
    const result = addQuickAmount(amount);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setDigits('');
    setError(null);
  }

  return (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets
      contentContainerStyle={{
        paddingHorizontal: Spacing.four,
        paddingTop: Spacing.four,
        // Sheet sampai tepi bawah layar: beri ruang untuk navigation bar / home indicator.
        paddingBottom: Spacing.five + insets.bottom,
        gap: Spacing.four,
      }}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.three }}>
        <View style={{ flex: 1, gap: Spacing.half }}>
          <ThemedText style={{ fontSize: 22, lineHeight: 28, fontWeight: 700 }}>
            Nominal Cepat
          </ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            Tombol nominal yang muncul di form Add Parking.
          </ThemedText>
        </View>
        <Pressable
          accessibilityRole="button"
          onPress={() => router.back()}
          hitSlop={8}
          style={({ pressed }) => ({ paddingVertical: Spacing.one, opacity: pressed ? 0.6 : 1 })}>
          <ThemedText type="smallBold" style={{ color: theme.positive, fontSize: 16 }}>
            Selesai
          </ThemedText>
        </Pressable>
      </View>

      {/* Tambah nominal baru */}
      <View style={{ gap: Spacing.two }}>
        <ThemedText type="smallBold">Tambah nominal</ThemedText>
        <View style={{ flexDirection: 'row', gap: Spacing.two }}>
          <View style={{ flex: 1 }}>
            <AmountInput
              digits={digits}
              onChangeDigits={handleChange}
              invalid={!!error}
              onSubmitEditing={add}
              accessibilityLabel="Nominal cepat baru"
            />
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ disabled: amount <= 0 }}
            disabled={amount <= 0}
            onPress={add}
            style={({ pressed }) => ({
              justifyContent: 'center',
              paddingHorizontal: Spacing.four,
              borderRadius: Spacing.three - Spacing.one,
              borderCurve: 'continuous',
              backgroundColor: theme.positive,
              opacity: amount <= 0 ? 0.4 : pressed ? 0.75 : 1,
            })}>
            <ThemedText style={{ color: theme.background, fontWeight: 700 }}>Tambah</ThemedText>
          </Pressable>
        </View>
        {error ? (
          <ThemedText selectable type="small" themeColor="negative">
            {error}
          </ThemedText>
        ) : null}
      </View>

      {/* Daftar nominal */}
      <View style={{ gap: Spacing.two }}>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: Spacing.two }}>
          <ThemedText type="smallBold">Daftar nominal</ThemedText>
          <ThemedText type="small" themeColor="textSecondary">
            {amounts.length}/{MAX_QUICK_AMOUNTS}
          </ThemedText>
        </View>

        {amounts.length === 0 ? (
          <ThemedText type="small" themeColor="textSecondary">
            Belum ada nominal cepat. Tambahkan lewat kolom di atas.
          </ThemedText>
        ) : (
          <View
            style={{
              backgroundColor: theme.backgroundElement,
              borderRadius: Spacing.three,
              borderCurve: 'continuous',
              overflow: 'hidden',
            }}>
            {amounts.map((value, index) => (
              <View
                key={value}
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  paddingLeft: Spacing.three,
                  paddingRight: Spacing.one,
                  minHeight: 52,
                  borderTopWidth: index === 0 ? 0 : StyleSheet.hairlineWidth,
                  borderTopColor: theme.backgroundSelected,
                }}>
                <ThemedText selectable style={{ flex: 1, fontVariant: ['tabular-nums'] }}>
                  {formatRupiah(value)}
                </ThemedText>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Hapus ${formatRupiah(value)}`}
                  onPress={() => removeQuickAmount(value)}
                  hitSlop={4}
                  style={({ pressed }) => ({
                    width: 44,
                    height: 44,
                    alignItems: 'center',
                    justifyContent: 'center',
                    opacity: pressed ? 0.5 : 1,
                  })}>
                  <SymbolView
                    name={{ ios: 'trash', android: 'delete', web: 'delete' }}
                    tintColor={theme.negative}
                    size={20}
                  />
                </Pressable>
              </View>
            ))}
          </View>
        )}
      </View>
    </ScrollView>
  );
}
