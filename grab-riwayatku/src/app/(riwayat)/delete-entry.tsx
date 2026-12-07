import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { PinPrompt } from '@/components/pin-prompt';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { formatDateTime, formatRupiah, formatSignedRupiah } from '@/lib/format';
import { deleteParkingEntry, useParkingLedger } from '@/lib/parking-ledger';
import { deleteTip, useTipsLedger } from '@/lib/tips-ledger';

const SHEET_STYLE = {
  paddingHorizontal: Spacing.four,
  paddingTop: Spacing.four,
  paddingBottom: Spacing.four,
  gap: Spacing.three,
} as const;

/** Hapus satu catatan parkir atau tips setelah PIN benar. */
export default function DeleteEntrySheet() {
  const theme = useTheme();
  const ledger = useParkingLedger();
  const tips = useTipsLedger();
  const { kind, id } = useLocalSearchParams<{ kind: 'parking' | 'tip'; id: string }>();
  const [error, setError] = useState<string | null>(null);

  const parkingEntry = kind === 'parking' ? ledger.history.find((e) => e.id === id) : undefined;
  const tipEntry = kind === 'tip' ? tips.history.find((e) => e.id === id) : undefined;

  if (error) {
    return (
      <View style={SHEET_STYLE}>
        <ThemedText style={{ fontSize: 22, lineHeight: 28, fontWeight: 700 }}>
          Tidak bisa dihapus
        </ThemedText>
        <ThemedText selectable themeColor="negative">
          {error}
        </ThemedText>
        <Pressable
          accessibilityRole="button"
          onPress={() => router.back()}
          style={({ pressed }) => ({
            alignItems: 'center',
            justifyContent: 'center',
            minHeight: 52,
            borderRadius: Spacing.three - Spacing.one,
            borderCurve: 'continuous',
            backgroundColor: theme.backgroundElement,
            opacity: pressed ? 0.75 : 1,
          })}>
          <ThemedText style={{ fontWeight: 700 }}>Tutup</ThemedText>
        </Pressable>
      </View>
    );
  }

  let summary: { title: string; amount: string; color: string; at: number } | null = null;
  if (parkingEntry) {
    const isAdd = parkingEntry.type === 'add';
    summary = {
      title: parkingEntry.note || (isAdd ? 'Penambahan' : 'Pengurangan'),
      amount: `${isAdd ? '+' : '−'}${formatRupiah(parkingEntry.amount)}`,
      color: isAdd ? theme.positive : theme.negative,
      at: parkingEntry.at,
    };
  } else if (tipEntry) {
    summary = {
      title: 'Tips',
      amount: formatSignedRupiah(tipEntry.amount),
      color: tipEntry.amount < 0 ? theme.negative : theme.tip,
      at: tipEntry.at,
    };
  }

  if (!summary) {
    return (
      <View style={SHEET_STYLE}>
        <ThemedText themeColor="textSecondary">Catatan tidak ditemukan.</ThemedText>
      </View>
    );
  }

  function remove() {
    const result = kind === 'parking' ? deleteParkingEntry(id) : deleteTip(id);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    router.back();
  }

  return (
    <View style={SHEET_STYLE}>
      <PinPrompt
        title="Hapus catatan"
        description="Masukkan PIN untuk menghapus catatan ini. Catatan yang dihapus tidak bisa dikembalikan."
        onSuccess={remove}>
        <ThemedView
          type="backgroundElement"
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: Spacing.three,
            paddingHorizontal: Spacing.three,
            paddingVertical: Spacing.two + Spacing.one,
            borderRadius: Spacing.three,
            borderCurve: 'continuous',
          }}>
          <View style={{ flex: 1, gap: Spacing.half }}>
            <ThemedText type="small" numberOfLines={1}>
              {summary.title}
            </ThemedText>
            <ThemedText
              type="small"
              themeColor="textSecondary"
              style={{ fontSize: 12, lineHeight: 16 }}>
              {formatDateTime(summary.at)}
            </ThemedText>
          </View>
          <ThemedText
            type="smallBold"
            style={{ color: summary.color, fontVariant: ['tabular-nums'] }}>
            {summary.amount}
          </ThemedText>
        </ThemedView>
      </PinPrompt>
    </View>
  );
}
