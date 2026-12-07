import { router } from 'expo-router';
import { useState } from 'react';
import { Keyboard, Pressable, View } from 'react-native';

import { AmountInput } from '@/components/amount-input';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { formatRupiah, formatSignedRupiah } from '@/lib/format';
import { addTip, useTipsLedger, validateTip } from '@/lib/tips-ledger';

export default function AddTipsSheet() {
  const theme = useTheme();
  const tips = useTipsLedger();

  const [givenDigits, setGivenDigits] = useState('');
  const [priceDigits, setPriceDigits] = useState('');

  const given = givenDigits ? Number(givenDigits) : 0;
  const price = priceDigits ? Number(priceDigits) : 0;
  const tip = given - price;
  const bothFilled = given > 0 && price > 0;
  // Pesan error baru muncul setelah kedua kolom terisi, supaya tidak mengganggu saat mengetik.
  const error = bothFilled ? validateTip(given, price) : null;
  const canSave = bothFilled && !error;

  function save() {
    const result = addTip(given, price);
    if (!result.ok) return;
    Keyboard.dismiss();
    router.back();
  }

  return (
    <View
      style={{
        paddingHorizontal: Spacing.four,
        paddingTop: Spacing.four,
        paddingBottom: Spacing.four,
        gap: Spacing.three,
      }}>
      <View style={{ gap: Spacing.half }}>
        <ThemedText style={{ fontSize: 22, lineHeight: 28, fontWeight: 700 }}>Add Tips</ThemedText>
        <ThemedText type="small" themeColor="textSecondary" selectable>
          Total tips saat ini {formatRupiah(tips.total)}
        </ThemedText>
      </View>

      <View style={{ gap: Spacing.two }}>
        <ThemedText type="smallBold">Uang yang dikasih</ThemedText>
        <AmountInput
          digits={givenDigits}
          onChangeDigits={setGivenDigits}
          invalid={!!error}
          accessibilityLabel="Uang yang dikasih"
        />
      </View>

      <View style={{ gap: Spacing.two }}>
        <ThemedText type="smallBold">Harga sebenarnya</ThemedText>
        <AmountInput
          digits={priceDigits}
          onChangeDigits={setPriceDigits}
          invalid={!!error}
          accessibilityLabel="Harga sebenarnya"
        />
      </View>

      {/* Hasil hitung tips = uang yang dikasih − harga sebenarnya */}
      <ThemedView
        type="backgroundElement"
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: Spacing.two,
          paddingHorizontal: Spacing.three,
          paddingVertical: Spacing.two + Spacing.one,
          borderRadius: Spacing.three - Spacing.one,
          borderCurve: 'continuous',
        }}>
        <View style={{ flex: 1, gap: Spacing.half }}>
          <ThemedText type="smallBold">Tips</ThemedText>
          <ThemedText
            type="small"
            themeColor="textSecondary"
            numberOfLines={1}
            style={{ fontSize: 12, lineHeight: 16, fontVariant: ['tabular-nums'] }}>
            {bothFilled
              ? `${formatRupiah(given)} − ${formatRupiah(price)}`
              : 'Uang yang dikasih − Harga sebenarnya'}
          </ThemedText>
        </View>
        <ThemedText
          selectable
          style={{
            fontSize: 20,
            fontWeight: 700,
            fontVariant: ['tabular-nums'],
            color: !canSave ? theme.textSecondary : tip < 0 ? theme.negative : theme.tip,
          }}>
          {canSave ? formatSignedRupiah(tip) : formatRupiah(0)}
        </ThemedText>
      </ThemedView>
      {error ? (
        <ThemedText selectable type="small" themeColor="negative" style={{ marginTop: -Spacing.two }}>
          {error}
        </ThemedText>
      ) : null}

      <Pressable
        accessibilityRole="button"
        accessibilityState={{ disabled: !canSave }}
        disabled={!canSave}
        onPress={save}
        style={({ pressed }) => ({
          alignItems: 'center',
          justifyContent: 'center',
          minHeight: 52,
          marginTop: Spacing.one,
          borderRadius: Spacing.three - Spacing.one,
          borderCurve: 'continuous',
          backgroundColor: theme.tip,
          opacity: !canSave ? 0.4 : pressed ? 0.75 : 1,
        })}>
        <ThemedText style={{ color: theme.background, fontWeight: 700 }}>Simpan Tips</ThemedText>
      </Pressable>
    </View>
  );
}
