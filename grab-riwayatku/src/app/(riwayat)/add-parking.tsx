import { router, useLocalSearchParams } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useState } from 'react';
import { Keyboard, Pressable, TextInput, View } from 'react-native';

import { AmountInput } from '@/components/amount-input';
import { PinPrompt } from '@/components/pin-prompt';
import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useSheetStyle } from '@/hooks/use-sheet-style';
import { useTheme } from '@/hooks/use-theme';
import { formatDateTime, formatRupiah, formatThousands } from '@/lib/format';
import {
  addParkingFee,
  parkingTotalBetween,
  subtractParkingFee,
  updateParkingEntry,
  useParkingLedger,
  type ParkingEntryType,
} from '@/lib/parking-ledger';
import { addDays, startOfDay } from '@/lib/period';
import { useQuickAmounts } from '@/lib/quick-amounts';

const TYPE_OPTIONS: { type: ParkingEntryType; label: string }[] = [
  { type: 'add', label: '+ Tambah' },
  { type: 'subtract', label: '− Kurangi' },
];

export default function AddParkingSheet() {
  const theme = useTheme();
  const sheetStyle = useSheetStyle();
  const ledger = useParkingLedger();
  const quickAmounts = useQuickAmounts();
  const [today] = useState(() => startOfDay(Date.now()));
  const todayTotal = parkingTotalBetween(ledger.history, today, addDays(today, 1));

  // Dengan `id`, sheet ini mengedit catatan yang sudah ada (setelah PIN benar).
  const { id } = useLocalSearchParams<{ id?: string }>();
  const editing = id ? ledger.history.find((e) => e.id === id) : undefined;
  const [unlocked, setUnlocked] = useState(!id);

  const [type, setType] = useState<ParkingEntryType>(editing?.type ?? 'add');
  const [digits, setDigits] = useState(editing ? String(editing.amount) : '');
  const [note, setNote] = useState(editing?.note ?? '');
  const [error, setError] = useState<string | null>(null);

  const amount = digits ? Number(digits) : 0;
  const accent = type === 'add' ? theme.positive : theme.negative;

  function handleAmountChange(next: string) {
    setDigits(next);
    setError(null);
  }

  function handleTypeChange(next: ParkingEntryType) {
    setType(next);
    setError(null);
  }

  function save() {
    const result = id
      ? updateParkingEntry(id, type, amount, note)
      : type === 'add'
        ? addParkingFee(amount, note)
        : subtractParkingFee(amount, note);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    Keyboard.dismiss();
    router.back();
  }

  const inputStyle = {
    backgroundColor: theme.backgroundElement,
    color: theme.text,
    borderRadius: Spacing.three - Spacing.one,
    borderCurve: 'continuous',
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two + Spacing.one,
    fontSize: 16,
  } as const;

  if (id && !editing) {
    return (
      <View style={sheetStyle}>
        <ThemedText themeColor="textSecondary">Catatan tidak ditemukan.</ThemedText>
      </View>
    );
  }

  if (!unlocked) {
    return (
      <View style={sheetStyle}>
        <PinPrompt
          title="Edit Parkir"
          description="Masukkan PIN untuk mengubah catatan ini."
          onSuccess={() => setUnlocked(true)}
        />
      </View>
    );
  }

  return (
    <View style={sheetStyle}>
      <View style={{ gap: Spacing.half }}>
        <ThemedText style={{ fontSize: 22, lineHeight: 28, fontWeight: 700 }}>
          {editing ? 'Edit Parkir' : 'Add Parking'}
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary" selectable>
          {editing
            ? `Dicatat ${formatDateTime(editing.at)}`
            : `Total hari ini ${formatRupiah(todayTotal)}`}
        </ThemedText>
      </View>

      {/* Pilihan Tambah / Kurangi */}
      <View
        accessibilityRole="radiogroup"
        style={{
          flexDirection: 'row',
          backgroundColor: theme.backgroundElement,
          borderRadius: Spacing.three - Spacing.one,
          borderCurve: 'continuous',
          padding: Spacing.half,
        }}>
        {TYPE_OPTIONS.map((option) => {
          const selected = option.type === type;
          const color = option.type === 'add' ? theme.positive : theme.negative;
          return (
            <Pressable
              key={option.type}
              accessibilityRole="radio"
              accessibilityState={{ checked: selected }}
              onPress={() => handleTypeChange(option.type)}
              style={({ pressed }) => ({
                flex: 1,
                alignItems: 'center',
                paddingVertical: Spacing.two,
                borderRadius: Spacing.two + Spacing.one,
                borderCurve: 'continuous',
                backgroundColor: selected ? theme.background : 'transparent',
                boxShadow: selected ? '0 1px 2px rgba(0, 0, 0, 0.08)' : undefined,
                opacity: pressed ? 0.7 : 1,
              })}>
              <ThemedText type="smallBold" style={{ color: selected ? color : theme.textSecondary }}>
                {option.label}
              </ThemedText>
            </Pressable>
          );
        })}
      </View>

      {/* Nominal */}
      <View style={{ gap: Spacing.two }}>
        <ThemedText type="smallBold">Nominal</ThemedText>
        <AmountInput
          digits={digits}
          onChangeDigits={handleAmountChange}
          invalid={!!error}
          accessibilityLabel="Nominal biaya parkir"
        />
        {error ? (
          <ThemedText selectable type="small" themeColor="negative">
            {error}
          </ThemedText>
        ) : null}
      </View>

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two }}>
        {quickAmounts.map((value) => {
          const selected = amount === value;
          return (
            <Pressable
              key={value}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              onPress={() => handleAmountChange(String(value))}
              style={({ pressed }) => ({
                backgroundColor: selected ? theme.backgroundSelected : theme.backgroundElement,
                paddingHorizontal: Spacing.three,
                paddingVertical: Spacing.two,
                borderRadius: 999,
                opacity: pressed ? 0.7 : 1,
              })}>
              <ThemedText type="small">{formatThousands(value)}</ThemedText>
            </Pressable>
          );
        })}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Atur nominal cepat"
          onPress={() => router.push('/quick-amounts')}
          style={({ pressed }) => ({
            flexDirection: 'row',
            alignItems: 'center',
            gap: Spacing.one,
            paddingHorizontal: Spacing.three,
            paddingVertical: Spacing.two,
            borderRadius: 999,
            borderWidth: 1,
            borderColor: theme.backgroundSelected,
            opacity: pressed ? 0.6 : 1,
          })}>
          <SymbolView
            name={{ ios: 'pencil', android: 'edit', web: 'edit' }}
            tintColor={theme.textSecondary}
            size={14}
          />
          <ThemedText type="small" themeColor="textSecondary">
            Atur
          </ThemedText>
        </Pressable>
      </View>

      {/* Catatan */}
      <View style={{ gap: Spacing.two }}>
        <ThemedText type="smallBold">Catatan (opsional)</ThemedText>
        <TextInput
          value={note}
          onChangeText={setNote}
          placeholder="Mis. parkir mall, bandara…"
          placeholderTextColor={theme.textSecondary}
          returnKeyType="done"
          maxLength={80}
          accessibilityLabel="Catatan biaya parkir"
          style={inputStyle}
        />
      </View>

      <Pressable
        accessibilityRole="button"
        accessibilityState={{ disabled: amount <= 0 }}
        disabled={amount <= 0}
        onPress={save}
        style={({ pressed }) => ({
          alignItems: 'center',
          justifyContent: 'center',
          minHeight: 52,
          marginTop: Spacing.one,
          borderRadius: Spacing.three - Spacing.one,
          borderCurve: 'continuous',
          backgroundColor: accent,
          opacity: amount <= 0 ? 0.4 : pressed ? 0.75 : 1,
        })}>
        <ThemedText style={{ color: theme.background, fontWeight: 700 }}>Simpan</ThemedText>
      </Pressable>
    </View>
  );
}
